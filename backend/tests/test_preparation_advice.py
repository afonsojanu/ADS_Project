import json
from datetime import UTC, datetime, timedelta
from uuid import UUID

import httpx
import pytest
from fastapi import HTTPException

from ads.csv_profile import profile_csv
from ads.models import Preparation
from ads.preparation_advice import TaskContext, diagnose


def test_diagnosis_is_explainable_descriptive_and_does_not_mutate_data():
    data = b"x,target,constant\n1,a,c\n1,a,c\n,b,c\n"
    profile = profile_csv(data)
    provenance = {"profile": profile, "sha256": "0" * 64}
    before = json.dumps(provenance)
    result = diagnose(provenance, TaskContext(task="classification", target="target"))
    by_id = {r["id"]: r for r in result["recommendations"]}
    assert {"duplicates", "missing", "constants", "scaling", "types"} <= by_id.keys()
    assert by_id["duplicates"]["cleaning_plan"]["drop_duplicates"] is True
    assert by_id["missing"]["cleaning_plan"] is None
    assert all(r["reason"] and r["risk"] and r["evidence"] for r in by_id.values())
    assert result["evaluation"]["before"] == result["evaluation"]["after"]
    assert "desempenho preditivo" in result["scope"]
    assert before == json.dumps(provenance)
    with pytest.raises(HTTPException):
        diagnose(provenance, TaskContext(task="regression", target="not-present"))


async def test_review_versions_isolation_and_stale_pipeline_rejection(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    headers = {"X-ADS-Request": "1"}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        imported = await client.post(
            "/api/preparations?name=advice.csv&rights_confirmed=true",
            headers=headers,
            content=b"x,y\n1,2\n1,2\n,3\n",
        )
        assert imported.status_code == 201
        identifier = imported.json()["id"]
        path = f"/api/preparations/{identifier}"
        context = {"task": "regression", "target": "y"}
        response = await client.post(path + "/advice", headers=headers, json=context)
        assert response.status_code == 200
        diagnosis = response.json()
        payload = {
            "context": context,
            "expected_version": 0,
            "expected_cleaning_revision": 0,
            "expected_split_revision": 0,
            "decisions": [
                {"id": r["id"], "choice": "defer", "note": "Rever no domínio"}
                for r in diagnosis["recommendations"]
            ],
        }
        saved = await client.put(path + "/reviews", headers=headers, json=payload)
        assert saved.status_code == 200
        assert saved.json()["version"] == 1
        assert len((await client.get(path + "/reviews")).json()) == 1
        assert (
            await client.put(path + "/reviews", headers=headers, json=payload)
        ).status_code == 409
        current = (await client.get(path)).json()
        assert current["provenance"].get("cleaning_revision", 0) == 0
        assert "cleaned_profile" not in current["provenance"]
        recipe = (await client.get(path + "/plan")).json()
        assert recipe["execution_status"] == "plan_only"
        assert recipe["files_included"] is False
        assert recipe["latest_review"]["version"] == 1
        assert "sample" not in json.dumps(recipe)
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as other:
            assert (await other.get(path + "/reviews")).status_code == 404
            assert (await other.get(path + "/plan")).status_code == 404
            assert (
                await other.post(path + "/advice", headers=headers, json=context)
            ).status_code == 404
        plan = {"columns": ["x", "y"], "drop_duplicates": True}
        preview = (await client.post(path + "/cleaning/preview", headers=headers, json=plan)).json()
        assert (
            await client.post(
                path + "/cleaning/confirm",
                headers=headers,
                json={
                    "plan": plan,
                    "expected_sha256": preview["report"]["result_sha256"],
                    "expected_revision": 0,
                },
            )
        ).status_code == 200
        payload["expected_version"] = 1
        assert (
            await client.put(path + "/reviews", headers=headers, json=payload)
        ).status_code == 409
        updated = (await client.post(path + "/advice", headers=headers, json=context)).json()
        assert updated["cleaning_revision"] == 1
        assert updated["evaluation"]["after"]["duplicate_rows"] == 0
        assert (await client.get(path + "/reviews")).json()[0]["content"]["cleaning_revision"] == 0

        session = collection_app.state.test_session
        value = await session.get(Preparation, UUID(identifier))
        value.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        await session.commit()
        assert (
            await client.post(path + "/advice", headers=headers, json=context)
        ).status_code == 410
        assert (await client.get(path + "/reviews")).status_code == 200
        assert (await client.get(path + "/plan")).status_code == 200
