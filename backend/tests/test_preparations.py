import hashlib
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import select

from ads.models import Preparation, PreparationAsset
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


async def test_remote_public_csv_and_redirect_rejection(collection_app):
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
