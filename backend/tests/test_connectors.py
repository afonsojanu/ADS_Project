import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from ads.connectors.base import SourceError
from ads.connectors.openaire import OpenAIREConnector, map_dataset
from ads.connectors.openaire import map_dataset as map_openaire
from ads.connectors.zenodo import ZenodoConnector
from ads.connectors.zenodo import map_dataset as map_zenodo
from ads.main import create_app

FIXTURES = Path(__file__).parent / "fixtures"


async def test_openaire_real_fixture_and_pagination():
    payload = json.loads((FIXTURES / "openaire.json").read_text())

    def respond(request):
        assert request.url.path == "/graph/v4/research-products"
        assert request.url.params["filter"] == "type:dataset"
        assert request.url.params["page_size"] == "2"
        assert request.url.params["page"] == "2"
        return httpx.Response(200, json=payload)

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        result = await OpenAIREConnector(client).search("climate", 2, 2)
    assert result.page == 2 and result.has_next
    assert result.items[0].doi == "10.7910/dvn/xptmgf"
    assert result.items[0].license == "CC 0"
    assert result.items[0].landing_urls
    assert result.items[1].license is None
    assert result.items[0].raw["type"] == "dataset"


async def test_openaire_detail_uses_exact_identifier():
    record = {"id": "doi_________::actual", "type": "dataset", "mainTitle": "Data"}

    def respond(request):
        assert request.url.params["filter"].startswith("id:doi_________::")
        return httpx.Response(200, json={"header": {"numFound": 1}, "results": [record]})

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        connector = OpenAIREConnector(client)
        assert (await connector.detail(record["id"])).title == "Data"
        with pytest.raises(SourceError, match="SOURCE_NOT_FOUND"):
            await connector.detail("doi_________::different")


def test_missing_optional_metadata():
    item = map_dataset({"id": "test", "type": "dataset"})
    assert item.title is None and item.authors == [] and item.access is None


def test_v4_access_labels_are_normalized_for_cross_source_comparison():
    assert map_dataset({"id": "one", "bestAccessRight": {"label": "OPEN"}}).access == "open"
    assert map_dataset({"id": "two", "bestAccessRight": {"label": "Embargo"}}).access == "embargoed"
    assert map_dataset({"id": "three", "bestAccessRight": {"label": "Unknown"}}).access is None


@pytest.mark.parametrize(
    "status,code",
    [(429, "SOURCE_RATE_LIMIT"), (503, "SOURCE_UNAVAILABLE"), (404, "SOURCE_NOT_FOUND")],
)
async def test_source_failures(status, code):
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(status, text="secret"))
    ) as client:
        with pytest.raises(SourceError) as error:
            await OpenAIREConnector(client).search("climate", 1, 20)
    assert error.value.code == code
    assert "secret" not in str(error.value)


async def test_timeout_and_invalid_response():
    def timeout(request):
        raise httpx.ReadTimeout("secret", request=request)

    async with httpx.AsyncClient(transport=httpx.MockTransport(timeout)) as client:
        with pytest.raises(SourceError, match="SOURCE_TIMEOUT"):
            await OpenAIREConnector(client).search("climate", 1, 20)
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, json={}))
    ) as client:
        with pytest.raises(SourceError, match="SOURCE_INVALID_RESPONSE"):
            await OpenAIREConnector(client).search("climate", 1, 20)


def test_source_route_validates_and_returns_safe_error():
    app = create_app()
    with TestClient(app) as client:
        original = app.state.upstream
        app.state.upstream = httpx.AsyncClient(
            transport=httpx.MockTransport(lambda request: httpx.Response(429, text="private"))
        )
        assert client.get("/api/sources/openaire/datasets?q=x&page_size=101").status_code == 422
        response = client.get("/api/sources/openaire/datasets?q=climate")
        assert response.status_code == 429
        assert response.json()["code"] == "SOURCE_RATE_LIMIT"
        assert response.json()["request_id"]
        assert "private" not in response.text
        app.state.upstream = original


async def test_zenodo_real_fixture_and_detail():
    payload = json.loads((FIXTURES / "zenodo.json").read_text())
    record = payload["hits"]["hits"][0]

    def respond(request):
        if request.url.path.endswith("/records"):
            assert request.url.params["resource_type"] == "dataset"
            return httpx.Response(200, json=payload)
        return httpx.Response(200, json=record)

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        connector = ZenodoConnector(client)
        page = await connector.search("climate", 1, 2)
        detail = await connector.detail(record["id"])
    assert len(page.items) == 2 and page.has_next
    assert detail.doi == "10.5281/zenodo.23077368"
    assert detail.version == "2025-10-31"
    assert detail.license == "cc-by-4.0"
    assert detail.relations
    assert any(f["name"] == "data.csv" for f in detail.distributions)


def test_zenodo_restricted_file_and_missing_license():
    item = map_zenodo(
        {
            "id": 1,
            "metadata": {"access_right": "restricted"},
            "files": [{"key": "private.csv", "links": {"self": "secret"}}],
        }
    )
    assert item.license is None
    assert item.distributions[0]["download_url"] is None
    assert item.distributions[0]["access"] == "restricted"


async def test_zenodo_refuses_non_dataset_and_errors():
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: httpx.Response(
                200, json={"id": 1, "metadata": {"resource_type": {"type": "publication"}}}
            )
        )
    ) as client:
        with pytest.raises(SourceError, match="SOURCE_NOT_FOUND"):
            await ZenodoConnector(client).detail(1)
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(503))
    ) as client:
        with pytest.raises(SourceError, match="SOURCE_UNAVAILABLE"):
            await ZenodoConnector(client).search("x", 1, 20)


def test_zenodo_route_detail_and_validation():
    app = create_app()
    with TestClient(app) as client:
        original = app.state.upstream
        app.state.upstream = httpx.AsyncClient(
            transport=httpx.MockTransport(
                lambda request: httpx.Response(
                    200,
                    json={
                        "id": 1,
                        "metadata": {"resource_type": {"type": "dataset"}, "title": "Dataset"},
                    },
                )
            )
        )
        assert client.get("/api/sources/zenodo/datasets/1").json()["title"] == "Dataset"
        assert client.get("/api/sources/zenodo/datasets/0").status_code == 422
        app.state.upstream = original


async def test_zenodo_pagination_cap_and_inexact_total():
    payload = {
        "hits": {"total": {"value": 20000, "relation": "gte"}, "hits": []},
        "links": {"next": "https://zenodo.org/api/records/?page=501"},
    }
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, json=payload))
    ) as client:
        result = await ZenodoConnector(client).search("x", 500, 20)
    assert not result.has_next
    assert result.total_relation == "gte"


async def test_malformed_nested_metadata_is_safe_error():
    payload = {"hits": {"total": 1, "hits": [{"metadata": "invalid"}]}}
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, json=payload))
    ) as client:
        with pytest.raises(SourceError, match="SOURCE_INVALID_RESPONSE"):
            await ZenodoConnector(client).search("x", 1, 20)


def test_openaire_project_links_are_not_scientific_relations():
    record = {"id": "example", "links": [{"identifier": "project", "relation": "fundedBy"}]}
    item = map_openaire(record)
    assert item.relations == []
    assert not item.relations_supported
    assert item.raw["links"] == record["links"]


def test_zenodo_relations_preserve_direction_and_unknown_fields():
    item = map_zenodo(
        {
            "id": 1,
            "metadata": {
                "related_identifiers": [
                    {"identifier": "10.1234/target", "relation": "isDerivedFrom", "scheme": "doi"},
                    {"identifier": "unresolved-id", "relation": {"bad": "shape"}},
                    {"identifier": 123},
                ]
            },
        }
    )
    assert item.relations_supported
    assert item.relations[0]["relation"] == "isDerivedFrom"
    assert item.relations[0]["identifier"] == "10.1234/target"
    assert item.relations[1]["relation"] is None
    assert len(item.relations) == 2


def test_malformed_relation_metadata_is_not_reported_as_known_absence():
    malformed = map_zenodo({"id": 1, "metadata": {"related_identifiers": {"bad": "shape"}}})
    assert malformed.relations == []
    assert malformed.relations_warning
    absent = map_zenodo({"id": 1, "metadata": {}})
    assert absent.relations == []
    assert absent.relations_warning is None
