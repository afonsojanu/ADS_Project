from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi import HTTPException

from ads.connectors.base import SourcePage
from ads.discovery import Discovery
from ads.search_receipts import issue_receipt, read_receipt


async def test_receipt_captures_applied_criteria_and_rejects_tampering():
    discovery = Discovery(None)
    discovery.connectors["zenodo"].search = AsyncMock(
        return_value=SourcePage(
            source="zenodo", page=1, page_size=12, total=0, has_next=False, items=[]
        )
    )
    result = await discovery.search("climate", 1, 12, ["zenodo"])
    criteria = {"q": "climate", "page": 1, "source": "zenodo", "sort": "newest"}
    receipt = issue_receipt(result, criteria, discovery.history_key)
    snapshot = read_receipt(receipt, discovery.history_key)
    assert snapshot["criteria"] == criteria
    assert snapshot["index"] == []
    assert snapshot["files_downloaded"] is False
    with pytest.raises(HTTPException):
        read_receipt(receipt[:-1] + ("a" if receipt[-1] != "a" else "b"), discovery.history_key)
    with pytest.raises(HTTPException):
        read_receipt(receipt, b"different-server")


async def test_history_is_persistent_isolated_and_does_not_fetch_files(collection_app):
    discovery = collection_app.state.discovery
    discovery.connectors["zenodo"].search = AsyncMock(
        return_value=SourcePage(
            source="zenodo", page=1, page_size=12, total=0, has_next=False, items=[]
        )
    )
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        identifier = (
            await client.post("/api/collections", headers=headers, json={"name": "Histórico"})
        ).json()["id"]
        searched = await client.get("/api/datasets?q=climate&source=zenodo&sort=newest")
        token = searched.json()["history_token"]
        path = f"/api/collections/{identifier}/searches"
        saved = await client.post(path, headers=headers, json={"receipt": token})
        assert saved.status_code == 201
        assert saved.json()["snapshot"]["criteria"]["sort"] == "newest"
        duplicate = await client.post(path, headers=headers, json={"receipt": token})
        assert duplicate.json()["id"] == saved.json()["id"]
        assert len((await client.get(path)).json()) == 1
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as other:
            assert (await other.get(path)).status_code == 404
            assert (
                await other.post(path, headers=headers, json={"receipt": token})
            ).status_code == 404
        assert (
            await client.post(path, headers=headers, json={"receipt": token[:-1] + "x"})
        ).status_code == 409
        assert (
            await client.delete(path + "/" + saved.json()["id"], headers=headers)
        ).status_code == 204
        assert (await client.get(path)).json() == []
        discovery.connectors["zenodo"].detail.assert_not_called()
