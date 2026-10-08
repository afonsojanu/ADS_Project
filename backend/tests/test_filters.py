import json
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from ads.connectors.base import SearchFilters, SourceDataset, SourcePage
from ads.connectors.openaire import OpenAIREConnector
from ads.connectors.zenodo import ZenodoConnector
from ads.discovery import Discovery
from ads.main import create_app

FIXTURES = Path(__file__).parent / "fixtures"


async def test_openaire_filters_are_global_and_quoted():
    def respond(request):
        params = request.url.params
        assert params["subjects"] == '"climate change"'
        assert params["accessRightLabel"] == '"Open Access"'
        assert params["sortBy"] == "publicationDate DESC"
        assert params["page"] == "2"
        return httpx.Response(200, json=json.loads((FIXTURES / "openaire.json").read_text()))

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        await OpenAIREConnector(client).search(
            "climate", 2, 2, SearchFilters(subject="climate change", access="open", sort="newest")
        )


async def test_zenodo_filters_are_global_and_literals_escaped():
    def respond(request):
        params = request.url.params
        assert params["q"].startswith('"climate" AND ')
        assert 'license.identifier:"cc-by-4.0"' in params["q"]
        assert 'filetype:"csv"' in params["q"]
        assert 'access_right:"open"' in params["q"]
        assert 'keywords:"climate \\"quoted\\""' in params["q"]
        assert params["sort"] == "-mostrecent"
        return httpx.Response(200, json=json.loads((FIXTURES / "zenodo.json").read_text()))

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        await ZenodoConnector(client).search(
            "climate",
            1,
            2,
            SearchFilters(
                subject='climate "quoted"',
                license="cc-by-4.0",
                access="open",
                format="csv",
                sort="oldest",
            ),
        )


def test_unsupported_filters_are_rejected_before_upstream():
    with TestClient(create_app()) as client:
        result = client.get("/api/datasets?q=climate&format=csv")
        assert result.status_code == 422
        assert "Zenodo" in result.json()["message"]
        assert client.get("/api/datasets?q=x&access=unknown").status_code == 422


async def test_filter_variants_do_not_share_cache():
    from unittest.mock import AsyncMock

    discovery = Discovery(None)
    discovery.connectors["zenodo"].search = AsyncMock(
        return_value=SourcePage(
            source="zenodo",
            page=1,
            page_size=1,
            total=1,
            has_next=False,
            items=[SourceDataset(source="zenodo", external_id="1", raw={})],
        )
    )
    await discovery.fetch("zenodo", "test", 1, 1, SearchFilters(format="csv"))
    await discovery.fetch("zenodo", "test", 1, 1, SearchFilters(format="json"))
    await discovery.fetch("zenodo", "test", 1, 1, SearchFilters(format="csv"))
    assert discovery.connectors["zenodo"].search.await_count == 2


async def test_search_text_cannot_escape_filter_conjunction():
    def respond(request):
        assert (
            request.url.params["q"]
            == '"climate) OR access_right:restricted OR (climate" AND access_right:"open"'
        )
        return httpx.Response(200, json=json.loads((FIXTURES / "zenodo.json").read_text()))

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        await ZenodoConnector(client).search(
            "climate) OR access_right:restricted OR (climate", 1, 2, SearchFilters(access="open")
        )
