import asyncio
from types import SimpleNamespace

import httpx
import pytest
from fastapi import HTTPException
from starlette.requests import Request

from ads.processing import preparation_slot


async def test_processing_queue_is_bounded_and_releases_after_failure():
    slots = asyncio.Semaphore(0)
    app = SimpleNamespace(
        state=SimpleNamespace(
            preparation_slots=slots, settings=SimpleNamespace(processing_wait_seconds=0.01)
        )
    )
    request = Request({"type": "http", "app": app})
    with pytest.raises(HTTPException) as error:
        async with preparation_slot(request):
            pytest.fail("An occupied queue must not run the operation")
    assert error.value.status_code == 503
    assert error.value.headers["Retry-After"] == "5"
    assert slots.locked()
    slots.release()
    with pytest.raises(ValueError):
        async with preparation_slot(request):
            raise ValueError("operation failed")
    assert not slots.locked()


async def test_failed_write_keeps_private_session(
    collection_app,
):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        response = await client.post(
            "/api/preparations?name=bad.csv&rights_confirmed=true",
            content=b"invalid",
            headers={"X-ADS-Request": "1"},
        )
        assert response.status_code == 422
        token = client.cookies.get("ads_session")
        assert token and "HttpOnly" in response.headers["set-cookie"]
        assert response.headers["cache-control"] == "private, no-store"
        second = await client.post(
            "/api/collections", json={"name": "Teste"}, headers={"X-ADS-Request": "1"}
        )
        assert second.status_code == 201
        assert client.cookies.get("ads_session") == token
        listing = await client.get("/api/collections")
        assert listing.headers["cache-control"] == "private, no-store"


def test_new_session_admission_is_bounded_and_recovers(monkeypatch):
    from ads.processing import SessionAdmission

    clock = [10000.0]
    monkeypatch.setattr("ads.processing.monotonic", lambda: clock[0])
    admission = SessionAdmission()
    assert all(admission.allow("local") for _ in range(60))
    assert not admission.allow("local")
    clock[0] += 3601
    assert admission.allow("local")
    assert len(admission.attempts["local"]) == 1
