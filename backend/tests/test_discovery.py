import asyncio
import time
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, update

from ads.connectors.base import SourceDataset, SourceError, SourcePage
from ads.database import session_factory
from ads.discovery import Discovery, aggregate, normalize_doi
from ads.main import create_app
from ads.models import DiscoveryCache


def record(source="openaire", id="1", doi="10.1234/example", version=None, **kwargs):
    return SourceDataset(
        source=source,
        external_id=id,
        doi=doi,
        version=version,
        title=kwargs.pop("title", "Example"),
        raw={"id": id},
        **kwargs,
    )


def test_doi_equivalence_merges_provenance_and_preserves_conflicts():
    items = aggregate(
        [
            record(license="CC0"),
            record("zenodo", "2", "https://doi.org/10.1234/EXAMPLE", license="CC-BY"),
        ]
    )
    assert len(items) == 1 and len(items[0].sources) == 2
    assert items[0].license is None and "license" in items[0].conflicts
    assert items[0].sources[0].raw == {"id": "1"}
    assert items[0].doi == "10.1234/example"


def test_versions_and_unidentified_records_stay_separate():
    items = aggregate(
        [
            record(version="v1"),
            record("zenodo", "2", version="v2"),
            record("zenodo", "3", doi=None),
            record("zenodo", "4", doi=None),
        ]
    )
    assert len(items) == 4
    assert all(len(i.possible_matches) == 3 for i in items)
    assert len({i.id for i in items}) == 4
    assert items[0].id == aggregate([record(version="v1")])[0].id


@pytest.mark.parametrize("value", [None, "bad", "https://evil.example/10.1234/x"])
def test_invalid_doi_not_identity(value):
    assert normalize_doi(value) is None


async def test_partial_failure_cache_and_no_global_total():
    discovery = Discovery(None)
    good = AsyncMock(
        return_value=SourcePage(
            source="zenodo", page=1, page_size=12, total=1, has_next=False, items=[record("zenodo")]
        )
    )
    discovery.connectors["zenodo"].search = good
    discovery.connectors["openaire"].search = AsyncMock(
        side_effect=SourceError("openaire", "SOURCE_TIMEOUT")
    )
    first = await discovery.search("test", 1, 12, ["openaire", "zenodo"])
    second = await discovery.search("test", 1, 12, ["openaire", "zenodo"])
    assert not first.complete and len(first.items) == 1
    assert first.sources[0].error == "SOURCE_TIMEOUT"
    assert second.sources[1].cached
    assert good.await_count == 1
    assert "total" not in first.model_dump()


async def test_concurrent_requests_share_upstream_and_cache_expires():
    discovery = Discovery(None)

    async def respond(*args):
        await asyncio.sleep(0)
        return SourcePage(source="zenodo", page=1, page_size=12, total=0, has_next=False, items=[])

    mock = AsyncMock(side_effect=respond)
    discovery.connectors["zenodo"].search = mock
    await asyncio.gather(*(discovery.fetch("zenodo", "test", 1, 12) for _ in range(3)))
    assert mock.await_count == 1
    key = ("zenodo", "test", 1, 12)
    _, timestamp, data = discovery.cache[key]
    discovery.cache[key] = (time.monotonic() - 301, timestamp, data)
    await discovery.fetch(*key)
    assert mock.await_count == 2


async def test_persistent_metadata_cache_survives_restart_and_marks_stale(collection_app):
    engine = collection_app.state.engine
    query = "cache-test-" + str(uuid4())
    key = ("zenodo", query, 1, 1)
    digest = Discovery.cache_digest(key)
    first = Discovery(None, engine=engine)
    first.connectors["zenodo"].search = AsyncMock(
        return_value=SourcePage(
            source="zenodo",
            page=1,
            page_size=1,
            total=1,
            has_next=False,
            items=[record("zenodo", "42", doi="10.1234/forty-two")],
        )
    )
    try:
        initial = await first.search(query, 1, 1, ["zenodo"])
        assert initial.complete and initial.sources[0].fetched_at
        restarted = Discovery(None, engine=engine)
        restarted.connectors["zenodo"].search = AsyncMock(
            side_effect=SourceError("zenodo", "SOURCE_TIMEOUT")
        )
        fresh = await restarted.search(query, 1, 1, ["zenodo"])
        assert fresh.complete and fresh.sources[0].cached and not fresh.sources[0].stale
        assert restarted.connectors["zenodo"].search.await_count == 0
        async with session_factory(engine)() as session:
            await session.execute(
                update(DiscoveryCache)
                .where(DiscoveryCache.key_hash == digest)
                .values(fetched_at=datetime.now(UTC) - timedelta(hours=1))
            )
            await session.commit()
        after_outage = Discovery(None, engine=engine)
        after_outage.connectors["zenodo"].search = AsyncMock(
            side_effect=SourceError("zenodo", "SOURCE_TIMEOUT")
        )
        stale = await after_outage.search(query, 1, 1, ["zenodo"])
        assert not stale.complete
        assert stale.sources[0].stale and stale.sources[0].error == "SOURCE_TIMEOUT"
        assert stale.items[0].sources[0].external_id == "42"
    finally:
        async with session_factory(engine)() as session:
            await session.execute(delete(DiscoveryCache).where(DiscoveryCache.key_hash == digest))
            await session.commit()


def test_search_api_validation_and_total_failure():
    app = create_app()
    with TestClient(app) as client:
        for connector in app.state.discovery.connectors.values():
            connector.search = AsyncMock(
                side_effect=SourceError("source", "SOURCE_RATE_LIMIT", 429)
            )
        assert client.get("/api/datasets?q=%20").status_code == 422
        assert client.get("/api/datasets?q=x&source=unknown").status_code == 422
        assert client.get("/api/datasets?q=x&page=10000").status_code == 422
        result = client.get(f"/api/datasets?q=unavailable-{uuid4()}")
        assert result.status_code == 503
        assert result.json()["code"] == "ALL_SOURCES_UNAVAILABLE"
        assert len(result.json()["sources"]) == 2


async def test_cancelled_waiter_does_not_leave_completed_task_inflight():
    discovery = Discovery(None)
    started = asyncio.Event()
    finish = asyncio.Event()

    async def respond(*args):
        started.set()
        await finish.wait()
        return SourcePage(source="zenodo", page=1, page_size=12, total=0, has_next=False, items=[])

    discovery.connectors["zenodo"].search = AsyncMock(side_effect=respond)
    waiter = asyncio.create_task(discovery.fetch("zenodo", "cancelled", 1, 12))
    await started.wait()
    upstream = next(iter(discovery.inflight.values()))
    waiter.cancel()
    with pytest.raises(asyncio.CancelledError):
        await waiter
    finish.set()
    await upstream
    assert not discovery.inflight
    assert len(discovery.cache) == 1
