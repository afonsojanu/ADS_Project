import httpx

from ads.connectors.base import (
    DEFAULT_FILTERS,
    SearchFilters,
    SourceDataset,
    SourceError,
    SourcePage,
    fetch_json,
)

BASE = "https://zenodo.org/api/records"


def map_dataset(record: dict) -> SourceDataset:
    metadata = record.get("metadata") or {}
    access = metadata.get("access_right")
    return SourceDataset(
        source="zenodo",
        external_id=str(record["id"]),
        title=metadata.get("title"),
        description=metadata.get("description"),
        doi=record.get("doi") or metadata.get("doi"),
        version=metadata.get("version"),
        authors=[a["name"] for a in metadata.get("creators") or [] if a.get("name")],
        subjects=metadata.get("keywords") or [],
        license=(metadata.get("license") or {}).get("id"),
        access=access,
        landing_urls=[f"https://zenodo.org/records/{record['id']}"],
        distributions=[
            {
                "name": f.get("key"),
                "size_bytes": f.get("size"),
                "checksum": f.get("checksum"),
                "download_url": (f.get("links") or {}).get("self") if access == "open" else None,
                "access": access,
            }
            for f in record.get("files") or []
        ],
        relations=metadata.get("related_identifiers") or [],
        raw=record,
    )


class ZenodoConnector:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def search(
        self, query: str, page: int, page_size: int, filters: SearchFilters = DEFAULT_FILTERS
    ) -> SourcePage:
        if page * page_size > 10000:
            raise SourceError("zenodo", "SOURCE_PAGINATION_LIMIT", 422)

        def literal(value):
            return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'

        clauses = [f"({query})"]
        for field, value in (
            ("keywords", filters.subject),
            ("license.identifier", filters.license),
            ("access_right", filters.access),
            ("filetype", filters.format),
        ):
            if value:
                clauses.append(f"{field}:{literal(value)}")
        query = " AND ".join(clauses) if len(clauses) > 1 else query
        data = await fetch_json(
            self.client,
            "zenodo",
            BASE,
            params={
                "q": query,
                "resource_type": "dataset",
                "page": page,
                "size": page_size,
                "sort": {"relevance": "bestmatch", "newest": "mostrecent", "oldest": "-mostrecent"}[
                    filters.sort
                ],
            },
        )
        try:
            hits = data["hits"]
            total_value = hits["total"]
            total = int(total_value["value"] if isinstance(total_value, dict) else total_value)
            items = [
                map_dataset(r)
                for r in hits["hits"]
                if ((r.get("metadata") or {}).get("resource_type") or {}).get("type") == "dataset"
            ]
            return SourcePage(
                source="zenodo",
                page=page,
                page_size=page_size,
                total=total,
                total_relation=total_value.get("relation", "eq")
                if isinstance(total_value, dict)
                else "eq",
                has_next=bool((data.get("links") or {}).get("next"))
                and (page + 1) * page_size <= 10000,
                items=items,
            )
        except (KeyError, TypeError, ValueError, AttributeError) as exc:
            raise SourceError("zenodo", "SOURCE_INVALID_RESPONSE") from exc

    async def detail(self, identifier: int) -> SourceDataset:
        data = await fetch_json(self.client, "zenodo", f"{BASE}/{identifier}")
        try:
            if ((data.get("metadata") or {}).get("resource_type") or {}).get("type") != "dataset":
                raise SourceError("zenodo", "SOURCE_NOT_FOUND", 404)
            return map_dataset(data)
        except (KeyError, TypeError, ValueError, AttributeError) as exc:
            raise SourceError("zenodo", "SOURCE_INVALID_RESPONSE") from exc
