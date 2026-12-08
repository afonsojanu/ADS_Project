import hashlib
import io
import json
import subprocess
import sys
import zipfile

import httpx
import pytest
from fastapi import HTTPException
from rdflib import RDF, Graph, URIRef

from ads.csv_cleaning import CleaningPlan, clean_csv
from ads.csv_profile import profile_csv
from ads.csv_split import SplitPlan, split_csv
from ads.exporting import DCAT, DCT, DQV, PROV, build_package, dcat_description, validate_values


def example():
    source = ("x,y\n" + "\n".join(f"{i},{i * 2}" for i in range(30))).encode()
    cleaning = CleaningPlan(columns=["x", "y"])
    cleaned, _, lineage = clean_csv(source, ",", cleaning, 100000)
    plan = SplitPlan(target="y", expected_cleaning_revision=1)
    assets, split_report, membership = split_csv(cleaned, lineage, plan, 100000)
    assets.update(original=source, cleaned=cleaned, split_lineage=json.dumps(membership).encode())
    annotation = {
        "title": "Observações",
        "task": "regression",
        "target": "y",
        "purpose": "Estudar medições",
        "author": "Grupo ADS",
        "limitations": "Amostra pequena",
        "biases": "Cobertura limitada",
        "fields": [
            {
                "name": name,
                "meaning": "Medição " + name,
                "datatype": "integer",
                "role": "target" if name == "y" else "feature",
                "unit": "",
            }
            for name in ("x", "y")
        ],
        "labels": {},
    }
    provenance = {
        "sha256": hashlib.sha256(source).hexdigest(),
        "profile": profile_csv(source, ","),
        "cleaned_profile": profile_csv(cleaned, ","),
        "cleaning_revision": 1,
        "split_revision": 1,
        "split_report": split_report,
        "license": None,
    }
    return {
        "identifier": "00000000-0000-0000-0000-000000000001",
        "parameters": {
            "separator": ",",
            "cleaning": cleaning.model_dump(),
            "split": plan.model_dump(),
        },
        "provenance": provenance,
        "annotation": annotation,
        "annotation_version": 1,
        "assets": assets,
        "limit": 100000,
    }


def test_validated_bundle_and_standalone_reproduction(tmp_path, monkeypatch):
    import requests

    def no_network(*args, **kwargs):
        raise AssertionError("A validação local não pode usar a rede")

    monkeypatch.setattr(requests.sessions.Session, "request", no_network)
    args = example()
    content, validation = build_package(**args)
    assert validation["static_valid"] and validation["dynamic_valid"]
    assert validation["csv_interpretation"]["lossless_value_roundtrip"] is False
    assert "record counts" in validation["validation_scope"]
    assert validation["records_read"] == {"train": 21, "validation": 4, "test": 5}
    assert build_package(**args)[0] == content
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        assert all(not n.startswith("/") and ".." not in n.split("/") for n in archive.namelist())
        assert archive.read("original.csv") == args["assets"]["original"]
        assert "license" not in json.loads(archive.read("croissant.json"))
        assert "desconhecida" in archive.read("LICENSE_SOURCE.txt").decode()
        quality = Graph().parse(data=archive.read("quality.ttl"), format="turtle")
        assert len(list(quality.subjects(RDF.type, DQV.QualityMeasurement))) == 6
        assert b"quality.ttl" in archive.read("README.txt")
        archive.extractall(tmp_path)
    result = subprocess.run(
        [sys.executable, str(tmp_path / "reproduce.py")], capture_output=True, text=True, timeout=15
    )
    assert result.returncode == 0, result.stderr
    for name in ("cleaned", "train", "validation", "test"):
        assert (tmp_path / "reproduced" / (name + ".csv")).read_bytes() == args["assets"][name]
    (tmp_path / "original.csv").write_bytes(b"alterado")
    assert (
        subprocess.run(
            [sys.executable, str(tmp_path / "reproduce.py")], capture_output=True, timeout=15
        ).returncode
        != 0
    )


def test_tsv_bundle_preserves_original_format_and_reproduces(tmp_path):
    args = example()
    source = args["assets"]["original"].replace(b",", b"\t")
    cleaning = CleaningPlan(**args["parameters"]["cleaning"])
    cleaned, _, lineage = clean_csv(source, "\t", cleaning, 100000)
    plan = SplitPlan(**args["parameters"]["split"])
    assets, split_report, membership = split_csv(cleaned, lineage, plan, 100000)
    assets.update(original=source, cleaned=cleaned, split_lineage=json.dumps(membership).encode())
    args["assets"] = assets
    args["parameters"]["separator"] = "\t"
    args["provenance"].update(
        filename="observations.tsv",
        sha256=hashlib.sha256(source).hexdigest(),
        profile=profile_csv(source, "\t"),
        cleaned_profile=profile_csv(cleaned, ","),
        split_report=split_report,
    )
    content, _ = build_package(**args)
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        assert archive.read("original.tsv") == source
        assert "original.csv" not in archive.namelist()
        assert b"original.tsv" in archive.read("dcat.ttl")
        assert b"original.tsv" in archive.read("quality.ttl")
        archive.extractall(tmp_path)
    result = subprocess.run(
        [sys.executable, str(tmp_path / "reproduce.py")], capture_output=True, text=True, timeout=15
    )
    assert result.returncode == 0, result.stderr


def test_invalid_declared_type_is_rejected_before_claiming_validation():
    args = example()
    args["annotation"]["fields"][0]["datatype"] = "boolean"
    with pytest.raises(HTTPException) as error:
        validate_values(args["assets"], args["annotation"]["fields"])
    assert error.value.status_code == 422


async def test_export_private_versioned_and_original_preserved(collection_app):
    args = example()
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        created = await client.post(
            "/api/preparations?name=export.csv&rights_confirmed=true",
            content=args["assets"]["original"],
            headers=headers,
        )
        path = f"/api/preparations/{created.json()['id']}"
        plan = args["parameters"]["cleaning"]
        preview = (await client.post(path + "/cleaning/preview", json=plan, headers=headers)).json()
        assert (
            await client.post(
                path + "/cleaning/confirm",
                json={
                    "plan": plan,
                    "expected_sha256": preview["report"]["result_sha256"],
                    "expected_revision": 0,
                },
                headers=headers,
            )
        ).status_code == 200
        assert (
            await client.post(path + "/split", json=args["parameters"]["split"], headers=headers)
        ).status_code == 200
        assert (
            await client.put(
                path + "/annotations",
                json={"expected_version": 0, "content": args["annotation"]},
                headers=headers,
            )
        ).status_code == 200
        context = {"task": "regression", "target": "y"}
        diagnosis = (await client.post(path + "/advice", headers=headers, json=context)).json()
        review = await client.put(
            path + "/reviews",
            headers=headers,
            json={
                "context": context,
                "expected_version": 0,
                "expected_cleaning_revision": 1,
                "expected_split_revision": 1,
                "decisions": [
                    {"id": r["id"], "choice": "defer", "note": "Rever"}
                    for r in diagnosis["recommendations"]
                ],
            },
        )
        assert review.status_code == 200
        request = {
            "expected_cleaning_revision": 1,
            "expected_split_revision": 1,
            "expected_annotation_version": 1,
        }
        result = await client.post(path + "/export", json=request, headers=headers)
        assert result.status_code == 200, result.text if result.status_code != 200 else ""
        assert result.headers["X-ADS-Croissant-Validated"] == "1"
        assert result.headers["Cache-Control"] == "private, no-store"
        with zipfile.ZipFile(io.BytesIO(result.content)) as archive:
            assert archive.read("original.csv") == args["assets"]["original"]
            report = json.loads(archive.read("report.json"))
            assert report["provenance"]["assistance_reviews"][0]["version"] == 1
            assert report["provenance"]["assistance_reviews"][0]["content"]["context"] == context
        reclean = await client.post(
            path + "/cleaning/confirm",
            json={
                "plan": plan,
                "expected_sha256": preview["report"]["result_sha256"],
                "expected_revision": 1,
            },
            headers=headers,
        )
        assert reclean.status_code == 200
        new_split = {**args["parameters"]["split"], "expected_cleaning_revision": 2}
        assert (
            await client.post(path + "/split", json=new_split, headers=headers)
        ).status_code == 200
        request["expected_cleaning_revision"] = 2
        assert (
            await client.post(path + "/export", json=request, headers=headers)
        ).status_code == 422
        request["expected_annotation_version"] = 2
        assert (
            await client.post(path + "/export", json=request, headers=headers)
        ).status_code == 409
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as other:
            assert (
                await other.post(path + "/export", json=request, headers=headers)
            ).status_code == 404


@pytest.mark.parametrize(
    "title,purpose", [("Observações", "Estudar medições"), ("Observations", "Study measurements")]
)
def test_dcat_preserves_annotation_without_inventing_language(title, purpose):
    args = example()
    args["annotation"].update(title=title, purpose=purpose)
    content = dcat_description(
        args["identifier"], args["annotation"], args["provenance"], args["assets"]
    )
    graph = Graph().parse(data=content, format="turtle", publicID="file:///bundle/")
    dataset = URIRef("urn:uuid:" + args["identifier"])
    for predicate, expected in [(DCT.title, title), (DCT.description, purpose)]:
        value = graph.value(dataset, predicate)
        assert str(value) == expected
        assert value.language is None
    assert len(list(graph.objects(dataset, DCAT.distribution))) == 3


def test_dcat_attributes_only_declared_source_and_known_license():
    args = example()
    args["provenance"].update(doi="10.5281/zenodo.123", license="cc-by-4.0")
    graph = Graph().parse(
        data=dcat_description(
            args["identifier"], args["annotation"], args["provenance"], args["assets"]
        ),
        format="turtle",
        publicID="file:///bundle/",
    )
    dataset = URIRef("urn:uuid:" + args["identifier"])
    assert str(graph.value(dataset, DCT.source)) == "https://doi.org/10.5281/zenodo.123"
    assert str(graph.value(dataset, DCT.license)) == "https://creativecommons.org/licenses/by/4.0/"
    assert str(graph.value(dataset, PROV.wasDerivedFrom)) == "file:///bundle/original.csv"
