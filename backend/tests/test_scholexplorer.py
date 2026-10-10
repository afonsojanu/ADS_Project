import asyncio

import httpx
import pytest

from ads.connectors.scholexplorer import ScholeXplorer, page_links


def link(source="10.1234/dataset", target="10.1234/article"):
    return {
        "RelationshipType": {"Name": "References", "SubType": "Cites"},
        "source": {
            "Identifier": [{"ID": source, "IDScheme": "doi"}],
            "Type": "dataset",
            "Title": "Dataset",
        },
        "target": {
            "Identifier": [{"ID": target, "IDScheme": "doi"}],
            "Type": "publication",
            "Title": "Article",
        },
        "LinkProvider": [{"name": "DataCite"}],
    }


async def test_directions_partial_results_and_shared_cache():
    calls = []

    async def respond(request):
        calls.append(request)
        await asyncio.sleep(0)
        incoming = "targetPid" in request.url.params
        return httpx.Response(
            200,
            json={
                "totalLinks": 8 if incoming else 1,
                "result": [link("10.1234/article", "10.1234/dataset") if incoming else link()],
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        service = ScholeXplorer(client)
        first, second = await asyncio.gather(
            service.search("10.1234/dataset"), service.search("10.1234/dataset")
        )
        assert len(calls) == 2
        assert not first.cached and second.cached
        assert not first.complete
        assert first.items[0].direction == "outgoing"
        assert first.items[1].direction == "incoming"
        assert first.items[1].source_identifier == "10.1234/article"
        assert first.items[1].target_identifier == "10.1234/dataset"
        assert first.items[1].identifier == "10.1234/article"
        assert first.items[1].relation == "References"
        assert first.items[1].providers == ["DataCite"]
        first.items.clear()
        assert len((await service.search("10.1234/dataset")).items) == 2


@pytest.mark.parametrize("status", [429, 503])
async def test_failure_in_one_direction_preserves_other_and_is_not_absence(status):
    def respond(request):
        if "targetPid" in request.url.params:
            return httpx.Response(status)
        return httpx.Response(200, json={"totalLinks": 1, "result": [link()]})

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        result = await ScholeXplorer(client).search("10.1234/dataset")
        assert len(result.items) == 1 and not result.complete
        assert result.directions[1].total is None
        assert result.directions[1].error
        assert result.warnings


async def test_empty_both_directions_is_complete_but_invalid_payload_is_not():
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda r: httpx.Response(200, json={"totalLinks": 0, "result": []})
        )
    ) as client:
        result = await ScholeXplorer(client).search("10.1234/empty")
        assert result.complete and not result.items and not result.warnings
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, json={}))
    ) as client:
        result = await ScholeXplorer(client).search("10.1234/invalid")
        assert not result.complete and all(d.error for d in result.directions)


def test_malformed_link_does_not_establish_absence():
    items, summary, incomplete = page_links({"totalLinks": 1, "result": [{}]}, "outgoing")
    assert not items and incomplete and summary.total == 1


async def test_upstream_quota_blocks_new_pids_without_further_network_calls():
    from fastapi import HTTPException

    calls = []

    def respond(request):
        calls.append(request)
        return httpx.Response(429, headers={"Retry-After": "120"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        service = ScholeXplorer(client)
        result = await service.search("10.1234/limited")
        assert not result.complete
        with pytest.raises(HTTPException) as failure:
            await service.search("10.1234/another")
        assert failure.value.status_code == 429
        assert int(failure.value.headers["Retry-After"]) > 0
        assert len(calls) == 2
        assert (await service.search("10.1234/limited")).cached


async def test_admission_is_bounded_and_cancelled_waiter_releases_its_slot():
    from fastapi import HTTPException

    async with httpx.AsyncClient() as client:
        service = ScholeXplorer(client)
        service.pending = 8
        with pytest.raises(HTTPException) as failure:
            await service.search("10.1234/too-many")
        assert failure.value.status_code == 429 and service.pending == 8
        service.pending = 0
        await service.lock.acquire()
        waiting = asyncio.create_task(service.search("10.1234/waiting"))
        await asyncio.sleep(0)
        assert service.pending == 1
        waiting.cancel()
        with pytest.raises(asyncio.CancelledError):
            await waiting
        assert service.pending == 0 and service.lock.locked()
        service.lock.release()


def test_unrelated_results_are_partial_and_all_queried_identifiers_are_considered():
    items, _, partial = page_links(
        {"totalLinks": 1, "result": [link()]}, "outgoing", "10.1234/different"
    )
    assert not items and partial
    record = link()
    record["source"]["Identifier"].append({"ID": "openaire-id", "IDScheme": "openaire"})
    items, _, partial = page_links({"totalLinks": 1, "result": [record]}, "outgoing", "openaire-id")
    assert len(items) == 1 and not partial
