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
        if len(queue) >= 60:
            return False
        queue.append(now)
        return True


class AnalysisAdmission:
    def __init__(self):
        self.attempts: dict[str, deque[float]] = {}

    def allow(self, owner_id: str, client: str) -> bool:
        now = monotonic()
        for key in list(self.attempts):
            queue = self.attempts[key]
            while queue and queue[0] <= now - 900:
                queue.popleft()
            if not queue:
                del self.attempts[key]
        owner_key = "owner:" + owner_id
        client_key = "client:" + client
        if len(self.attempts) >= 4096 and (
            owner_key not in self.attempts or client_key not in self.attempts
        ):
            return False
        if len(self.attempts.get(owner_key, ())) >= 6:
            return False
        if len(self.attempts.get(client_key, ())) >= 60:
            return False
        self.attempts.setdefault(owner_key, deque()).append(now)
        self.attempts.setdefault(client_key, deque()).append(now)
        return True
