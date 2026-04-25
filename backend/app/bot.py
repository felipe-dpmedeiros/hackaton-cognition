"""Telegram bot that listens for voice/text messages and creates tasks."""
from __future__ import annotations

import logging
import os
from typing import Any

from telegram import Update
from telegram.ext import (
    Application,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from .ai import extract_order_from_audio, extract_order_from_text
from .store import store

logger = logging.getLogger(__name__)


async def _start(update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message:
        await update.message.reply_text(
            "Olá! Sou o assistente de pedidos por voz. "
            "Mande um áudio falando seu pedido (ou um texto) e eu já anoto pro lojista."
        )


async def _handle_voice(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.message
    if not msg or (not msg.voice and not msg.audio):
        return
    media = msg.voice or msg.audio
    if media is None:
        return
    file = await context.bot.get_file(media.file_id)
    audio_bytes = bytes(await file.download_as_bytearray())
    raw_mime = (
        (getattr(msg.voice, "mime_type", None) if msg.voice else None)
        or (getattr(msg.audio, "mime_type", None) if msg.audio else None)
        or "audio/ogg"
    )
    # Strip codec params (e.g. "audio/ogg; codecs=opus") - Gemini wants base mime
    mime = raw_mime.split(";")[0].strip().lower()
    # Telegram voice is OGG Opus; Gemini accepts audio/ogg
    if mime not in {"audio/ogg", "audio/mp3", "audio/mpeg", "audio/wav", "audio/aac", "audio/flac", "audio/aiff"}:
        mime = "audio/ogg"
    logger.info("Processing audio: %d bytes, mime=%s (raw=%s)", len(audio_bytes), mime, raw_mime)
    await msg.reply_text("🎙️ Ouvindo seu áudio...")
    try:
        order = await extract_order_from_audio(audio_bytes, mime_type=mime)
    except Exception as exc:
        logger.exception("Gemini extraction failed")
        await msg.reply_text(f"Tive um problema ao processar o áudio: {exc}")
        return
    await _save_and_reply(order, update)


async def _handle_text(update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.message
    if not msg or not msg.text:
        return
    if msg.text.startswith("/"):
        return
    try:
        order = await extract_order_from_text(msg.text)
    except Exception as exc:
        logger.exception("Gemini extraction failed (text)")
        await msg.reply_text(f"Tive um problema: {exc}")
        return
    await _save_and_reply(order, update)


async def _save_and_reply(order: dict[str, Any], update: Update) -> None:
    msg = update.message
    if msg is None:
        return
    user = update.effective_user
    cliente = (
        f"{user.full_name} (@{user.username})"
        if user and user.username
        else (user.full_name if user else "desconhecido")
    )
    task = await store.add_task(
        {
            "titulo": order.get("titulo") or "Pedido",
            "itens": order.get("itens") or [],
            "endereco": order.get("endereco"),
            "pagamento": order.get("pagamento"),
            "prioridade": order.get("prioridade") or "normal",
            "categoria": order.get("categoria") or "outro",
            "transcricao": order.get("transcricao") or "",
            "cliente": cliente,
            "telegram_chat_id": msg.chat_id,
        }
    )
    resposta = order.get("resposta_cliente") or "Pedido recebido! Vou processar."
    await msg.reply_text(
        f"{resposta}\n\nResumo: {task['titulo']}\nID: {task['id'][:8]}"
    )


def build_application() -> Application:
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        raise RuntimeError("TELEGRAM_BOT_TOKEN not set")
    app = Application.builder().token(token).build()
    app.add_handler(CommandHandler("start", _start))
    app.add_handler(MessageHandler(filters.VOICE | filters.AUDIO, _handle_voice))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, _handle_text))
    return app
