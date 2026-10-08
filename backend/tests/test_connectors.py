import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from ads.connectors.base import SourceError
from ads.connectors.openaire import OpenAIREConnector, map_dataset
from ads.main import create_app

FIXTURES = Path(__file__).parent / "fixtures"


async def test_openaire_real_fixture_and_pagination():
    payload = json.loads((FIXTURES / "openaire.json").read_text())

    def respond(request):
        assert request.url.params["type"] == "dataset"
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


def test_missing_optional_metadata():
    item = map_dataset({"id": "test", "type": "dataset"})
    assert item.title is None and item.authors == [] and item.access is None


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
