"""FastAPI app exposing the kanban API and a WebSocket for live updates.

Also runs the Telegram bot in the same process via lifespan.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .bot import build_application
from .store import store

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    bot_task: asyncio.Task[None] | None = None
    application = None
    if os.environ.get("TELEGRAM_BOT_TOKEN"):
        try:
            application = build_application()
            await application.initialize()
            await application.start()
            if application.updater is not None:
                await application.updater.start_polling(drop_pending_updates=True)
            logger.info("Telegram bot started")
        except Exception:
            logger.exception("Failed to start Telegram bot")
            application = None
    else:
        logger.warning("TELEGRAM_BOT_TOKEN not set; bot disabled")
    try:
        yield
    finally:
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
            "cliente": "Simulação (web)",
            "telegram_chat_id": None,
        }
    )
    return task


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
