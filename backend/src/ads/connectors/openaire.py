import json
from urllib.parse import quote

import httpx

from ads.connectors.base import (
    DEFAULT_FILTERS,
    SearchFilters,
    SourceDataset,
    SourceError,
    SourcePage,
    fetch_json,
)

BASE = "https://api.openaire.eu/graph/v3/research-products"


def map_dataset(record: dict) -> SourceDataset:
    instances = record.get("instances") or []
    return SourceDataset(
        source="openaire",
        external_id=record["id"],
        title=record.get("mainTitle"),
        description="\n\n".join(record.get("descriptions") or []) or None,
        doi=next(
            (p["value"] for p in record.get("pids") or [] if p.get("scheme", "").lower() == "doi"),
            None,
        ),
        version=record.get("version"),
        authors=[a["fullName"] for a in record.get("authors") or [] if a.get("fullName")],
        subjects=[
            s["subject"]["value"]
            for s in record.get("subjects") or []
            if (s.get("subject") or {}).get("value")
        ],
        license=next((i["license"] for i in instances if i.get("license")), None),
        access=(record.get("bestAccessRight") or {}).get("label"),
        landing_urls=list(dict.fromkeys(u for i in instances for u in i.get("urls") or [])),
        relations=record.get("links") or [],
        raw=record,
    )


class OpenAIREConnector:
    def __init__(self, client: httpx.AsyncClient, token: str | None = None):
        self.client = client
        self.headers = {"Authorization": f"Bearer {token}"} if token else {}

    async def search(
        self, query: str, page: int, page_size: int, filters: SearchFilters = DEFAULT_FILTERS
    ) -> SourcePage:
        if page * page_size > 10000:
            raise SourceError("openaire", "SOURCE_PAGINATION_LIMIT", 422)
        if filters.license or filters.format:
            raise SourceError("openaire", "SOURCE_UNSUPPORTED_FILTER", 422)
        params = {
            "type": "dataset",
            "search": query,
            "page": page,
            "pageSize": page_size,
            "sortBy": {
                "relevance": "relevance DESC",
                "newest": "publicationDate DESC",
                "oldest": "publicationDate ASC",
            }[filters.sort],
        }
        if filters.subject:
            params["subjects"] = json.dumps(filters.subject)
        if filters.access:
            params["accessRightLabel"] = json.dumps(
                {
                    "open": "Open Access",
                    "restricted": "Restricted",
                    "closed": "Closed Access",
                    "embargoed": "Embargo",
                }[filters.access]
            )
        data = await fetch_json(
            self.client,
            "openaire",
            BASE,
            headers=self.headers,
            params=params,
        )
        try:
            total = int(data["header"]["numFound"])
            items = [map_dataset(r) for r in data["results"] if r.get("type") == "dataset"]
            return SourcePage(
                source="openaire",
                page=page,
                page_size=page_size,
                total=total,
                has_next=page * page_size < min(total, 10000),
                items=items,
            )
        except (KeyError, TypeError, ValueError, AttributeError) as exc:
            raise SourceError("openaire", "SOURCE_INVALID_RESPONSE") from exc

    async def detail(self, identifier: str) -> SourceDataset:
        data = await fetch_json(
            self.client, "openaire", f"{BASE}/{quote(identifier, safe='')}", headers=self.headers
        )
        try:
            if data.get("type") != "dataset":
                raise SourceError("openaire", "SOURCE_NOT_FOUND", 404)
            return map_dataset(data)
        except (KeyError, TypeError, ValueError, AttributeError) as exc:
            raise SourceError("openaire", "SOURCE_INVALID_RESPONSE") from exc
