"""Recibos temporários para guardar o índice que a API efetivamente devolveu."""

import base64
import hashlib
import hmac
import json
import time
from datetime import UTC, datetime

from fastapi import HTTPException


def issue_receipt(result, criteria: dict, key: bytes) -> str | None:
    index = []
    for item in result.items:
        index.append(
            {
                "id": item.id,
                "title": (item.title or next((s.title for s in item.sources if s.title), ""))[:500],
                "doi": item.doi,
                "version": item.version,
                "license": item.license,
                "access": item.access,
                "references": [
                    {
                        "source": s.source,
                        "external_id": s.external_id,
                        "url": next(iter(s.landing_urls), None),
                        "license": s.license,
                        "access": s.access,
                        "formats": sorted(
                            {
                                str(value).lower()[:32]
                                for distribution in s.distributions
                                if (
                                    value := distribution.get("format")
                                    or (
                                        str(distribution.get("name") or "").rsplit(".", 1)[-1]
                                        if "." in str(distribution.get("name") or "")
                                        else None
                                    )
                                )
                            }
                        )[:20],
                    }
                    for s in item.sources
                ],
            }
        )
    snapshot = {
        "schema_version": 1,
        "criteria": criteria,
        "queried_at": datetime.now(UTC).isoformat(),
        "sources": [s.model_dump() for s in result.sources],
        "complete": result.complete,
        "returned_count": result.returned_count,
        "scope": result.scope,
        "index": index,
        "files_downloaded": False,
        "expires": int(time.time()) + 3600,
    }
    encoded = json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")).encode()
    if len(encoded) > 65536:
        return None
    payload = base64.urlsafe_b64encode(encoded).decode()
    signature = hmac.new(key, payload.encode(), hashlib.sha256).hexdigest()
    return payload + "." + signature


def read_receipt(token: str, key: bytes) -> dict:
    try:
        payload, signature = token.rsplit(".", 1)
        expected = hmac.new(key, payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected):
            raise ValueError()
        snapshot = json.loads(base64.urlsafe_b64decode(payload))
        if snapshot["expires"] < time.time():
            raise ValueError()
        snapshot.pop("expires")
        return snapshot
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(
            409, "A pesquisa já não pode ser guardada. Repita-a para obter um índice atual."
        ) from exc
