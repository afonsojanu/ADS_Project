import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx

from ads.ai_analysis import (
    SearchPlan,
    collection_overview,
    facts_for,
    relevant_records,
    usable_question,
)
from ads.connectors.zenodo import map_dataset
from ads.processing import AnalysisAdmission


def test_conflicts_are_not_hidden_as_one_source_value():
    source = SimpleNamespace(
        source="zenodo",
        distributions=[],
        license="CC BY 4.0",
        access="open",
        description="Primeira descrição",
    )
    dataset = SimpleNamespace(
        title="Dados",
        doi=None,
        license=None,
        access=None,
        subjects=[],
        description=None,
        sources=[source],
        conflicts=["license", "access", "description"],
    )
    facts = facts_for(dataset)
    assert facts["license"] == "Divergência entre fontes"
    assert facts["access"] == "Divergência entre fontes"
    assert facts["description"] == "Descrições divergentes entre fontes"


def test_analysis_admission_limits_one_owner_without_blocking_others():
    admission = AnalysisAdmission()
    for _ in range(6):
        assert admission.allow("owner-one", "client")
    assert not admission.allow("owner-one", "client")
    assert admission.allow("owner-two", "client")


def test_long_or_linked_model_question_uses_complete_fallback():
    assert usable_question("Como confirmar a cobertura temporal?", "pt") == (
        "Como confirmar a cobertura temporal?"
    )
    assert usable_question("O ficheiro inclui " + "detalhes " * 40, "pt") == (
        "Que características do ficheiro original devem ser confirmadas para este estudo?"
    )
    assert usable_question("Check https://example.org/file?", "en") == (
        "What should be checked in the original file for this research goal?"
    )


def test_collection_retrieval_considers_all_saved_records_before_selecting_evidence():
    records = [
        {
            "dataset_id": str(i),
            "facts": {
                "title": f"Record {i}",
                "description": "",
                "license": "CC BY",
                "subjects": "",
            },
            "note": "",
            "tags": [],
            "decision": "review",
        }
        for i in range(10)
    ]
    records[-1]["facts"]["title"] = "Clima em Portugal"
    selected = relevant_records("Quais os dados de clima em Portugal?", records)
    assert len(selected) == 8
    assert selected[0]["dataset_id"] == "9"


def test_collection_overview_counts_every_saved_reference():
    records = [
        {"decision": "candidate", "facts": {"doi": "10.1/a", "license": "CC BY", "access": "open"}},
        {"decision": "review", "facts": {"doi": "", "license": "", "access": ""}},
        {
            "decision": "excluded",
            "facts": {"doi": "", "license": "Divergência entre fontes", "access": "restricted"},
        },
    ]
    assert collection_overview(records) == {
        "total": 3,
        "decisions": {"candidate": 1, "review": 1, "excluded": 1},
        "missing": {"doi": 2, "license": 1, "access": 1},
        "conflicts": {"license": 1, "access": 0},
    }


async def test_local_analysis_uses_only_owned_saved_metadata(collection_app):
    app = collection_app
    app.state.settings.ollama_base_url = "http://localhost:11434"
    hits = json.loads((Path(__file__).parent / "fixtures/zenodo.json").read_text())["hits"]["hits"]
    app.state.discovery.connectors["zenodo"].detail = AsyncMock(
        side_effect=[map_dataset(hit) for hit in hits]
    )
    headers = {"X-ADS-Request": "1"}
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        collection = await owner.post("/api/collections", headers=headers, json={"name": "Clima"})
        assert collection.status_code == 201
        path = f"/api/collections/{collection.json()['id']}"
        dataset_ids = []
        for hit in hits:
            saved = await owner.post(
                path + "/items",
                headers=headers,
                json={"source": "zenodo", "external_id": str(hit["id"])},
            )
            assert saved.status_code == 200
            dataset_ids = [item["id"] for item in saved.json()["items"]]
        assert len(dataset_ids) == 2
        model_response = {
            "focus_fields": ["license", "formats", "description"],
            "questions": [
                {
                    "dataset_id": item_id,
                    "question": "Que cobertura temporal tem o ficheiro publicado na fonte?",
                }
                for item_id in dataset_ids
            ],
        }
        mocked = AsyncMock(
            return_value=httpx.Response(
                200,
                json={"message": {"content": json.dumps(model_response)}},
                request=httpx.Request("POST", "http://localhost:11434/api/chat"),
            )
        )
        app.state.ollama_client.post = mocked
        payload = {
            "dataset_ids": dataset_ids,
            "goal": "Identificar dados climáticos para um modelo de previsão",
            "language": "pt",
        }
        invalid_goal = await owner.post(
            path + "/analysis", headers=headers, json={**payload, "goal": "              "}
        )
        assert invalid_goal.status_code == 422
        assert mocked.await_count == 0
        assert (await owner.post(path + "/analysis", json=payload)).status_code == 403
        result = await owner.post(path + "/analysis", headers=headers, json=payload)
        assert result.status_code == 200
        assert result.json()["basis"] == "saved_metadata"
        assert [item["dataset_id"] for item in result.json()["assessments"]] == dataset_ids
        assert result.json()["focus_fields"] == ["license", "formats", "description"]
        assert result.json()["assessments"][0]["evidence"][0]["value"] != "—"
        assert all(item["question_source"] == "model" for item in result.json()["assessments"])
        request_payload = mocked.await_args.kwargs["json"]
        assert request_payload["stream"] is False
        assert len(json.loads(request_payload["messages"][1]["content"])["records"]) == 2
        assert "raw" not in request_payload["messages"][1]["content"]

        model_response["questions"] = model_response["questions"][:1]
        mocked.return_value = httpx.Response(
            200,
            json={"message": {"content": json.dumps(model_response)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
        incomplete = await owner.post(path + "/analysis", headers=headers, json=payload)
        assert incomplete.status_code == 200
        assert [item["question_source"] for item in incomplete.json()["assessments"]] == [
            "model",
            "fallback",
        ]
        assert incomplete.json()["assessments"][1]["question"].endswith("?")
        mocked.reset_mock()

        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            denied = await other.post(path + "/analysis", headers=headers, json=payload)
            assert denied.status_code == 404
            assert mocked.await_count == 0

        missing = await owner.post(
            path + "/analysis",
            headers=headers,
            json={
                **payload,
                "dataset_ids": [dataset_ids[0], "00000000-0000-0000-0000-000000000001"],
            },
        )
        assert missing.status_code == 404
        assert mocked.await_count == 0


def test_search_plan_rejects_urls_and_invalid_filters():
    from pydantic import ValidationError

    for candidate in (
        {"query": "https://example.org", "access": ""},
        {"query": "climate", "access": "public"},
        {"query": " ", "access": ""},
        {"query": "climate", "alternatives": ["<script>"]},
    ):
        try:
            SearchPlan.model_validate(candidate)
        except ValidationError:
            pass
        else:
            raise AssertionError(f"Accepted invalid search plan: {candidate}")


async def test_local_search_plan_only_suggests_and_validates_model_output(collection_app):
    app = collection_app
    app.state.settings.ollama_base_url = "http://localhost:11434"
    model_response = {
        "query": "climate precipitation Portugal",
        "alternatives": ["rainfall Portugal"],
        "subject": "climate",
        "access": "open",
        "sort": "relevance",
    }
    mocked = AsyncMock(
        return_value=httpx.Response(
            200,
            json={"message": {"content": json.dumps(model_response)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
    )
    app.state.ollama_client.post = mocked
    app.state.discovery.search = AsyncMock()
    headers = {"X-ADS-Request": "1"}
    payload = {"goal": "Find open climate and rainfall datasets in Portugal", "language": "en"}
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://localhost"
    ) as client:
        assert (await client.post("/api/ai/search-plan", json=payload)).status_code == 403
        result = await client.post("/api/ai/search-plan", headers=headers, json=payload)
        assert result.status_code == 200
        assert result.json()["query"] == model_response["query"]
        assert result.json()["basis"] == "local_suggestion"
        app.state.discovery.search.assert_not_awaited()

        model_response["query"] = "https://bad.example"
        mocked.return_value = httpx.Response(
            200,
            json={"message": {"content": json.dumps(model_response)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
        invalid = await client.post("/api/ai/search-plan", headers=headers, json=payload)
        assert invalid.status_code == 502
        app.state.discovery.search.assert_not_awaited()


async def test_collection_question_cites_only_owned_saved_references(collection_app):
    app = collection_app
    app.state.settings.ollama_base_url = "http://localhost:11434"
    headers = {"X-ADS-Request": "1"}
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner:
        created = await owner.post("/api/collections", headers=headers, json={"name": "Clima"})
        path = f"/api/collections/{created.json()['id']}"
        selected = await owner.post(
            path + "/items",
            headers=headers,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = selected.json()["items"][0]["id"]
        model = {
            "claims": [
                {
                    "text": "A licença desta referência deve ser confirmada na origem.",
                    "citations": [
                        {"dataset_id": dataset_id, "field": "license", "presence": "present"}
                    ],
                }
            ],
        }
        mocked = AsyncMock(
            return_value=httpx.Response(
                200,
                json={"message": {"content": json.dumps(model)}},
                request=httpx.Request("POST", "http://localhost:11434/api/chat"),
            )
        )
        app.state.ollama_client.post = mocked
        payload = {"question": "Que licença é declarada nesta coleção?", "language": "pt"}
        response = await owner.post(path + "/questions", headers=headers, json=payload)
        assert response.status_code == 200
        citation = response.json()["claims"][0]["citations"][0]
        assert citation["dataset_id"] == dataset_id
        assert citation["field"] == "license"
        assert citation["presence"] == "present"
        assert response.json()["considered_count"] == 1
        assert response.json()["detailed_count"] == 1
        sent = json.loads(mocked.await_args.kwargs["json"]["messages"][1]["content"])
        assert sent["catalogue"][0]["id"] == dataset_id
        assert citation["value"] == sent["selected_records"][0]["facts"]["license"]
        assert "raw" not in mocked.await_args.kwargs["json"]["messages"][1]["content"]
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (
                await other.post(path + "/questions", headers=headers, json=payload)
            ).status_code == 404
        model["claims"][0]["citations"][0]["dataset_id"] = "00000000-0000-0000-0000-000000000001"
        mocked.return_value = httpx.Response(
            200,
            json={"message": {"content": json.dumps(model)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
        assert (
            await owner.post(path + "/questions", headers=headers, json=payload)
        ).status_code == 502
        model["claims"][0]["citations"][0] = {
            "dataset_id": dataset_id,
            "field": "note",
            "presence": "missing",
        }
        mocked.return_value = httpx.Response(
            200,
            json={"message": {"content": json.dumps(model)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
        missing = await owner.post(path + "/questions", headers=headers, json=payload)
        assert missing.status_code == 200
        assert missing.json()["claims"][0]["citations"][0]["value"] == ""
        model["claims"][0]["citations"][0] = {
            "dataset_id": dataset_id,
            "field": "unknown",
            "presence": "present",
        }
        mocked.return_value = httpx.Response(
            200,
            json={"message": {"content": json.dumps(model)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
        assert (
            await owner.post(path + "/questions", headers=headers, json=payload)
        ).status_code == 502
        model["claims"][0]["citations"][0] = {
            "dataset_id": dataset_id,
            "field": "license",
            "presence": "missing",
        }
        mocked.return_value = httpx.Response(
            200,
            json={"message": {"content": json.dumps(model)}},
            request=httpx.Request("POST", "http://localhost:11434/api/chat"),
        )
        assert (
            await owner.post(path + "/questions", headers=headers, json=payload)
        ).status_code == 502
