import statistics

import httpx
import pytest
from fastapi import HTTPException

from ads.csv_profile import parse_csv
from ads.csv_split import SplitPlan, split_csv


def plan(**kwargs):
    return SplitPlan(target="y", expected_cleaning_revision=1, **kwargs)


def test_reproducible_disjoint_fit_train_only():
    content = ("x,y\n" + "\n".join(f"{i * i},{i}" for i in range(30))).encode()
    settings = plan(numeric_columns=["x"], imputation="mean", standardize=True)
    result = split_csv(content, list(range(30)), settings, 100000)
    assets, report, membership = result
    assert split_csv(content, list(range(30)), settings, 100000) == result
    assert len({i for ids in membership.values() for i in ids}) == 30
    assert report["fitted"]["x"]["mean"] == statistics.mean(i * i for i in membership["train"])
    assert report["fitted"]["x"]["mean"] != statistics.mean(i * i for i in range(30))
    assert len(parse_csv(assets["train"])[1]) == 21


def test_stratification_and_small_classes():
    content = ("x,y\n" + "\n".join(f"{i},{'A' if i < 10 else 'B'}" for i in range(20))).encode()
    _, report, _ = split_csv(
        content, list(range(20)), plan(task="classification", mode="stratified"), 10000
    )
    assert all(set(v) == {"A", "B"} for v in report["classes"].values())
    with pytest.raises(HTTPException):
        split_csv(
            b"x,y\n1,A\n2,B\n3,B\n",
            [0, 1, 2],
            plan(task="classification", mode="stratified"),
            10000,
        )


@pytest.mark.parametrize("mode", ["group", "temporal"])
def test_units_never_cross_partitions(mode):
    content = (
        "unit,x,y\n" + "\n".join(f"2024-01-{i // 2 + 1:02d},{i},{i}" for i in range(20))
    ).encode()
    assets, _, _ = split_csv(
        content, list(range(20)), plan(mode=mode, partition_column="unit"), 10000
    )
    groups = [{r[0] for r in parse_csv(v)[1]} for v in assets.values()]
    assert not groups[0] & groups[1] and not groups[0] & groups[2] and not groups[1] & groups[2]
    if mode == "temporal":
        assert max(groups[0]) < min(groups[1]) <= max(groups[1]) < min(groups[2])


@pytest.mark.parametrize(
    "content", [b"x,y\n1,\n2,2\n3,3\n", b"x,y\n1,1\n1,1\n2,2\n", b"x,y\n1,inf\n2,2\n3,3\n"]
)
def test_invalid_target_and_duplicates(content):
    with pytest.raises(HTTPException):
        split_csv(content, [0, 1, 2], plan(), 10000)


def test_no_transform_preserves_large_integer_text():
    content = b"x,y\n9007199254740993,1\n2,2\n3,3\n"
    assets, _, _ = split_csv(
        content, [0, 1, 2], plan(numeric_columns=["x"], train=34, validation=33, test=33), 10000
    )
    assert any("9007199254740993" in v.decode() for v in assets.values())


async def test_saved_split_and_cleaning_invalidation(collection_app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        original = ("x,y\n" + "\n".join(f"{i},{i * 2}" for i in range(30))).encode()
        imported = await client.post(
            "/api/preparations?name=split.csv&rights_confirmed=true",
            content=original,
            headers=headers,
        )
        path = f"/api/preparations/{imported.json()['id']}"
        cleaning = {"columns": ["x", "y"]}
        preview = (
            await client.post(path + "/cleaning/preview", json=cleaning, headers=headers)
        ).json()
        confirm = {
            "plan": cleaning,
            "expected_sha256": preview["report"]["result_sha256"],
            "expected_revision": preview["revision"],
        }
        assert (
            await client.post(path + "/cleaning/confirm", json=confirm, headers=headers)
        ).status_code == 200
        payload = plan(numeric_columns=["x"], imputation="mean", standardize=True).model_dump()
        result = await client.post(path + "/split", json=payload, headers=headers)
        assert result.status_code == 200
        assert result.json()["provenance"]["split_report"]["counts"] == {
            "train": 21,
            "validation": 4,
            "test": 5,
        }
        assert (
            await client.post(path + "/split", json=payload, headers=headers)
        ).status_code == 409
        assert (await client.get(path + "/original")).content == original
        confirm["expected_revision"] = 1
        assert (
            await client.post(path + "/cleaning/confirm", json=confirm, headers=headers)
        ).status_code == 200
        assert "split_report" not in (await client.get(path)).json()["provenance"]
