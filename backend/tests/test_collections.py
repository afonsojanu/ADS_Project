import hashlib
import json
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from ads.collections import db_session
from ads.connectors.zenodo import map_dataset
from ads.main import create_app
from ads.models import AnonymousSession


def test_collection_mutations_require_application_header():
    with TestClient(create_app()) as client:
        response = client.post("/api/collections", json={"name": "Example"})
        assert response.status_code == 403
        assert "owner_id" not in response.text


@pytest.fixture
async def collection_app():
    address = os.environ.get("ADS_TEST_DATABASE_URL")
    if not address:
        pytest.skip("Requer PostgreSQL de teste com migrações")
    engine = create_async_engine(address)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        factory = async_sessionmaker(
            bind=connection, join_transaction_mode="create_savepoint", expire_on_commit=False
        )
        async with factory() as session:
            app = create_app()

            async def override():
                yield session

            app.dependency_overrides[db_session] = override
            app.state.test_session = session
            async with app.router.lifespan_context(app):
                payload = json.loads((Path(__file__).parent / "fixtures/zenodo.json").read_text())
                record = map_dataset(payload["hits"]["hits"][0])
                app.state.discovery.connectors["zenodo"].detail = AsyncMock(return_value=record)
                yield app
        await transaction.rollback()
    await engine.dispose()


async def test_collections_persist_selection_and_enforce_session_isolation(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as first:
        initial = await first.get("/api/collections")
        assert initial.status_code == 200
        assert "set-cookie" not in initial.headers
        created = await first.post(
            "/api/collections", headers={"X-ADS-Request": "1"}, json={"name": "  Climate study  "}
        )
        assert created.status_code == 201
        assert "HttpOnly" in created.headers["set-cookie"]
        assert "SameSite=strict" in created.headers["set-cookie"]
        collection_id = created.json()["id"]
        assert created.json()["name"] == "Climate study"
        path = f"/api/collections/{collection_id}"
        selected = await first.post(
            path + "/items",
            headers={"X-ADS-Request": "1"},
            json={"source": "zenodo", "external_id": "23077368"},
        )
        assert selected.status_code == 200
        dataset_id = selected.json()["items"][0]["id"]
        assert (
            selected.json()["items"][0]["sources"][0]["raw"]["metadata"]["license"]["id"]
            == "cc-by-4.0"
        )
        duplicate = await first.post(
            path + "/items",
            headers={"X-ADS-Request": "1"},
            json={"source": "zenodo", "external_id": "23077368"},
        )
        assert duplicate.json()["item_count"] == 1
        collection_app.state.discovery.connectors["zenodo"].detail.side_effect = RuntimeError(
            "gone"
        )
        recovered = await first.get(path)
        assert recovered.json()["items"][0]["doi"] == "10.5281/zenodo.23077368"
        assert (await first.get(f"/api/datasets/{dataset_id}")).status_code == 200
        relations = await first.get(f"/api/datasets/{dataset_id}/relations")
        assert relations.status_code == 200
        assert relations.json()["items"][0]["relation"] == "isIdenticalTo"
        assert relations.json()["items"][0]["source"] == "zenodo"
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get("/api/collections")).json() == []
            assert (await other.get(path)).status_code == 404
            assert (await other.get(f"/api/datasets/{dataset_id}")).status_code == 404
            assert (await other.get(f"/api/datasets/{dataset_id}/relations")).status_code == 404
            assert (await other.delete(path, headers={"X-ADS-Request": "1"})).status_code == 404
        renamed = await first.patch(path, headers={"X-ADS-Request": "1"}, json={"name": "Renamed"})
        assert renamed.json()["name"] == "Renamed"
        assert (
            await first.delete(path + f"/items/{dataset_id}", headers={"X-ADS-Request": "1"})
        ).status_code == 204
        assert (await first.get(path)).json()["items"] == []
        assert (await first.delete(path, headers={"X-ADS-Request": "1"})).status_code == 204
        assert (await first.get(path)).status_code == 404


async def test_invalid_names_and_session_are_rejected(collection_app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        assert (
            await client.post(
                "/api/collections", headers={"X-ADS-Request": "1"}, json={"name": "   "}
            )
        ).status_code == 422
        client.cookies.set("ads_session", "invalid")
        assert (await client.get("/api/collections")).status_code == 401


async def test_session_expiry_is_enforced_by_server(collection_app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        assert (await client.get("/api/collections")).status_code == 200
        assert (
            await client.post(
                "/api/collections", headers={"X-ADS-Request": "1"}, json={"name": "Expiry"}
            )
        ).status_code == 201
        token = client.cookies.get("ads_session")
        stored = await collection_app.state.test_session.get(
            AnonymousSession, hashlib.sha256(token.encode()).hexdigest()
        )
        stored.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        await collection_app.state.test_session.flush()
        assert (await client.get("/api/collections")).status_code == 401
