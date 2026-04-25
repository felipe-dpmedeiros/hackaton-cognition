"""FastAPI app exposing the kanban API and a WebSocket for live updates.

Also runs the Telegram bot in the same process via lifespan.
"""
from __future__ import annotations

import asyncio
import base64
import io
import json
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

from .bot import build_application
from .store import store
from . import tts as tts_mod

load_dotenv()

# Hardcoded tokens to bypass environment variable issues
os.environ["TELEGRAM_BOT_TOKEN"] = "8623584041:AAHqrM8Gkwe_0aWhpftBr3OH0-OEFwSOqk8"
os.environ["GOOGLE_API_KEY"] = "AIzaSyBSpGz9chIrXmnH0ZCVcXVvxF9a1avyDvs"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Holds the live telegram Application so endpoints can send messages
_tg_app: Any = None


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    global _tg_app
    bot_task: asyncio.Task[None] | None = None
    application = None
    if os.environ.get("TELEGRAM_BOT_TOKEN"):
        try:
            application = build_application()
            await application.initialize()
            await application.start()
            if application.updater is not None:
                await application.updater.start_polling(drop_pending_updates=True)
            _tg_app = application
            logger.info("Telegram bot started")
        except Exception:
            logger.exception("Failed to start Telegram bot")
            application = None
    else:
        logger.warning("TELEGRAM_BOT_TOKEN not set; bot disabled")
    try:
        yield
    finally:
        _tg_app = None
        if application is not None:
            try:
                if application.updater is not None:
                    await application.updater.stop()
                await application.stop()
                await application.shutdown()
            except Exception:
                logger.exception("Error stopping Telegram bot")
        if bot_task is not None:
            bot_task.cancel()


app = FastAPI(title="Voice Orders API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class StatusUpdate(BaseModel):
    status: str


class SimulateRequest(BaseModel):
    text: str


class RespondRequest(BaseModel):
    instruction: Optional[str] = None  # operator's text or transcribed instruction
    send_telegram: bool = True


class TtsRequest(BaseModel):
    text: str
    voice: Optional[str] = None


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "ok": True,
        "telegram_enabled": bool(os.environ.get("TELEGRAM_BOT_TOKEN")),
        "gemini_enabled": bool(os.environ.get("GOOGLE_API_KEY")),
    }


@app.get("/api/tasks")
async def list_tasks() -> list[dict[str, Any]]:
    return await store.list_tasks()


@app.patch("/api/tasks/{task_id}")
async def update_task(task_id: str, payload: StatusUpdate) -> dict[str, Any]:
    allowed = {"new", "in_progress", "ready", "delivered"}
    if payload.status not in allowed:
        raise HTTPException(status_code=400, detail=f"status must be one of {allowed}")
    updated = await store.update_status(task_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="task not found")
    return updated


@app.delete("/api/tasks/{task_id}")
async def delete_task(task_id: str) -> dict[str, bool]:
    ok = await store.delete_task(task_id)
    if not ok:
        raise HTTPException(status_code=404, detail="task not found")
    return {"ok": True}


@app.post("/api/simulate")
async def simulate_text(payload: SimulateRequest) -> dict[str, Any]:
    """Useful for demo without Telegram: pretend a customer sent text."""
    from .ai import extract_order_from_text

    order = await extract_order_from_text(payload.text)
    task = await store.add_task(
        {
            "titulo": order.get("titulo") or "Pedido",
            "itens": order.get("itens") or [],
            "endereco": order.get("endereco"),
            "pagamento": order.get("pagamento"),
            "prioridade": order.get("prioridade") or "normal",
            "categoria": order.get("categoria") or "outro",
            "transcricao": order.get("transcricao") or payload.text,
            "resposta_cliente": order.get("resposta_cliente"),
            "cliente": "Simulação (web)",
            "telegram_chat_id": None,
        }
    )
    return task


# ---- New endpoints: respond to client, custom message, transcribe, TTS ----


@app.post("/api/tasks/{task_id}/respond")
async def respond_to_client(task_id: str, payload: RespondRequest) -> dict[str, Any]:
    """Generate AI response to client and (optionally) send via Telegram + voice."""
    from .ai import generate_response_message

    task = await store.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="task not found")

    text = await generate_response_message(task, operator_instruction=payload.instruction)

    audio_b64: Optional[str] = None
    try:
        audio_bytes = await tts_mod.synthesize(text)
        audio_b64 = base64.b64encode(audio_bytes).decode("ascii")
    except Exception:
        logger.exception("TTS failed")

    sent_to_telegram = False
    if payload.send_telegram and task.get("telegram_chat_id") and _tg_app is not None:
        chat_id = int(task["telegram_chat_id"])
        try:
            await _tg_app.bot.send_message(chat_id=chat_id, text=text)
            if audio_b64:
                try:
                    await _tg_app.bot.send_voice(
                        chat_id=chat_id, voice=io.BytesIO(base64.b64decode(audio_b64))
                    )
                except Exception:
                    logger.exception("Failed to send voice to telegram")
            sent_to_telegram = True
        except Exception:
            logger.exception("Failed to send telegram message")

    message = {
        "id": str(int(datetime.now(timezone.utc).timestamp() * 1000)),
        "from": "operator",
        "text": text,
        "instruction": payload.instruction,
        "audio_base64": audio_b64,
        "sent_to_telegram": sent_to_telegram,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await store.append_message(task_id, message)
    return {"task": await store.get_task(task_id), "message": message}


@app.post("/api/transcribe")
async def transcribe_endpoint(audio: UploadFile = File(...)) -> dict[str, str]:
    from .ai import transcribe_audio

    data = await audio.read()
    mime = audio.content_type or "audio/webm"
    text = await transcribe_audio(data, mime_type=mime)
    return {"text": text}


@app.post("/api/tts")
async def tts_endpoint(payload: TtsRequest) -> Response:
    voice = payload.voice or tts_mod.DEFAULT_VOICE
    audio_bytes = await tts_mod.synthesize(payload.text, voice=voice)
    return Response(content=audio_bytes, media_type="audio/mpeg")


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket) -> None:
    await ws.accept()
    queue = store.subscribe()
    try:
        snapshot = await store.list_tasks()
        await ws.send_text(json.dumps({"type": "snapshot", "tasks": snapshot}))
        while True:
            event = await queue.get()
            await ws.send_text(json.dumps(event))
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("WebSocket error")
    finally:
        store.unsubscribe(queue)
