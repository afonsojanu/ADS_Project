import asyncio
import hashlib
import os
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi import HTTPException
from pydantic import SecretStr
from sqlalchemy import delete, select

from ads.config import Settings
from ads.connectors.base import SourceDataset
from ads.database import session_factory
from ads.main import create_app
from ads.models import AnonymousSession, Collection, Dataset, Preparation, PreparationAsset
from ads.preparations import download_url, filename, verify_checksum

CSV = b"id,value,label\n1,2,A\n2,,B\n1,2,A\n"


@pytest.mark.parametrize(
    "name", ["../data.csv", "C:\\data.csv", "file.exe", "file.csv\x00", "folder/data.csv"]
)
def test_filename_rejects_paths_and_other_formats(name):
    with pytest.raises(HTTPException):
        filename(name)


@pytest.mark.parametrize(
    "url",
    [
        "http://zenodo.org/api/records/1/files/data.csv/content",
        "https://127.0.0.1/api/records/1/files/data.csv/content",
        "https://zenodo.org.evil.test/api/records/1/files/data.csv/content",
        "https://user:pass@zenodo.org/api/records/1/files/data.csv/content",
        "https://zenodo.org/api/records/2/files/data.csv/content",
        "https://zenodo.org/api/records/1/files/data.csv/content?redirect=elsewhere",
        "https://zenodo.org:8443/api/records/1/files/data.csv/content",
    ],
)
def test_download_targets_are_fixed_to_the_selected_zenodo_file(url):
    with pytest.raises(HTTPException):
        download_url(url, "1", "data.csv")


async def test_local_original_profile_isolation_and_expiration(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1", "Content-Type": "text/csv"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        response = await client.post(
            "/api/preparations?name=data.csv&rights_confirmed=true", content=CSV, headers=headers
        )
        assert response.status_code == 201
        value = response.json()
        assert value["provenance"]["profile"]["duplicate_rows"] == 1
        assert value["provenance"]["license"] is None
        path = f"/api/preparations/{value['id']}"
        assert (await client.get(path + "/original")).content == CSV
        assert (await client.get(path)).json()["parameters"]["encoding"] == "utf-8-sig"
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get(path)).status_code == 404
            assert (await other.get(path + "/original")).status_code == 404
            assert (await other.delete(path, headers=headers)).status_code == 404
        saved = await collection_app.state.test_session.scalar(
            select(Preparation).where(Preparation.id == value["id"])
        )
        saved.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        await collection_app.state.test_session.flush()
        expired = await client.get(path)
        assert expired.status_code == 200
        assert expired.json()["status"] == "expired"
        assert expired.json()["provenance"]["sha256"] == value["provenance"]["sha256"]
        assert expired.json()["provenance"]["profile"]["sample"] == []
        assert (await client.get(path + "/original")).status_code == 410
        assert (
            await collection_app.state.test_session.get(PreparationAsset, (saved.id, "original"))
            is None
        )


async def test_local_tsv_requires_tabulation_and_keeps_original(collection_app):
    content = b"id\tvalue\n1\t2\n3\t4\n"
    headers = {"X-ADS-Request": "1", "Content-Type": "text/tab-separated-values"}
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        invalid = await client.post(
            "/api/preparations?name=data.tsv&rights_confirmed=true",
            content=content,
            headers=headers,
        )
        assert invalid.status_code == 422
        created = await client.post(
            "/api/preparations?name=data.tsv&separator=%09&rights_confirmed=true",
            content=content,
            headers=headers,
        )
        assert created.status_code == 201
        assert created.json()["provenance"]["profile"]["column_count"] == 2
        original = await client.get(f"/api/preparations/{created.json()['id']}/original")
        assert original.content == content


async def test_upload_limits_and_invalid_input(collection_app):
    collection_app.state.settings.max_upload_bytes = 32
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        assert (
            await client.post(
                "/api/preparations?name=data.csv&rights_confirmed=true",
                content=b"x\n" + b"a" * 32,
                headers=headers,
            )
        ).status_code == 413
        assert (
            await client.post(
                "/api/preparations?name=data.csv&rights_confirmed=true",
                content=b"x,y\n1\n",
                headers=headers,
            )
        ).status_code == 422
        assert (
            await client.post("/api/preparations?name=data.csv", content=CSV, headers=headers)
        ).status_code == 422


async def test_remote_public_csv(collection_app):
    original_client = collection_app.state.upstream
    record = collection_app.state.discovery.connectors["zenodo"].detail.return_value
    for file in record.distributions:
        if file["name"] == "data.csv":
            file["checksum"] = "md5:" + hashlib.md5(CSV, usedforsecurity=False).hexdigest()
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, content=CSV))
    ) as upstream:
        collection_app.state.upstream = upstream
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as client:
            response = await client.post(
                "/api/preparations/zenodo",
                headers={"X-ADS-Request": "1"},
                json={"record_id": "23077368", "filename": "data.csv", "rights_confirmed": True},
            )
            assert response.status_code == 201
            assert response.json()["provenance"]["license"] == "cc-by-4.0"
            assert response.json()["provenance"]["source_id"] == "23077368"
    collection_app.state.upstream = original_client


async def test_remote_public_tsv_uses_tabulation_and_rejects_redirect(collection_app):
    original_client = collection_app.state.upstream
    content = b"id\tvalue\n1\t2\n3\t4\n"
    record = collection_app.state.discovery.connectors["zenodo"].detail.return_value
    record.distributions.append(
        {
            "name": "data.tsv",
            "download_url": "https://zenodo.org/api/records/23077368/files/data.tsv/content",
            "access": "open",
            "size_bytes": len(content),
        }
    )
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, content=content))
    ) as upstream:
        collection_app.state.upstream = upstream
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as client:
            invalid = await client.post(
                "/api/preparations/zenodo",
                headers={"X-ADS-Request": "1"},
                json={"record_id": "23077368", "filename": "data.tsv", "rights_confirmed": True},
            )
            assert invalid.status_code == 422
            prepared = await client.post(
                "/api/preparations/zenodo",
                headers={"X-ADS-Request": "1"},
                json={
                    "record_id": "23077368",
                    "filename": "data.tsv",
                    "separator": "\t",
                    "rights_confirmed": True,
                },
            )
            assert prepared.status_code == 201
            assert prepared.json()["provenance"]["profile"]["column_count"] == 2
    collection_app.state.upstream = original_client

    async with httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: httpx.Response(302, headers={"Location": "http://127.0.0.1/private"})
        )
    ) as upstream:
        collection_app.state.upstream = upstream
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as client:
            response = await client.post(
                "/api/preparations/zenodo",
                headers={"X-ADS-Request": "1"},
                json={"record_id": "23077368", "filename": "data.csv", "rights_confirmed": True},
            )
            assert response.status_code == 422
    collection_app.state.upstream = original_client


async def test_remote_import_job_is_queued_without_downloading(collection_app):
    original_client = collection_app.state.upstream
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, content=CSV))
    ) as upstream:
        collection_app.state.upstream = upstream
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as client:
            queued = await client.post(
                "/api/preparations/zenodo/jobs",
                headers={"X-ADS-Request": "1"},
                json={"record_id": "23077368", "filename": "data.csv", "rights_confirmed": True},
            )
            assert queued.status_code == 202
            identifier = queued.json()["id"]
            assert queued.json()["status"] == "queued"
            assert queued.headers["Location"] == f"/api/preparations/{identifier}"
            value = (await client.get(f"/api/preparations/{identifier}")).json()
            assert value["status"] == "queued"
            assert value["provenance"]["record_id"] == "23077368"
    collection_app.state.upstream = original_client


async def test_remote_job_keeps_owned_collection_selection_context(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        collection = await owner.post(
            "/api/collections",
            headers=headers,
            json={"name": "Estudo de clima", "description": "Comparar séries temporais"},
        )
        collection_id = collection.json()["id"]
        selected = await owner.post(
            f"/api/collections/{collection_id}/items",
            headers=headers,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = selected.json()["items"][0]["id"]
        payload = {
            "record_id": "23077368",
            "filename": "data.csv",
            "rights_confirmed": True,
            "collection_id": collection_id,
            "dataset_id": dataset_id,
        }
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            rejected = await other.post(
                "/api/preparations/zenodo/jobs", headers=headers, json=payload
            )
            assert rejected.status_code == 404
        queued = await owner.post("/api/preparations/zenodo/jobs", headers=headers, json=payload)
        assert queued.status_code == 202
        context = queued.json()["provenance"]["research_context"]
        assert context["collection_id"] == collection_id
        assert context["dataset_id"] == dataset_id
        assert context["study_objective"] == "Comparar séries temporais"
        assert context["saved_license"] == "cc-by-4.0"


async def test_remote_import_worker_commits_profile_and_keeps_original():
    address = os.environ.get("ADS_TEST_DATABASE_URL")
    if not address:
        pytest.skip("Requer PostgreSQL de teste com migrações")
    app = create_app(Settings(database_url=SecretStr(address)))
    async with app.router.lifespan_context(app):
        app.state.discovery.connectors["zenodo"].detail = AsyncMock(
            return_value=SourceDataset(
                source="zenodo",
                external_id="23077369",
                access="open",
                distributions=[
                    {
                        "name": "data.csv",
                        "size_bytes": len(CSV),
                        "checksum": "sha256:" + hashlib.sha256(CSV).hexdigest(),
                        "download_url": (
                            "https://zenodo.org/api/records/23077369/files/data.csv/content"
                        ),
                    }
                ],
                raw={},
            )
        )
        original_upstream = app.state.upstream
        app.state.upstream = httpx.AsyncClient(
            transport=httpx.MockTransport(lambda request: httpx.Response(200, content=CSV))
        )
        identifiers = []
        try:
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://localhost"
            ) as client:
                collection = await client.post(
                    "/api/collections",
                    headers={"X-ADS-Request": "1"},
                    json={"name": "Teste de preparação", "description": "Estudar o CSV"},
                )
                assert collection.status_code == 201
                collection_id = collection.json()["id"]
                selected = await client.post(
                    f"/api/collections/{collection_id}/items",
                    headers={"X-ADS-Request": "1"},
                    json={"source": "zenodo", "external_id": "23077369"},
                )
                assert selected.status_code == 200
                dataset_id = selected.json()["items"][0]["id"]
                queued = await client.post(
                    "/api/preparations/zenodo/jobs",
                    headers={"X-ADS-Request": "1"},
                    json={
                        "record_id": "23077369",
                        "filename": "data.csv",
                        "rights_confirmed": True,
                        "collection_id": collection_id,
                        "dataset_id": dataset_id,
                    },
                )
                assert queued.status_code == 202
                identifier = queued.json()["id"]
                identifiers.append(identifier)
                for _ in range(60):
                    value = (await client.get(f"/api/preparations/{identifier}")).json()
                    if value["status"] in {"profiled", "failed"}:
                        break
                    await asyncio.sleep(0.1)
                assert value["status"] == "profiled"
                assert value["provenance"]["sha256"] == hashlib.sha256(CSV).hexdigest()
                assert value["provenance"]["research_context"]["collection_id"] == collection_id
                assert value["provenance"]["research_context"]["dataset_id"] == dataset_id
                original = await client.get(f"/api/preparations/{identifier}/original")
                assert original.content == CSV
                source = app.state.discovery.connectors["zenodo"].detail.return_value
                source.distributions[0]["size_bytes"] = app.state.settings.max_upload_bytes + 1
                rejected = await client.post(
                    "/api/preparations/zenodo/jobs",
                    headers={"X-ADS-Request": "1"},
                    json={
                        "record_id": "23077369",
                        "filename": "data.csv",
                        "rights_confirmed": True,
                    },
                )
                assert rejected.status_code == 202
                rejected_id = rejected.json()["id"]
                identifiers.append(rejected_id)
                for _ in range(60):
                    failed = (await client.get(f"/api/preparations/{rejected_id}")).json()
                    if failed["status"] in {"profiled", "failed"}:
                        break
                    await asyncio.sleep(0.1)
                assert failed["status"] == "failed"
                assert failed["error_code"] == "HTTP_413"
                unavailable = await client.get(f"/api/preparations/{rejected_id}/original")
                assert unavailable.status_code == 410
        finally:
            if identifiers:
                async with session_factory(app.state.engine)() as session:
                    for identifier in identifiers:
                        value = await session.get(Preparation, identifier)
                        if value:
                            owner_id = value.owner_id
                            await session.delete(value)
                    await session.execute(delete(Collection).where(Collection.id == collection_id))
                    await session.execute(delete(Dataset).where(Dataset.id == dataset_id))
                    await session.execute(
                        delete(AnonymousSession).where(AnonymousSession.token_hash == owner_id)
                    )
                    await session.commit()
            await original_upstream.aclose()


def test_download_checksum_is_verified_before_preserving_source_content():
    assert verify_checksum(CSV, "sha256:" + hashlib.sha256(CSV).hexdigest()) == "verified"
    assert verify_checksum(CSV, None) == "not_available"
    with pytest.raises(HTTPException):
        verify_checksum(CSV, "md5:" + "0" * 32)


def test_malformed_download_metadata_has_controlled_errors():
    with pytest.raises(HTTPException) as error:
        verify_checksum(CSV, 123)
    assert error.value.status_code == 502
    with pytest.raises(HTTPException) as error:
        download_url(123, "1", "data.csv")
    assert error.value.status_code == 422
