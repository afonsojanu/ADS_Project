import httpx
import pytest
from pydantic import ValidationError

from ads.annotations import AnnotationContent


def content():
    return {
        "title": "Observações",
        "task": "regression",
        "target": "y",
        "purpose": "Estudar medições",
        "author": "Grupo ADS",
        "limitations": "Amostra pequena",
        "biases": "Representatividade limitada",
        "fields": [
            {
                "name": "x",
                "meaning": "Variável de entrada",
                "datatype": "number",
                "role": "feature",
            },
            {"name": "y", "meaning": "Medição observada", "datatype": "number", "role": "target"},
        ],
        "labels": {},
    }


def test_annotation_requires_coherent_target_and_meanings():
    value = content()
    value["target"] = "x"
    with pytest.raises(ValidationError):
        AnnotationContent(**value)
    value = content()
    value["fields"][0]["meaning"] = " "
    with pytest.raises(ValidationError):
        AnnotationContent(**value)


async def test_versions_private_and_stale_updates_rejected(collection_app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
    ) as client:
        headers = {"X-ADS-Request": "1"}
        created = await client.post(
            "/api/preparations?name=annot.csv&rights_confirmed=true",
            content=b"x,y\n1,2\n3,4\n",
            headers=headers,
        )
        path = f"/api/preparations/{created.json()['id']}/annotations"
        payload = {"expected_version": 0, "content": content()}
        first = await client.put(path, json=payload, headers=headers)
        assert first.status_code == 200
        assert first.json()["content"]["annotation_origin"] == "user"
        assert first.json()["content"]["source_metadata"]["filename"] == "annot.csv"
        assert (await client.put(path, json=payload, headers=headers)).status_code == 409
        payload["expected_version"] = 1
        payload["content"]["purpose"] = "Finalidade revista"
        assert (await client.put(path, json=payload, headers=headers)).status_code == 200
        versions = (await client.get(path)).json()
        assert [v["version"] for v in versions] == [2, 1]
        assert versions[1]["content"]["purpose"] == "Estudar medições"
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=collection_app), base_url="http://localhost"
        ) as other:
            assert (await other.get(path)).status_code == 404
