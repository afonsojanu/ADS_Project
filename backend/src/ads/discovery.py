import asyncio
import hashlib
import json
import logging
import math
import re
import secrets
import time
from collections import OrderedDict
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from urllib.parse import unquote
from uuid import NAMESPACE_URL, uuid5

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select, text
from sqlalchemy.dialects.postgresql import insert

from ads.connectors.base import (
    DEFAULT_FILTERS,
    SearchFilters,
    SourceDataset,
    SourceError,
    SourcePage,
)
from ads.connectors.openaire import OpenAIREConnector
from ads.connectors.zenodo import ZenodoConnector
from ads.database import session_factory
from ads.models import DiscoveryCache
from ads.search_receipts import issue_receipt

logger = logging.getLogger(__name__)
FRESH_SECONDS = 300
STALE_SECONDS = 24 * 3600
MAX_CACHE_BYTES = 256 * 1024
MAX_CACHE_ROWS = 512


def normalize_doi(value: str | None) -> str | None:
    if not value:
        return None
    value = unquote(value).strip().lower()
    value = re.sub(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", "", value)
    return value if re.fullmatch(r"10\.\d{4,9}/\S+", value) else None


class Dataset(BaseModel):
    id: str
    title: str | None
    description: str | None
    doi: str | None
    version: str | None
    authors: list[str]
    subjects: list[str]
    license: str | None
    access: str | None
    sources: list[SourceDataset]
    conflicts: list[str] = Field(default_factory=list)
    possible_matches: list[str] = Field(default_factory=list)


def aggregate(records: list[SourceDataset]) -> list[Dataset]:
    grouped: dict[tuple, list[SourceDataset]] = {}
    for record in records:
        doi = normalize_doi(record.doi)
        key = ("doi", doi, record.version) if doi else ("source", record.source, record.external_id)
        grouped.setdefault(key, []).append(record)
    results = []
    for key, sources in grouped.items():
        first = sources[0]
        values = {}
        conflicts = []
        for field in ("title", "description", "license", "access"):
            known = list(dict.fromkeys(getattr(s, field) for s in sources if getattr(s, field)))
            values[field] = known[0] if len(known) == 1 else None
            if len(known) > 1:
                conflicts.append(field)
        results.append(
            Dataset(
                id=str(uuid5(NAMESPACE_URL, repr(key))),
                doi=normalize_doi(first.doi),
                version=first.version,
                authors=list(dict.fromkeys(a for s in sources for a in s.authors)),
                subjects=list(dict.fromkeys(a for s in sources for a in s.subjects)),
                sources=sources,
                conflicts=conflicts,
                **values,
            )
        )
    for item in results:
        title = next((s.title.strip().casefold() for s in item.sources if s.title), None)
        if title:
            item.possible_matches = [
                other.id
                for other in results
                if other.id != item.id
                and any(s.title and s.title.strip().casefold() == title for s in other.sources)
            ]
    return results


class SourceStatus(BaseModel):
    source: str
    page: int
    total: int | None = None
    total_relation: str | None = None
    has_next: bool = False
    cached: bool = False
    stale: bool = False
    fetched_at: float | None = None
    error: str | None = None
    retry_after_seconds: int | None = None


class SearchResult(BaseModel):
    history_token: str | None = None
    items: list[Dataset]
    sources: list[SourceStatus]
    complete: bool
    page: int
    page_size_per_source: int
    returned_count: int
    scope: str = "Resultados desta página por fonte; sem total global deduplicado."


class Discovery:
    def __init__(self, upstream, token: str | None = None, engine=None):
        self.engine = engine
        self.history_key = secrets.token_bytes(32)
        self.connectors = {
            "openaire": OpenAIREConnector(upstream, token),
            "zenodo": ZenodoConnector(upstream),
        }
        self.cache: OrderedDict[tuple, tuple[float, float, SourcePage]] = OrderedDict()
        self.inflight: dict[tuple, asyncio.Task] = {}
        self.backoff: dict[str, float] = {}

    @staticmethod
    def cache_digest(key: tuple) -> str:
        source, query, page, size = key[:4]
        filters = key[4] if len(key) > 4 else SearchFilters()
        encoded = json.dumps(
            [source, query, page, size, asdict(filters)], sort_keys=True, separators=(",", ":")
        ).encode()
        return hashlib.sha256(encoded).hexdigest()

    async def read_persistent(self, key: tuple) -> tuple[SourcePage, float] | None:
        if self.engine is None:
            return None
        try:
            async with session_factory(self.engine)() as session:
                value = await session.get(DiscoveryCache, self.cache_digest(key))
                if value is None:
                    return None
                fetched_at = value.fetched_at.timestamp()
                if time.time() - fetched_at >= STALE_SECONDS:
                    return None
                return SourcePage.model_validate(value.payload), fetched_at
        except Exception:
            logger.warning("Cache persistente indisponível para %s", key[0])
            return None

    async def persist(self, key: tuple, result: SourcePage, fetched_at: float) -> None:
        if self.engine is None:
            return
        payload = result.model_dump(mode="json")
        if len(json.dumps(payload, ensure_ascii=False).encode()) > MAX_CACHE_BYTES:
            return
        try:
            async with session_factory(self.engine)() as session:
                await session.execute(text("SELECT pg_advisory_xact_lock(220023)"))
                await session.execute(
                    delete(DiscoveryCache).where(
                        DiscoveryCache.fetched_at
                        < datetime.now(UTC) - timedelta(seconds=STALE_SECONDS)
                    )
                )
                count = await session.scalar(select(func.count()).select_from(DiscoveryCache))
                digest = self.cache_digest(key)
                if count < MAX_CACHE_ROWS or await session.get(DiscoveryCache, digest) is not None:
                    statement = insert(DiscoveryCache).values(
                        key_hash=digest,
                        source=key[0],
                        payload=payload,
                        fetched_at=datetime.fromtimestamp(fetched_at, UTC),
                    )
                    await session.execute(
                        statement.on_conflict_do_update(
                            index_elements=[DiscoveryCache.key_hash],
                            set_={
                                "payload": payload,
                                "fetched_at": datetime.fromtimestamp(fetched_at, UTC),
                            },
                        )
                    )
                await session.commit()
        except Exception:
            logger.warning("Não foi possível guardar a consulta de %s em cache", key[0])

    async def fetch(
        self,
        source: str,
        query: str,
        page: int,
        size: int,
        filters: SearchFilters = DEFAULT_FILTERS,
    ):
        key = (source, query, page, size)
        if filters != SearchFilters():
            key += (filters,)
        cached = self.cache.get(key)
        if cached and time.monotonic() - cached[0] < FRESH_SECONDS:
            self.cache.move_to_end(key)
            return cached[2], True, cached[1], None
        persistent = await self.read_persistent(key)
        if persistent and time.time() - persistent[1] < FRESH_SECONDS:
            return persistent[0], True, persistent[1], None
        stale = persistent or (
            (cached[2], cached[1]) if cached and time.time() - cached[1] < STALE_SECONDS else None
        )
        if time.monotonic() < self.backoff.get(source, 0):
            error = SourceError(source, "SOURCE_RATE_LIMIT", 429)
            error.retry_after_seconds = math.ceil(self.backoff[source] - time.monotonic())
            if stale:
                return stale[0], True, stale[1], error.code
            raise error
        if key not in self.inflight:
            if len(self.inflight) >= 128:
                raise SourceError(source, "SOURCE_BUSY", 503)
            task = asyncio.create_task(self.load(key, stale))
            task.add_done_callback(lambda done: None if done.cancelled() else done.exception())
            self.inflight[key] = task
        return await asyncio.shield(self.inflight[key])

    async def load(self, key, stale=None):
        source, query, page, size = key[:4]
        filters = key[4] if len(key) > 4 else SearchFilters()
        try:
            async with asyncio.timeout(15):
                result = await self.connectors[source].search(query, page, size, filters)
            fetched_at = time.time()
            self.cache[key] = (time.monotonic(), fetched_at, result)
            self.cache.move_to_end(key)
            while len(self.cache) > 128:
                self.cache.popitem(last=False)
            await self.persist(key, result, fetched_at)
            return result, False, fetched_at, None
        except TimeoutError as exc:
            if stale:
                return stale[0], True, stale[1], "SOURCE_TIMEOUT"
            raise SourceError(source, "SOURCE_TIMEOUT", 504) from exc
        except SourceError as exc:
            if exc.code == "SOURCE_RATE_LIMIT":
                self.backoff[source] = time.monotonic() + exc.retry_after_seconds
            if stale:
                return stale[0], True, stale[1], exc.code
            raise
        finally:
            self.inflight.pop(key, None)

    async def search(
        self,
        query: str,
        page: int,
        size: int,
        sources: list[str],
        filters: SearchFilters = DEFAULT_FILTERS,
    ) -> SearchResult:
        responses = await asyncio.gather(
            *(self.fetch(s, query, page, size, filters) for s in sources), return_exceptions=True
        )
        statuses = []
        records = []
        for source, response in zip(sources, responses, strict=True):
            if isinstance(response, Exception):
                code = response.code if isinstance(response, SourceError) else "SOURCE_UNAVAILABLE"
                statuses.append(
                    SourceStatus(
                        source=source,
                        page=page,
                        error=code,
                        retry_after_seconds=response.retry_after_seconds
                        if isinstance(response, SourceError) and code == "SOURCE_RATE_LIMIT"
                        else None,
                    )
                )
            else:
                result, cached, fetched_at, stale_error = response
                records.extend(result.items)
                statuses.append(
                    SourceStatus(
                        source=source,
                        page=page,
                        total=result.total,
                        total_relation=result.total_relation,
                        has_next=result.has_next,
                        cached=cached,
                        stale=stale_error is not None,
                        fetched_at=fetched_at,
                        error=stale_error,
                    )
                )
        items = aggregate(records)
        return SearchResult(
            items=items,
            sources=statuses,
            complete=all(s.error is None for s in statuses),
            page=page,
            page_size_per_source=size,
            returned_count=len(items),
        )

    async def close(self):
        tasks = list(self.inflight.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


router = APIRouter(prefix="/api/datasets", tags=["Descoberta"])


@router.get("", response_model=SearchResult)
async def search(
    request: Request,
    q: Annotated[str, Query(min_length=1, max_length=200)],
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 12,
    source: Literal["all", "openaire", "zenodo"] = "all",
    subject: Annotated[str, Query(max_length=200)] = "",
    license: Annotated[str, Query(max_length=100, pattern=r"^[a-zA-Z0-9._-]*$")] = "",
    access: Literal["", "open", "closed", "restricted", "embargoed"] = "",
    format: Literal["", "csv", "tsv", "json", "parquet", "xlsx"] = "",
    sort: Literal["relevance", "newest", "oldest"] = "relevance",
):
    if not q.strip():
        from fastapi import HTTPException

        raise HTTPException(422, "Introduza um termo de pesquisa.")
    if page * page_size > 10000:
        from fastapi import HTTPException

        raise HTTPException(422, "Limite de paginação por fonte atingido.")
    sources = ["openaire", "zenodo"] if source == "all" else [source]
    if source != "zenodo" and (license or format):
        from fastapi import HTTPException

        raise HTTPException(422, "Para filtrar licença específica ou formato, selecione Zenodo.")
    filters = SearchFilters(
        subject=subject.strip(),
        license=license.strip().lower(),
        access=access,
        format=format,
        sort=sort,
    )
    result = await request.app.state.discovery.search(q.strip(), page, page_size, sources, filters)
    if all(s.error for s in result.sources) and not result.items:
        return JSONResponse(
            status_code=503,
            content={
                "code": "ALL_SOURCES_UNAVAILABLE",
                "message": "As fontes não estão disponíveis. Tente novamente mais tarde.",
                "request_id": request.state.request_id,
                "sources": [s.model_dump() for s in result.sources],
            },
        )
    result.history_token = issue_receipt(
        result,
        {
            "q": q.strip(),
            "source": source,
            "page": page,
            "page_size": page_size,
            "subject": filters.subject,
            "license": filters.license,
            "access": access,
            "format": format,
            "sort": sort,
        },
        request.app.state.discovery.history_key,
    )
    return result
