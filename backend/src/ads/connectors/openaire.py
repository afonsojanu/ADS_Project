import httpx

from ads.connectors.base import (
    DEFAULT_FILTERS,
    SearchFilters,
    SourceDataset,
    SourceError,
    SourcePage,
    fetch_json,
)

BASE = "https://api.openaire.eu/graph/v4/research-products"

ACCESS_FILTERS = {
    "open": "Open Access",
    "restricted": "Restricted",
    "closed": "Closed Access",
    "embargoed": "Embargo",
}


def normalize_access(record: dict) -> str | None:
    right = record.get("bestAccessRight") or {}
    label = str(right.get("label") or "").strip().casefold()
    return {
        "open": "open",
        "open access": "open",
        "open source": "open",
        "restricted": "restricted",
        "closed": "closed",
        "closed access": "closed",
        "embargo": "embargoed",
        "embargoed": "embargoed",
    }.get(label)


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
        access=normalize_access(record),
        landing_urls=list(dict.fromkeys(u for i in instances for u in i.get("urls") or [])),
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
        if filters.subject and any(character in filters.subject for character in ",:|!"):
            raise SourceError("openaire", "SOURCE_UNSUPPORTED_FILTER", 422)
        clauses = ["type:dataset"]
        if filters.subject:
            clauses.append(f"subjects:{filters.subject}")
        if filters.access:
            clauses.append(f"best_oa.rights:{ACCESS_FILTERS[filters.access]}")
        params = {
            "filter": ",".join(clauses),
            "search": query,
            "page": page,
            "page_size": page_size,
            "sort": {
                "relevance": "relevance:desc",
                "newest": "publication_date:desc",
                "oldest": "publication_date:asc",
            }[filters.sort],
        }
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
            self.client,
            "openaire",
            BASE,
            headers=self.headers,
            params={"filter": f"id:{identifier}", "page_size": 2},
        )
        try:
            records = data["results"]
            matching = [
                r for r in records if r.get("id") == identifier and r.get("type") == "dataset"
            ]
            if not matching:
                raise SourceError("openaire", "SOURCE_NOT_FOUND", 404)
            return map_dataset(matching[0])
        except (KeyError, TypeError, ValueError, AttributeError) as exc:
            raise SourceError("openaire", "SOURCE_INVALID_RESPONSE") from exc
