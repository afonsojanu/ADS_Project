import gzip
import hashlib
import json
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

from ads.collections import ItemAnnotation
from ads.main import create_app
from ads.models import AnonymousSession
from ads.search_receipts import issue_receipt


def test_exclusion_requires_a_documented_reason():
    assert ItemAnnotation(note=None, tags=[], decision="candidate").decision_reason is None
    with pytest.raises(ValueError):
        ItemAnnotation(note=None, tags=[], decision="excluded")
    saved = ItemAnnotation(
        note=None, tags=[], decision="excluded", decision_reason="  Sem licença. "
    )
    assert saved.decision_reason == "Sem licença."


def test_collection_mutations_require_application_header():
    with TestClient(create_app()) as client:
        response = client.post("/api/collections", json={"name": "Example"})
        assert response.status_code == 403
        assert "owner_id" not in response.text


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


async def test_research_dossier_is_private_and_contains_only_reference_metadata(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        collection = await owner.post(
            "/api/collections",
            headers=headers,
            json={"name": "Clima", "description": "Avaliar séries"},
        )
        identifier = collection.json()["id"]
        saved = await owner.post(
            f"/api/collections/{identifier}/items",
            headers=headers,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = saved.json()["items"][0]["id"]
        response = await owner.get(f"/api/collections/{identifier}/dossier")
        assert response.status_code == 200
        dossier = response.json()
        assert dossier["collection"]["objective"] == "Avaliar séries"
        assert dossier["references"][0]["id"] == dataset_id
        assert "raw" not in response.text
        assert "sample" not in response.text
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get(f"/api/collections/{identifier}/dossier")).status_code == 404


async def test_global_library_searches_owned_collections_without_exposing_other_accounts(
    collection_app,
):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as first:
        for name in ("Estudo A", "Estudo B"):
            created = await first.post("/api/collections", headers=headers, json={"name": name})
            identifier = created.json()["id"]
            saved = await first.post(
                f"/api/collections/{identifier}/items",
                headers=headers,
                json={"source": "zenodo", "external_id": "23077368"},
            )
            dataset_id = saved.json()["items"][0]["id"]
            await first.patch(
                f"/api/collections/{identifier}/items/{dataset_id}",
                headers=headers,
                json={
                    "tags": ["hidrologia"],
                    "note": "Série mensal",
                    "decision": "candidate" if name == "Estudo A" else "review",
                },
            )
        result = await first.get("/api/collections/library?q=hidrologia")
        assert result.status_code == 200
        assert {item["collection_name"] for item in result.json()["items"]} == {
            "Estudo A",
            "Estudo B",
        }
        assert (await first.get("/api/collections/library?q=ausente")).json()["items"] == []
        filtered = await first.get(
            "/api/collections/library?source=zenodo&decision=candidate&license=cc-by&sort=title"
        )
        assert filtered.status_code == 200
        assert [item["collection_name"] for item in filtered.json()["items"]] == ["Estudo A"]
        assert filtered.json()["items"][0]["sources"] == ["zenodo"]
        assert filtered.json()["items"][0]["license"] == "cc-by-4.0"
        assert (await first.get("/api/collections/library?source=openaire")).json()["items"] == []
        preparable = await first.get("/api/collections/preparable")
        assert preparable.status_code == 200
        assert len(preparable.json()["items"]) == 2
        assert {item["filename"] for item in preparable.json()["items"]} == {"data.csv"}
        assert all(item["record_id"] == "23077368" for item in preparable.json()["items"])
        assert (await first.get("/api/collections/library?decision=invalid")).status_code == 422
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get("/api/collections/library?q=hidrologia")).json()["items"] == []
            assert (await other.get("/api/collections/preparable")).json()["items"] == []


async def test_item_decisions_keep_private_history_without_duplicate_noop(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        created = await owner.post("/api/collections", headers=headers, json={"name": "Estudo"})
        identifier = created.json()["id"]
        saved = await owner.post(
            f"/api/collections/{identifier}/items",
            headers=headers,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = saved.json()["items"][0]["id"]
        base = f"/api/collections/{identifier}/items/{dataset_id}"
        for _ in range(2):
            assert (
                await owner.patch(
                    base,
                    headers=headers,
                    json={"decision": "candidate", "note": "Adequado"},
                )
            ).status_code == 200
        history = (await owner.get(base + "/history")).json()
        assert len(history) == 1
        assert history[0]["before"]["decision"] == "review"
        assert history[0]["after"]["note"] == "Adequado"
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get(base + "/history")).status_code == 404


async def test_collection_archive_round_trip_keeps_metadata_without_files(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        created = await owner.post(
            "/api/collections", headers=headers, json={"name": "Clima", "description": "Séries"}
        )
        identifier = created.json()["id"]
        saved = await owner.post(
            f"/api/collections/{identifier}/items",
            headers=headers,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = saved.json()["items"][0]["id"]
        await owner.patch(
            f"/api/collections/{identifier}/items/{dataset_id}",
            headers=headers,
            json={"decision": "candidate", "note": "Série útil"},
        )
        await owner.patch(
            f"/api/collections/{identifier}/items/{dataset_id}",
            headers=headers,
            json={"note": "Licença por confirmar"},
        )
        receipt = issue_receipt(
            SimpleNamespace(items=[], sources=[], complete=True, returned_count=0, scope="Página"),
            {
                "q": "climate",
                "source": "all",
                "page": 1,
                "page_size": 12,
                "subject": "",
                "license": "",
                "access": "",
                "format": "",
                "sort": "relevance",
            },
            collection_app.state.discovery.history_key,
        )
        assert (
            await owner.post(
                f"/api/collections/{identifier}/searches",
                headers=headers,
                json={"receipt": receipt},
            )
        ).status_code == 201
        archive = await owner.get(f"/api/collections/{identifier}/archive")
        assert archive.status_code == 200
        assert archive.json()["format"] == "ads-collection-v1"
        zipped = await owner.get(f"/api/collections/{identifier}/archive?compressed=true")
        assert zipped.status_code == 200
        assert zipped.headers["content-type"] == "application/gzip"
        assert json.loads(gzip.decompress(zipped.content)) == archive.json()
        restored = await owner.post(
            "/api/collections/import-gzip",
            headers={**headers, "Content-Type": "application/gzip"},
            content=zipped.content,
        )
        assert restored.status_code == 201
        assert [
            revision["after"]["note"] for revision in archive.json()["items"][0]["history"]
        ] == ["Série útil", "Licença por confirmar"]
        assert "original_path" not in archive.text
        assert "output_path" not in archive.text
        broken = archive.json()
        broken["items"][0]["sources"][0]["external_id"] = "999"
        assert (
            await owner.post("/api/collections/import", headers=headers, json=broken)
        ).status_code == 422
        legacy = archive.json()
        legacy["searches"][0]["index"] = [
            {
                "id": "legacy-one",
                "title": "Climate",
                "doi": None,
                "version": None,
                "references": [{"source": "zenodo", "external_id": "23077368", "url": None}],
            }
        ]
        imported = await owner.post("/api/collections/import", headers=headers, json=legacy)
        assert imported.status_code == 201
        detail = await owner.get(f"/api/collections/{imported.json()['id']}")
        assert detail.json()["items"][0]["doi"] == "10.5281/zenodo.23077368"
        imported_id = detail.json()["items"][0]["id"]
        assert detail.json()["item_annotations"][imported_id]["note"] == "Licença por confirmar"
        imported_source = await owner.get("/api/collections/library?source=zenodo")
        assert imported_source.status_code == 200
        assert any(
            item["dataset_id"] == imported_id and "zenodo" in item["sources"]
            for item in imported_source.json()["items"]
        )
        preparable = await owner.get("/api/collections/preparable")
        assert any(item["dataset_id"] == imported_id for item in preparable.json()["items"])
        queued = await owner.post(
            "/api/preparations/zenodo/jobs",
            headers=headers,
            json={
                "record_id": "23077368",
                "filename": "data.csv",
                "rights_confirmed": True,
                "collection_id": imported.json()["id"],
                "dataset_id": imported_id,
            },
        )
        assert queued.status_code == 202
        assert queued.json()["provenance"]["research_context"]["dataset_id"] == imported_id
        imported_description = detail.json()["items"][0]["description"]
        if imported_description:
            search_term = imported_description.split()[0]
            library = await owner.get("/api/collections/library", params={"q": search_term})
            assert any(item["dataset_id"] == imported_id for item in library.json()["items"])
        revisions = await owner.get(
            f"/api/collections/{imported.json()['id']}/items/{imported_id}/history"
        )
        assert len(revisions.json()) == 2
        history = await owner.get(f"/api/collections/{imported.json()['id']}/searches")
        assert history.json()[0]["snapshot"]["criteria"]["q"] == "climate"
        legacy_index = history.json()[0]["snapshot"]["index"][0]
        assert "license" not in legacy_index
        assert "formats" not in legacy_index["references"][0]
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get(f"/api/collections/{identifier}/archive")).status_code == 404
            altered = archive.json()
            altered["items"][0]["sources"][0]["raw"]["metadata"]["title"] = "Título alterado"
            other_import = await other.post(
                "/api/collections/import", headers=headers, json=altered
            )
            assert other_import.status_code == 201
            other_detail = await other.get(f"/api/collections/{other_import.json()['id']}")
            assert other_detail.json()["items"][0]["title"] == "Título alterado"
            library = await other.get("/api/collections/library?q=T%C3%ADtulo%20alterado")
            assert library.status_code == 200
            assert library.json()["items"][0]["title"] == "Título alterado"
            original_detail = await owner.get(f"/api/collections/{identifier}")
            assert original_detail.json()["items"][0]["title"] != "Título alterado"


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


async def test_collection_dossier_notes_tags_and_description_are_private(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        created = await owner.post(
            "/api/collections",
            headers=headers,
            json={"name": "Estudo costeiro", "description": "  Seleção para avaliar erosão.  "},
        )
        assert created.status_code == 201
        identifier = created.json()["id"]
        assert created.json()["description"] == "Seleção para avaliar erosão."
        base = f"/api/collections/{identifier}"
        selected = await owner.post(
            base + "/items",
            headers=headers,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = selected.json()["items"][0]["id"]
        annotation_path = base + f"/items/{dataset_id}"
        saved = await owner.patch(
            annotation_path,
            headers=headers,
            json={
                "note": "  Confirmar a licença com o grupo.  ",
                "tags": ["Clima", "Por rever"],
                "decision": "candidate",
                "decision_reason": "  Tem dados de clima.  ",
            },
        )
        assert saved.status_code == 200
        assert saved.json() == {
            "note": "Confirmar a licença com o grupo.",
            "tags": ["Clima", "Por rever"],
            "decision": "candidate",
            "decision_reason": "Tem dados de clima.",
        }
        reopened = await owner.get(base)
        assert reopened.json()["item_annotations"][dataset_id] == saved.json()
        older_client = await owner.patch(
            annotation_path,
            headers=headers,
            json={"note": "Revisão posterior", "tags": ["Clima"]},
        )
        assert older_client.status_code == 200
        assert older_client.json()["decision"] == "candidate"
        assert older_client.json()["decision_reason"] == "Tem dados de clima."
        assert (
            await owner.patch(
                annotation_path,
                headers=headers,
                json={"note": None, "tags": [], "decision": "excluded"},
            )
        ).status_code == 422
        assert (
            await owner.patch(
                annotation_path,
                headers=headers,
                json={"note": "x", "tags": ["Duplicada", "duplicada"]},
            )
        ).status_code == 422
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get(base)).status_code == 404
            assert (
                await other.patch(
                    annotation_path,
                    headers=headers,
                    json={"note": "Alteração externa", "tags": []},
                )
            ).status_code == 404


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
