from pathlib import Path

import httpx
import pytest

from ads.connectors.base import SourceError
from ads.connectors.re3data import Re3dataConnector

FIXTURES = Path(__file__).parent / "fixtures"


async def test_real_index_filter_paging_cache_and_detail():
    calls = []

    def response(request):
        calls.append(request.url.path)
        file = (
            "re3data-list.xml"
            if request.url.path.endswith("repositories")
            else "re3data-detail.xml"
        )
        return httpx.Response(200, content=(FIXTURES / file).read_bytes())

    async with httpx.AsyncClient(transport=httpx.MockTransport(response)) as client:
        connector = Re3dataConnector(client)
        result = await connector.search("zenODO", 1, 1)
        assert result.total == 1 and result.items[0].id == "r3d100010468"
        assert not result.has_next
        page = await connector.search("", 1, 1)
        assert page.has_next and page.total == 2
        detail = await connector.detail("r3d100010468")
    assert len(calls) == 2
    assert detail.name == "Zenodo" and detail.url == "https://zenodo.org/"
    assert "Natural Sciences" in detail.subjects
    assert detail.access


@pytest.mark.parametrize("content", [b"broken", b"<!DOCTYPE x><list/>", b"<wrong/>"])
async def test_malformed_xml(content):
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, content=content))
    ) as client:
        with pytest.raises(SourceError, match="SOURCE_INVALID_RESPONSE"):
            await Re3dataConnector(client).search("x", 1, 20)


async def test_re3data_unavailable_and_missing_fields():
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda request: httpx.Response(503, text="private"))
    ) as client:
        with pytest.raises(SourceError, match="SOURCE_UNAVAILABLE"):
            await Re3dataConnector(client).search("x", 1, 20)
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: httpx.Response(
                200,
                content=b"<list><repository><id>r3d1</id><name>Example</name></repository></list>",
            )
        )
    ) as client:
        result = await Re3dataConnector(client).search("", 1, 20)
        assert result.items[0].doi is None


async def test_legacy_index_is_explicit_when_current_index_fails():
    calls = []

    def response(request):
        calls.append(request.url.path)
        if "/v40/repositories" in request.url.path:
            return httpx.Response(500)
        return httpx.Response(200, content=(FIXTURES / "re3data-list.xml").read_bytes())

    async with httpx.AsyncClient(transport=httpx.MockTransport(response)) as client:
        result = await Re3dataConnector(client).search("Zenodo", 1, 20)
    assert result.index_status == "alternate"
    assert result.total == 1
    assert calls == ["/api/v40/repositories", "/api/v1/repositories"]


async def test_last_index_is_marked_stale_after_both_sources_fail():
    available = True

    def response(request):
        if available and "/v40/" in request.url.path:
            return httpx.Response(200, content=(FIXTURES / "re3data-list.xml").read_bytes())
        return httpx.Response(503)

    async with httpx.AsyncClient(transport=httpx.MockTransport(response)) as client:
        connector = Re3dataConnector(client)
        initial = await connector.search("Zenodo", 1, 20)
        assert initial.index_status == "current"
        available = False
        connector.expires = 0
        stale = await connector.search("Zenodo", 1, 20)
    assert stale.index_status == "stale"
    assert stale.total == 1


async def test_rate_limit_does_not_trigger_alternate_api_request():
    calls = []

    def response(request):
        calls.append(request.url.path)
        return httpx.Response(429)

    async with httpx.AsyncClient(transport=httpx.MockTransport(response)) as client:
        with pytest.raises(SourceError, match="SOURCE_RATE_LIMIT"):
            await Re3dataConnector(client).search("Zenodo", 1, 20)
    assert calls == ["/api/v40/repositories"]
