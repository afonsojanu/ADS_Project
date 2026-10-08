from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from typing import Any

import httpx
from pydantic import BaseModel, Field


@dataclass(frozen=True)
class SearchFilters:
    subject: str = ""
    license: str = ""
    access: str = ""
    format: str = ""
    sort: str = "relevance"


DEFAULT_FILTERS = SearchFilters()


class SourceDataset(BaseModel):
    source: str
    external_id: str
    title: str | None = None
    description: str | None = None
    doi: str | None = None
    version: str | None = None
    authors: list[str] = Field(default_factory=list)
    subjects: list[str] = Field(default_factory=list)
    license: str | None = None
    access: str | None = None
    landing_urls: list[str] = Field(default_factory=list)
    distributions: list[dict[str, Any]] = Field(default_factory=list)
    relations: list[dict[str, Any]] = Field(default_factory=list)
    relations_supported: bool = False
    relations_warning: str | None = None
    raw: dict[str, Any]


class SourcePage(BaseModel):
    source: str
    page: int
    page_size: int
    total: int
    total_relation: str = "eq"
    has_next: bool
    items: list[SourceDataset]


class SourceError(Exception):
    def __init__(self, source: str, code: str, status: int = 502):
        self.source = source
        self.code = code
        self.status = status
        self.retry_after_seconds = 60
        super().__init__(code)


async def fetch_json(client: httpx.AsyncClient, source: str, url: str, **kwargs) -> dict:
    try:
        response = await client.get(url, **kwargs)
        if response.status_code == 429:
            error = SourceError(source, "SOURCE_RATE_LIMIT", 429)
            retry = response.headers.get("Retry-After", "60")
            try:
                seconds = int(retry)
            except ValueError:
                try:
                    seconds = int(
                        (parsedate_to_datetime(retry) - datetime.now(UTC)).total_seconds()
                    )
                except (TypeError, ValueError, OverflowError):
                    seconds = 60
            error.retry_after_seconds = max(1, min(seconds, 3600))
            raise error
        if response.status_code == 404:
            raise SourceError(source, "SOURCE_NOT_FOUND", 404)
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict):
            raise ValueError("Expected object")
        return payload
    except httpx.TimeoutException as exc:
        raise SourceError(source, "SOURCE_TIMEOUT", 504) from exc
    except (httpx.HTTPError, ValueError) as exc:
        raise SourceError(source, "SOURCE_UNAVAILABLE") from exc
