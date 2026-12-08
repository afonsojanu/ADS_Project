from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi import HTTPException

from ads.connectors.base import SourcePage
from ads.discovery import Discovery
from ads.search_receipts import issue_receipt, read_receipt


def test_receipt_keeps_rights_and_formats_for_later_comparison():
    source = SimpleNamespace(
        source="zenodo",
        external_id="123",
        landing_urls=["https://zenodo.org/records/123"],
        title="Climate",
        license="cc-by-4.0",
        access="open",
        distributions=[{"name": "observations.csv"}],
    )
    item = SimpleNamespace(
        id="one",
        title="Climate",
        doi=None,
        version=None,
        license="cc-by-4.0",
        access="open",
        sources=[source],
    )
    result = SimpleNamespace(
        items=[item], sources=[], complete=True, returned_count=1, scope="page"
    )
    value = read_receipt(issue_receipt(result, {"q": "climate"}, b"secret"), b"secret")
    assert value["index"][0]["license"] == "cc-by-4.0"
    assert value["index"][0]["references"][0]["formats"] == ["csv"]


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


async def test_history_keeps_original_index_and_local_refinement(collection_app):
    source = SimpleNamespace(
        source="zenodo",
        external_id="123",
        landing_urls=["https://zenodo.org/records/123"],
        title="Climate",
        license=None,
        access="open",
        distributions=[],
    )
    item = SimpleNamespace(
        id="one",
        title="Climate",
        doi=None,
        version=None,
        license=None,
        access="open",
        sources=[source],
    )
    result = SimpleNamespace(
        items=[item], sources=[], complete=True, returned_count=1, scope="page"
    )
    token = issue_receipt(
        result,
        {"q": "climate", "source": "zenodo", "page": 1, "page_size": 12},
        collection_app.state.discovery.history_key,
    )
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        identifier = (
            await client.post("/api/collections", headers=headers, json={"name": "Teste"})
        ).json()["id"]
        path = f"/api/collections/{identifier}/searches"
        refinement = {"query": "clima", "mode": "all", "visible_ids": ["one"]}
        saved = await client.post(
            path, headers=headers, json={"receipt": token, "refinement": refinement}
        )
        assert saved.status_code == 201
        assert saved.json()["snapshot"]["index"][0]["id"] == "one"
        assert saved.json()["snapshot"]["refinement"] == refinement
        assert (
            await client.post(
                path, headers=headers, json={"receipt": token, "refinement": refinement}
            )
        ).json()["id"] == saved.json()["id"]
        empty_selection = await client.post(
            path,
            headers=headers,
            json={"receipt": token, "refinement": {**refinement, "visible_ids": []}},
        )
        assert empty_selection.status_code == 201
        assert empty_selection.json()["id"] != saved.json()["id"]
        invalid = await client.post(
            path,
            headers=headers,
            json={"receipt": token, "refinement": {**refinement, "visible_ids": ["forged"]}},
        )
        assert invalid.status_code == 422
        archive = (await client.get(f"/api/collections/{identifier}/archive")).json()
        assert {tuple(row["refinement"]["visible_ids"]) for row in archive["searches"]} == {
            (),
            ("one",),
        }
        imported = await client.post("/api/collections/import", headers=headers, json=archive)
        assert imported.status_code == 201
        restored = (await client.get(f"/api/collections/{imported.json()['id']}/searches")).json()
        assert len(restored) == 2
        assert (
            restored[0]["snapshot"]["refinement"] == refinement
            or restored[1]["snapshot"]["refinement"] == refinement
        )
        archive["searches"][0]["refinement"]["visible_ids"] = ["forged"]
        assert (
            await client.post("/api/collections/import", headers=headers, json=archive)
        ).status_code == 422
