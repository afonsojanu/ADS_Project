import asyncio
import time
from collections import OrderedDict
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ads.connectors.base import SourceError, fetch_json

BASE = "https://api.scholexplorer.openaire.eu/v3/Links"


class ScientificLink(BaseModel):
    identifier: str
    scheme: str | None = None
    resource_type: str | None = None
    title: str | None = None
    relation: str
    subtype: str | None = None
    direction: Literal["outgoing", "incoming"]
    source_identifier: str
    target_identifier: str
    providers: list[str] = Field(default_factory=list)
    license_url: str | None = None


class DirectionSummary(BaseModel):
    direction: Literal["outgoing", "incoming"]
    total: int | None = None
    returned: int = 0
    error: str | None = None


class LinkResult(BaseModel):
    pid: str
    items: list[ScientificLink]
    directions: list[DirectionSummary]
    complete: bool
    cached: bool = False
    warnings: list[str] = Field(default_factory=list)
    attribution: str = "OpenAIRE ScholeXplorer · CC-BY"


def identity(entity):
    identifiers = entity["Identifier"]
    usable = [
        i
        for i in identifiers
        if isinstance(i, dict) and isinstance(i.get("ID"), str) and i["ID"].strip()
    ]
    if not usable:
        raise ValueError("Missing identifier")
    return next((i for i in usable if str(i.get("IDScheme", "")).lower() == "doi"), usable[0])


def normal_pid(pid):
    value = pid.strip().lower()
    for prefix in ("https://doi.org/", "http://doi.org/", "doi:"):
        if value.startswith(prefix):
            return value[len(prefix) :].strip()
    return value


def page_links(payload, direction, pid=None):
    total = payload["totalLinks"]
    records = payload["result"]
    if (
        isinstance(total, bool)
        or not isinstance(total, int)
        or total < 0
        or not isinstance(records, list)
    ):
        raise ValueError("Invalid page")
    items, invalid = [], False
    for record in records[:100]:
        try:
            source = record.get("source", record.get("Source"))
            target = record.get("target", record.get("Target"))
            source_id, target_id = identity(source), identity(target)
            queried = source if direction == "outgoing" else target
            if pid is not None and not any(
                isinstance(i, dict)
                and isinstance(i.get("ID"), str)
                and normal_pid(i["ID"]) == normal_pid(pid)
                for i in queried["Identifier"]
            ):
                raise ValueError("Unrelated record")
            other = target if direction == "outgoing" else source
            other_id = target_id if direction == "outgoing" else source_id
            relation = record["RelationshipType"]["Name"]
            if not isinstance(relation, str) or not relation.strip():
                raise ValueError("Missing relation")
            items.append(
                ScientificLink(
                    identifier=other_id["ID"],
                    scheme=other_id.get("IDScheme"),
                    resource_type=other.get("Type"),
                    title=other.get("Title"),
                    relation=relation,
                    subtype=record["RelationshipType"].get("SubType"),
                    direction=direction,
                    source_identifier=source_id["ID"],
                    target_identifier=target_id["ID"],
                    providers=[
                        p.get("name", p.get("Name"))
                        for p in record.get("LinkProvider", [])
                        if isinstance(p, dict) and isinstance(p.get("name", p.get("Name")), str)
                    ],
                    license_url=record.get("LicenseURL"),
                )
            )
        except (KeyError, TypeError, ValueError, AttributeError):
            invalid = True
    incomplete = invalid or len(records) > 100 or len(items) < total
    return (
        items,
        DirectionSummary(direction=direction, total=total, returned=len(items)),
        incomplete,
    )


class ScholeXplorer:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client
        self.cache: OrderedDict[str, tuple[float, LinkResult]] = OrderedDict()
        self.lock = asyncio.Lock()
        self.pending = 0
        self.retry_at = 0.0

    async def search(self, pid: str) -> LinkResult:
        if self.pending >= 8:
            raise HTTPException(
                429,
                "Demasiadas consultas de relações. Tente mais tarde.",
                headers={"Retry-After": "3"},
            )
        self.pending += 1
        acquired = False
        try:
            try:
                await asyncio.wait_for(self.lock.acquire(), timeout=3)
                acquired = True
            except TimeoutError as exc:
                raise HTTPException(
                    503,
                    "A consulta de relações está ocupada. Tente novamente.",
                    headers={"Retry-After": "3"},
                ) from exc
            return await self._search(pid)
        finally:
            if acquired:
                self.lock.release()
            self.pending -= 1

    async def _search(self, pid: str) -> LinkResult:
        saved = self.cache.get(pid)
        if saved and saved[0] > time.monotonic():
            self.cache.move_to_end(pid)
            return saved[1].model_copy(update={"cached": True}, deep=True)
        if self.retry_at > time.monotonic():
            raise HTTPException(
                429,
                "O serviço de relações atingiu a quota. Tente mais tarde.",
                headers={"Retry-After": str(max(1, int(self.retry_at - time.monotonic())))},
            )
        responses = await asyncio.gather(
            fetch_json(self.client, "scholexplorer", BASE, params={"sourcePid": pid}),
            fetch_json(self.client, "scholexplorer", BASE, params={"targetPid": pid}),
            return_exceptions=True,
        )
        items, directions, warnings = [], [], []
        complete = True
        for direction, response in zip(("outgoing", "incoming"), responses, strict=True):
            try:
                if isinstance(response, BaseException):
                    raise response
                links, summary, incomplete = page_links(response, direction, pid)
                items.extend(links)
                directions.append(summary)
                complete = complete and not incomplete
                if incomplete:
                    warnings.append(
                        "Apenas a primeira página de relações foi consultada; "
                        "podem existir outras ligações ou registos inválidos."
                    )
            except (SourceError, KeyError, TypeError, ValueError, AttributeError) as exc:
                complete = False
                if isinstance(exc, SourceError) and exc.code == "SOURCE_RATE_LIMIT":
                    self.retry_at = max(self.retry_at, time.monotonic() + exc.retry_after_seconds)
                code = exc.code if isinstance(exc, SourceError) else "SOURCE_INVALID_RESPONSE"
                directions.append(DirectionSummary(direction=direction, error=code))
                warnings.append(
                    "Uma direção não pôde ser consultada; "
                    "não é possível concluir que não existem relações."
                )
        result = LinkResult(
            pid=pid,
            items=items,
            directions=directions,
            complete=complete,
            warnings=list(dict.fromkeys(warnings)),
        )
        self.cache[pid] = (
            time.monotonic() + (1200 if all(d.error is None for d in directions) else 60),
            result,
        )
        self.cache.move_to_end(pid)
        while len(self.cache) > 256:
            self.cache.popitem(last=False)
        return result.model_copy(deep=True)


router = APIRouter(prefix="/api/relations", tags=["Relações científicas"])


@router.get("/openaire", response_model=LinkResult)
async def relations(request: Request, pid: Annotated[str, Query(min_length=1, max_length=512)]):
    if not pid.strip():
        raise HTTPException(422, "Indique um identificador para consultar relações.")
    return await request.app.state.scientific_links.search(pid.strip())
