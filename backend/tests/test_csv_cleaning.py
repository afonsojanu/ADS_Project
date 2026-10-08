import hashlib

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import select

from ads.csv_cleaning import CleaningPlan, clean_csv
from ads.csv_profile import parse_csv
from ads.models import PreparationAsset

ORIGINAL = b"id,value,group\r\n1,2,A\r\n2,,B\r\n1,2,A\r\n3,4,A\r\n"


def test_cleaning_is_deterministic_with_explicit_order_and_preserves_original():
    before = bytes(ORIGINAL)
    plan = CleaningPlan(columns=["value", "group"], drop_duplicates=True, missing_policy="drop")
    first, report, lineage = clean_csv(ORIGINAL, ",", plan, 10000)
    second, _, _ = clean_csv(ORIGINAL, ",", plan, 10000)
    assert first == second
    assert ORIGINAL == before
    assert report["original_rows"] == 4
    assert report["result_rows"] == 2
    assert report["removed_duplicates"] == 1
    assert report["removed_missing_rows"] == 1
    assert report["removed_columns"] == ["id"]
    assert lineage == [0, 3]
    assert parse_csv(first)[1] == [["2", "A"], ["4", "A"]]
    assert report["result_sha256"] == hashlib.sha256(first).hexdigest()


def test_constant_is_literal_and_output_size_is_bounded():
    plan = CleaningPlan(columns=["value"], missing_policy="constant", constant="NA")
    result, report, _ = clean_csv(ORIGINAL, ",", plan, 10000)
    assert parse_csv(result)[1][1] == ["NA"]
    assert report["filled_cells"] == 1
    with pytest.raises(HTTPException) as error:
        clean_csv(ORIGINAL, ",", plan, 5)
    assert error.value.status_code == 413


def test_invalid_columns_and_empty_result_are_explicit():
    with pytest.raises(HTTPException):
        clean_csv(ORIGINAL, ",", CleaningPlan(columns=["invented"]), 10000)
    _, report, _ = clean_csv(
        b"x,y\n,\n", ",", CleaningPlan(columns=["x"], missing_policy="drop"), 10000
    )
    assert report["result_rows"] == 0
    assert report["profile"]["sample"] == []


async def test_preview_confirmation_and_saved_parameters(collection_app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        created = await client.post(
            "/api/preparations?name=data.csv&rights_confirmed=true",
            content=ORIGINAL,
            headers=headers,
        )
        assert created.status_code == 201
        identifier = created.json()["id"]
        path = f"/api/preparations/{identifier}"
        plan = {
            "columns": ["value", "group"],
            "drop_duplicates": True,
            "missing_policy": "drop",
            "constant": "",
        }
        preview = await client.post(path + "/cleaning/preview", json=plan, headers=headers)
        assert preview.status_code == 200
        assert preview.json()["report"]["result_rows"] == 2
        assert "cleaning" not in (await client.get(path)).json()["parameters"]
        wrong = await client.post(
            path + "/cleaning/confirm",
            json={"plan": plan, "expected_sha256": "0" * 64, "expected_revision": 0},
            headers=headers,
        )
        assert wrong.status_code == 409
        confirmed = await client.post(
            path + "/cleaning/confirm",
            json={
                "plan": plan,
                "expected_sha256": preview.json()["report"]["result_sha256"],
                "expected_revision": preview.json()["revision"],
            },
            headers=headers,
        )
        assert confirmed.status_code == 200
        stale = await client.post(
            path + "/cleaning/confirm",
            json={
                "plan": plan,
                "expected_sha256": preview.json()["report"]["result_sha256"],
                "expected_revision": preview.json()["revision"],
            },
            headers=headers,
        )
        assert stale.status_code == 409
        assert confirmed.json()["parameters"]["cleaning"] == plan
        assert confirmed.json()["provenance"]["cleaned_profile"]["row_count"] == 2
        assert (await client.get(path + "/original")).content == ORIGINAL
        asset = await collection_app.state.test_session.scalar(
            select(PreparationAsset).where(
                PreparationAsset.preparation_id == identifier, PreparationAsset.kind == "cleaned"
            )
        )
        assert parse_csv(asset.content)[1] == [["2", "A"], ["4", "A"]]
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as other:
            assert (
                await other.post(path + "/cleaning/preview", json=plan, headers=headers)
            ).status_code == 404
