from unittest.mock import AsyncMock

import httpx

from ads.connectors.base import SourceDataset, SourceError, SourcePage
from ads.discovery import Discovery


async def test_rate_limit_backoff_keeps_other_source_and_recovers(monkeypatch):
    clock = [10000.0]
    monkeypatch.setattr("ads.discovery.time.monotonic", lambda: clock[0])
    async with httpx.AsyncClient() as client:
        discovery = Discovery(client)
        failed = AsyncMock(side_effect=SourceError("zenodo", "SOURCE_RATE_LIMIT", 429))
        discovery.connectors["zenodo"].search = failed
        good = SourcePage(
            source="openaire",
            page=1,
            page_size=20,
            total=1,
            has_next=False,
            items=[SourceDataset(source="openaire", external_id="one", raw={})],
        )
        discovery.connectors["openaire"].search = AsyncMock(return_value=good)
        result = await discovery.search("test", 1, 20, ["zenodo", "openaire"])
        assert not result.complete and len(result.items) == 1
        assert result.items[0].title is None
        assert result.sources[0].error == "SOURCE_RATE_LIMIT"
        await discovery.search("different", 1, 20, ["zenodo"])
        assert failed.call_count == 1
        clock[0] += 61
        await discovery.search("different", 1, 20, ["zenodo"])
        assert failed.call_count == 2
        await discovery.close()


async def test_expired_cache_failure_does_not_masquerade_as_fresh_success(monkeypatch):
    clock = [10000.0]
    monkeypatch.setattr("ads.discovery.time.monotonic", lambda: clock[0])
    async with httpx.AsyncClient() as client:
        discovery = Discovery(client)
        page = SourcePage(source="zenodo", page=1, page_size=20, total=0, has_next=False, items=[])
        fetch = AsyncMock(side_effect=[page, SourceError("zenodo", "SOURCE_TIMEOUT", 504)])
        discovery.connectors["zenodo"].search = fetch
        assert (await discovery.search("test", 1, 20, ["zenodo"])).complete
        assert (await discovery.search("test", 1, 20, ["zenodo"])).sources[0].cached
        clock[0] += 301
        result = await discovery.search("test", 1, 20, ["zenodo"])
        assert not result.complete and result.sources[0].error == "SOURCE_TIMEOUT"
        assert fetch.call_count == 2
        await discovery.close()


async def test_upstream_retry_after_is_exposed_and_respected():
    from ads.connectors.base import fetch_json

    async with httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: httpx.Response(429, headers={"Retry-After": "120"})
        )
    ) as client:
        try:
            await fetch_json(client, "zenodo", "https://zenodo.org/api/records")
        except SourceError as error:
            assert error.retry_after_seconds == 120
        else:
            raise AssertionError("Rate limit must remain an error")
