"""In-memory store for tasks/orders."""
from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from typing import Any


class TaskStore:
    """Thread-safe in-memory store for orders/tasks."""

    def __init__(self) -> None:
        self._tasks: dict[str, dict[str, Any]] = {}
        self._lock = asyncio.Lock()
        self._listeners: list[asyncio.Queue[dict[str, Any]]] = []

    async def add_task(self, data: dict[str, Any]) -> dict[str, Any]:
        task_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        task = {
            "id": task_id,
            "status": "new",
            "created_at": now,
            "updated_at": now,
            "messages": [],
            **data,
        }
        async with self._lock:
            self._tasks[task_id] = task
        await self._broadcast({"type": "task_created", "task": task})
        return task

    async def get_task(self, task_id: str) -> dict[str, Any] | None:
        async with self._lock:
            task = self._tasks.get(task_id)
            return dict(task) if task else None

    async def append_message(
        self, task_id: str, message: dict[str, Any]
    ) -> dict[str, Any] | None:
        async with self._lock:
            task = self._tasks.get(task_id)
            if not task:
                return None
            msgs = task.setdefault("messages", [])
            msgs.append(message)
            task["updated_at"] = datetime.now(timezone.utc).isoformat()
            updated = dict(task)
        await self._broadcast({"type": "task_updated", "task": updated})
        return updated

    async def update_status(self, task_id: str, status: str) -> dict[str, Any] | None:
        async with self._lock:
            task = self._tasks.get(task_id)
            if not task:
                return None
            task["status"] = status
            task["updated_at"] = datetime.now(timezone.utc).isoformat()
            updated = dict(task)
        await self._broadcast({"type": "task_updated", "task": updated})
        return updated

    async def delete_task(self, task_id: str) -> bool:
        async with self._lock:
            removed = self._tasks.pop(task_id, None)
        if removed is None:
            return False
        await self._broadcast({"type": "task_deleted", "task_id": task_id})
        return True

    async def list_tasks(self) -> list[dict[str, Any]]:
        async with self._lock:
            return sorted(
                self._tasks.values(),
                key=lambda t: t["created_at"],
                reverse=True,
            )

    def subscribe(self) -> asyncio.Queue[dict[str, Any]]:
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self._listeners.append(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue[dict[str, Any]]) -> None:
        if queue in self._listeners:
            self._listeners.remove(queue)

    async def _broadcast(self, event: dict[str, Any]) -> None:
        for queue in list(self._listeners):
            await queue.put(event)


store = TaskStore()
