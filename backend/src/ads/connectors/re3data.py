import asyncio
import time
from typing import Annotated
from xml.etree import ElementTree as ET

import httpx
from fastapi import APIRouter, Path, Query, Request
from pydantic import BaseModel, Field

from ads.connectors.base import SourceError

BASE = "https://www.re3data.org/api/v40"
LEGACY_INDEX = "https://www.re3data.org/api/v1/repositories"
NS = {"r": "http://www.re3data.org/schema/4-0"}


class Repository(BaseModel):
    id: str
    name: str
    doi: str | None = None
    url: str | None = None
    description: str | None = None
    subjects: list[str] = Field(default_factory=list)
    access: list[str] = Field(default_factory=list)
    catalogue_url: str


class RepositoryPage(BaseModel):
    items: list[Repository]
    page: int
    page_size: int
    total: int
    has_next: bool
    index_status: str = "current"
    scope: str = "Pesquisa por nome no índice completo de repositórios re3data."


async def fetch_xml(client: httpx.AsyncClient, path: str, *, url: str | None = None) -> ET.Element:
    try:
        response = await client.get(url or f"{BASE}/{path}")
        if response.status_code in (404, 429):
            raise SourceError(
                "re3data",
                "SOURCE_NOT_FOUND" if response.status_code == 404 else "SOURCE_RATE_LIMIT",
                response.status_code,
            )
        response.raise_for_status()
        content = response.content
        if len(content) > 5_000_000 or b"<!DOCTYPE" in content.upper():
            raise SourceError("re3data", "SOURCE_INVALID_RESPONSE")
        return ET.fromstring(content)
    except httpx.TimeoutException as exc:
        raise SourceError("re3data", "SOURCE_TIMEOUT", 504) from exc
    except httpx.HTTPError as exc:
        raise SourceError("re3data", "SOURCE_UNAVAILABLE") from exc
    except ET.ParseError as exc:
        raise SourceError("re3data", "SOURCE_INVALID_RESPONSE") from exc


class Re3dataConnector:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client
        self.index: list[Repository] | None = None
        self.expires = 0.0
        self.index_status = "current"
        self.lock = asyncio.Lock()

    async def search(self, query: str, page: int, page_size: int) -> RepositoryPage:
        async with self.lock:
            if self.index is None or time.monotonic() >= self.expires:
                try:
                    try:
                        root = await fetch_xml(self.client, "repositories")
                        if root.tag != "list":
                            raise SourceError("re3data", "SOURCE_INVALID_RESPONSE")
                        index_status = "current"
                    except SourceError as current_error:
                        if current_error.code in {"SOURCE_RATE_LIMIT", "SOURCE_NOT_FOUND"}:
                            raise
                        root = await fetch_xml(self.client, "repositories", url=LEGACY_INDEX)
                        if root.tag != "list":
                            raise SourceError(
                                "re3data", "SOURCE_INVALID_RESPONSE"
                            ) from current_error
                        index_status = "alternate"
                    records = [
                        Repository(
                            id=r.findtext("id"),
                            name=r.findtext("name"),
                            doi=r.findtext("doi"),
                            catalogue_url=f"https://www.re3data.org/repository/{r.findtext('id')}",
                        )
                        for r in root.findall("repository")
                        if r.findtext("id") and r.findtext("name")
                    ]
                    if not records:
                        raise SourceError("re3data", "SOURCE_INVALID_RESPONSE")
                    self.index = records
                    self.index_status = index_status
                    self.expires = time.monotonic() + 3600
                except SourceError:
                    if self.index is None:
                        raise
                    self.index_status = "stale"
                    self.expires = time.monotonic() + 60
        items = sorted(
            (r for r in self.index if query.casefold() in r.name.casefold()),
            key=lambda r: (r.name.casefold(), r.id),
        )
        start = (page - 1) * page_size
        return RepositoryPage(
            items=items[start : start + page_size],
            page=page,
            page_size=page_size,
            total=len(items),
            has_next=start + page_size < len(items),
            index_status=self.index_status,
        )

    async def detail(self, identifier: str) -> Repository:
        root = await fetch_xml(self.client, f"repository/{identifier}")
        record = root.find("r:repository", NS)
        if record is None or not record.findtext("r:repositoryName", namespaces=NS):
            raise SourceError("re3data", "SOURCE_INVALID_RESPONSE")
        actual_id = record.findtext("r:identifiers/r:re3data", namespaces=NS)
        if actual_id != identifier:
            raise SourceError("re3data", "SOURCE_INVALID_RESPONSE")
        return Repository(
            id=identifier,
            name=record.findtext("r:repositoryName", namespaces=NS),
            doi=record.findtext("r:identifiers/r:doi", namespaces=NS),
            url=record.findtext("r:repositoryUrl", namespaces=NS),
            description=record.findtext("r:description", namespaces=NS),
            subjects=[e.text for e in record.findall("r:subject/r:subjectName", NS) if e.text],
            access=[e.text for e in record.findall("r:dataAccess/r:dataAccessType", NS) if e.text],
            catalogue_url=f"https://www.re3data.org/repository/{identifier}",
        )


router = APIRouter(prefix="/api/repositories", tags=["Repositórios"])


@router.get("", response_model=RepositoryPage)
async def repositories(
    request: Request,
    q: Annotated[str, Query(max_length=200)] = "",
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return await request.app.state.repositories.search(q.strip(), page, page_size)


@router.get("/{identifier}", response_model=Repository)
async def repository(
    request: Request, identifier: Annotated[str, Path(pattern=r"^r3d[0-9]{1,20}$")]
):
    return await request.app.state.repositories.detail(identifier)
