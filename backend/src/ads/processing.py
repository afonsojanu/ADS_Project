import asyncio
from collections import deque
from contextlib import asynccontextmanager
from time import monotonic

from fastapi import HTTPException, Request


@asynccontextmanager
async def preparation_slot(request: Request):
    slots = request.app.state.preparation_slots
    try:
        await asyncio.wait_for(
            slots.acquire(), timeout=request.app.state.settings.processing_wait_seconds
        )
    except TimeoutError as exc:
        raise HTTPException(
            503,
            "As preparações estão ocupadas. Tente novamente dentro de alguns segundos.",
            headers={"Retry-After": "5"},
        ) from exc
    try:
        yield
    finally:
        slots.release()


class SessionAdmission:
    def __init__(self):
        self.attempts = {}

    def allow(self, client: str) -> bool:
        now = monotonic()
        for key in list(self.attempts):
            queue = self.attempts[key]
            while queue and queue[0] <= now - 3600:
                queue.popleft()
            if not queue:
                del self.attempts[key]
        if client not in self.attempts and len(self.attempts) >= 4096:
            return False
        queue = self.attempts.setdefault(client, deque())
        if len(queue) >= 20:
            return False
        queue.append(now)
        return True
