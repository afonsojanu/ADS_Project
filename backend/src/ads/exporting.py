import ast
import hashlib
import inspect
import io
import json
import platform
import re
import tempfile
import zipfile
from datetime import datetime
from importlib.metadata import version
from pathlib import Path
from urllib.parse import quote

import mlcroissant
from fastapi import HTTPException
from rdflib import RDF, RDFS, XSD, BNode, Graph, Literal, Namespace, URIRef

from ads import csv_cleaning, csv_profile, csv_split

NAMES = ("train", "validation", "test")
DTYPES = {
    "text": "sc:Text",
    "unknown": "sc:Text",
    "integer": "sc:Integer",
    "number": "sc:Float",
    "boolean": "sc:Boolean",
    "datetime": "sc:DateTime",
}
DCAT = Namespace("http://www.w3.org/ns/dcat#")
DCT = Namespace("http://purl.org/dc/terms/")
SPDX = Namespace("http://spdx.org/rdf/terms#")
DQV = Namespace("http://www.w3.org/ns/dqv#")
PROV = Namespace("http://www.w3.org/ns/prov#")


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode()


def license_url(raw):
    known = {
        "cc-by-4.0": "https://creativecommons.org/licenses/by/4.0/",
        "cc0-1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
        "mit": "https://spdx.org/licenses/MIT.html",
        "cc-by-sa-4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
    }
    return known.get(raw.lower()) if isinstance(raw, str) else None


def manifest(identifier, annotation, provenance, assets):
    context = json.loads(
        Path(__file__).with_name("data").joinpath("croissant-context.json").read_text()
    )
    result = {
        "@context": context,
        "@type": "sc:Dataset",
        "name": annotation["title"],
        "description": annotation["purpose"]
        + "\nLimitações: "
        + annotation["limitations"]
        + "\nPossíveis enviesamentos: "
        + annotation["biases"],
        "conformsTo": "http://mlcommons.org/croissant/1.0",
        "version": f"{provenance['cleaning_revision']}.{provenance['split_revision']}",
        "distribution": [],
        "recordSet": [],
    }
    known_license = license_url(provenance.get("license"))
    if known_license:
        result["license"] = known_license
    for name in NAMES:
        filename = name + ".csv"
        result["distribution"].append(
            {
                "@type": "cr:FileObject",
                "@id": filename,
                "name": filename,
                "contentUrl": filename,
                "encodingFormat": "text/csv",
                "sha256": hashlib.sha256(assets[name]).hexdigest(),
            }
        )
        fields = []
        for index, field in enumerate(annotation["fields"]):
            fields.append(
                {
                    "@type": "cr:Field",
                    "@id": f"{name}/field-{index}",
                    "name": field["name"],
                    "description": field["meaning"]
                    + ("; unidade: " + field["unit"] if field.get("unit") else ""),
                    "dataType": DTYPES[field["datatype"]],
                    "source": {
                        "fileObject": {"@id": filename},
                        "extract": {"column": field["name"]},
                    },
                }
            )
        result["recordSet"].append(
            {"@type": "cr:RecordSet", "@id": name, "name": name, "field": fields}
        )
    return result


def validate_values(assets, fields):
    for name in NAMES:
        header, rows = csv_profile.parse_csv(assets[name])
        if header != [f["name"] for f in fields]:
            raise HTTPException(
                422, "O dicionário já não corresponde às partições. Atualize a anotação."
            )
        for field, position in zip(fields, range(len(header)), strict=True):
            kind = field["datatype"]
            for row in rows:
                value = row[position]
                if not value:
                    continue
                valid = True
                if kind == "integer":
                    valid = bool(re.fullmatch(r"[+-]?\d+", value.strip()))
                elif kind == "number":
                    try:
                        csv_split.number(value)
                    except HTTPException:
                        valid = False
                elif kind == "boolean":
                    valid = value.lower() in ("true", "false")
                elif kind == "datetime":
                    try:
                        datetime.fromisoformat(value.replace("Z", "+00:00"))
                    except ValueError:
                        valid = False
                if not valid:
                    raise HTTPException(
                        422,
                        "Tipo documentado incompatível com os valores. Reveja o dicionário.",
                    )


def validate_croissant(document, assets):
    with tempfile.TemporaryDirectory(prefix="ads-validation-") as folder:
        root = Path(folder)
        mapping = {}
        for name in NAMES:
            filename = name + ".csv"
            path = root / filename
            path.write_bytes(assets[name])
            mapping[filename] = path
        try:
            dataset = mlcroissant.Dataset(jsonld=document, mapping=mapping)
            counts = {name: sum(1 for _ in dataset.records(record_set=name)) for name in NAMES}
        except Exception as exc:
            raise HTTPException(
                422,
                "Croissant não conseguiu validar ou ler as partições. Reveja dados e tipos.",
            ) from exc
        issues = dataset.metadata.ctx.issues
        warnings = sorted(str(w) for w in issues.warnings)
        return {
            "validator": "mlcroissant",
            "version": version("mlcroissant"),
            "specification": "Croissant 1.0",
            "static_valid": True,
            "dynamic_valid": True,
            "validation_scope": "structure, extraction, declared types and record counts",
            "csv_interpretation": {
                "reader": "pandas.read_csv defaults in mlcroissant",
                "lossless_value_roundtrip": False,
                "limitations": [
                    "NA-like text may be interpreted as missing",
                    "numeric inference may remove leading zeros or reduce integer precision",
                ],
                "authoritative_values": "partition CSV bytes and standalone reproduction",
            },
            "records_read": counts,
            "warnings": warnings,
        }


def dcat_description(identifier, annotation, provenance, assets):
    graph = Graph()
    graph.bind("dcat", DCAT)
    graph.bind("dct", DCT)
    graph.bind("spdx", SPDX)
    graph.bind("prov", PROV)
    dataset = URIRef("urn:uuid:" + str(identifier))
    graph.add((dataset, RDF.type, DCAT.Dataset))
    graph.add((dataset, DCT.title, Literal(annotation["title"])))
    graph.add((dataset, DCT.description, Literal(annotation["purpose"])))
    known = license_url(provenance.get("license"))
    if known:
        graph.add((dataset, DCT.license, URIRef(known)))
    original_name = (
        "original.tsv"
        if str(provenance.get("filename", "")).lower().endswith(".tsv")
        else "original.csv"
    )
    graph.add((dataset, PROV.wasDerivedFrom, URIRef(original_name)))
    doi = provenance.get("doi")
    if isinstance(doi, str) and re.fullmatch(r"10\.\d{4,9}/[^\s]+", doi, re.IGNORECASE):
        graph.add((dataset, DCT.identifier, Literal(doi)))
        graph.add((dataset, DCT.source, URIRef("https://doi.org/" + quote(doi, safe="/"))))
    for name in NAMES:
        distribution = URIRef(name + ".csv")
        graph.add((dataset, DCAT.distribution, distribution))
        graph.add((distribution, RDF.type, DCAT.Distribution))
        graph.add((distribution, DCAT.downloadURL, distribution))
        graph.add((distribution, DCAT.mediaType, Literal("text/csv")))
        checksum = BNode(name + "-checksum")
        graph.add((distribution, SPDX.checksum, checksum))
        graph.add((checksum, SPDX.algorithm, SPDX.checksumAlgorithm_sha256))
        graph.add(
            (
                checksum,
                SPDX.checksumValue,
                Literal(hashlib.sha256(assets[name]).hexdigest(), datatype=XSD.hexBinary),
            )
        )
        if known:
            graph.add((distribution, DCT.license, URIRef(known)))
    content = graph.serialize(format="turtle").encode()
    checked = Graph().parse(data=content, format="turtle", publicID="file:///bundle/")
    if len(list(checked.objects(dataset, DCAT.distribution))) != 3:
        raise HTTPException(422, "O mapeamento DCAT não descreve todas as partições.")
    return content


def quality_description(identifier, provenance):
    graph = Graph()
    for prefix, namespace in (
        ("dcat", DCAT),
        ("dqv", DQV),
        ("dct", DCT),
        ("prov", PROV),
    ):
        graph.bind(prefix, namespace)
    dataset = URIRef("urn:uuid:" + str(identifier))
    original_name = (
        "original.tsv"
        if str(provenance.get("filename", "")).lower().endswith(".tsv")
        else "original.csv"
    )
    graph.add((dataset, RDF.type, DCAT.Dataset))
    profiles = {
        "original": provenance["profile"],
        "cleaned": provenance["cleaned_profile"],
    }
    measures = {
        "rows": ("Linhas observadas", lambda p: p["row_count"]),
        "duplicate_rows": ("Linhas integralmente duplicadas", lambda p: p["duplicate_rows"]),
        "missing_cells": (
            "Células vazias observadas",
            lambda p: sum(column["missing"] for column in p["columns"]),
        ),
    }
    for stage, profile in profiles.items():
        distribution = URIRef(original_name if stage == "original" else stage + ".csv")
        graph.add((dataset, DCAT.distribution, distribution))
        graph.add((distribution, RDF.type, DCAT.Distribution))
        if stage == "cleaned":
            graph.add((distribution, PROV.wasDerivedFrom, URIRef(original_name)))
        for key, (label, calculate) in measures.items():
            metric = URIRef("urn:ads:metric:" + key)
            measurement = URIRef(f"urn:ads:measurement:{identifier}:{stage}:{key}")
            graph.add((metric, RDF.type, DQV.Metric))
            graph.add((metric, RDFS.label, Literal(label, lang="pt")))
            graph.add((distribution, DQV.hasQualityMeasurement, measurement))
            graph.add((measurement, RDF.type, DQV.QualityMeasurement))
            graph.add((measurement, DQV.computedOn, distribution))
            graph.add((measurement, DQV.isMeasurementOf, metric))
            graph.add((measurement, DQV.value, Literal(calculate(profile), datatype=XSD.integer)))
    content = graph.serialize(format="turtle").encode()
    checked = Graph().parse(data=content, format="turtle", publicID="file:///bundle/")
    if len(list(checked.subjects(RDF.type, DQV.QualityMeasurement))) != 6:
        raise HTTPException(422, "As medidas DQV não puderam ser verificadas.")
    return content


def standalone_module(module, removed_classes=()):
    tree = ast.parse(inspect.getsource(module))
    nodes = []
    for node in tree.body:
        if isinstance(node, ast.ClassDef) and node.name in removed_classes:
            continue
        if isinstance(node, ast.ImportFrom):
            if node.module in ("fastapi", "pydantic"):
                continue
            if node.module and node.module.startswith("ads."):
                node.module = node.module.removeprefix("ads.")
        nodes.append(node)
    tree.body = nodes
    return (
        "from __future__ import annotations\nfrom exceptions import HTTPException\n"
        + ast.unparse(tree)
        + "\n"
    )


REPRODUCE = """from pathlib import Path
from types import SimpleNamespace
import hashlib, json, platform, sys
sys.path.insert(0, str(Path(__file__).resolve().parent / "runtime"))
from csv_cleaning import clean_csv
from csv_split import split_csv
root = Path(__file__).resolve().parent
report = json.loads((root / "report.json").read_text())
if platform.python_version_tuple()[:2] != tuple(report["python_version"].split(".")[:2]):
    raise SystemExit("Use a mesma versão major/minor de Python indicada no relatório.")
original_name = (
    "original.tsv"
    if str(report["provenance"].get("filename", "")).lower().endswith(".tsv")
    else "original.csv"
)
original = (root / original_name).read_bytes()
if hashlib.sha256(original).hexdigest() != report["provenance"]["sha256"]:
    raise SystemExit("Checksum do original divergente.")
parameters = report["parameters"]
cleaned, cleaning_report, lineage = clean_csv(
    original, parameters["separator"], SimpleNamespace(**parameters["cleaning"]),
    report["file_limit_bytes"],
)
assets, split_report, membership = split_csv(
    cleaned, lineage, SimpleNamespace(**parameters["split"]), report["file_limit_bytes"],
)
expected = json.loads((root / "split_lineage.json").read_text())
if membership != expected or split_report != report["provenance"]["split_report"]:
    raise SystemExit("As partições ou os parâmetros aprendidos divergem.")
assets["cleaned"] = cleaned
for name, content in assets.items():
    if hashlib.sha256(content).hexdigest() != report["checksums"][name + ".csv"]:
        raise SystemExit("Checksum divergente: " + name)
output = root / "reproduced"
output.mkdir(exist_ok=True)
for name, content in assets.items():
    (output / (name + ".csv")).write_bytes(content)
print("Preparação reproduzida; todas as partições e checksums coincidem.")
"""


def build_package(
    identifier, parameters, provenance, annotation, annotation_version, assets, limit
):
    if sum(len(v) for v in assets.values()) > 64 * 1024 * 1024:
        raise HTTPException(413, "O conteúdo excede 64 MiB. Reduza o volume preparado.")
    validate_values(assets, annotation["fields"])
    document = manifest(identifier, annotation, provenance, assets)
    validation = validate_croissant(document, assets)
    if validation["records_read"] != provenance["split_report"]["counts"]:
        raise HTTPException(
            422, "As contagens lidas pelo validador diferem das partições guardadas."
        )
    original_name = (
        "original.tsv"
        if str(provenance.get("filename", "")).lower().endswith(".tsv")
        else "original.csv"
    )
    files = {
        original_name: assets["original"],
        **{name + ".csv": assets[name] for name in ("cleaned", *NAMES)},
    }
    files["split_lineage.json"] = assets["split_lineage"]
    files["dictionary.json"] = json_bytes(annotation)
    files["croissant.json"] = json_bytes(document)
    files["dcat.ttl"] = dcat_description(identifier, annotation, provenance, assets)
    files["quality.ttl"] = quality_description(identifier, provenance)
    files["validation.json"] = json_bytes(validation)
    report = {
        "application_version": version("ads-project-api"),
        "python_version": platform.python_version(),
        "parameters": parameters,
        "provenance": provenance,
        "annotation_version": annotation_version,
        "file_limit_bytes": limit,
        "checksums": {name: hashlib.sha256(content).hexdigest() for name, content in files.items()},
    }
    files["report.json"] = json_bytes(report)
    files["LICENSE_SOURCE.txt"] = (
        "Licença declarada na origem: "
        + str(provenance.get("license") or "desconhecida")
        + "\nA declaração de autorização do utilizador não é validação jurídica.\n"
    ).encode()
    files["reproduce.py"] = REPRODUCE.encode()
    files["runtime/csv_profile.py"] = standalone_module(csv_profile).encode()
    files["runtime/csv_cleaning.py"] = standalone_module(
        csv_cleaning, ("CleaningPlan", "CleaningConfirmation")
    ).encode()
    files["runtime/csv_split.py"] = standalone_module(csv_split, ("SplitPlan",)).encode()
    files["runtime/exceptions.py"] = (
        b"class HTTPException(Exception):\n    def __init__(self, status_code, detail):"
        b"\n        super().__init__(detail)\n        self.status_code = status_code"
        b"\n        self.detail = detail\n"
    )
    files["README.txt"] = (
        "ADS_Project — pacote preparado\n\nPartições: train.csv, validation.csv, "
        f"test.csv. {original_name} preserva os bytes importados; cleaned.csv conserva a "
        "limpeza confirmada. split_lineage.json liga cada linha ao índice original, "
        "começando em zero.\n\nDocumentação: dictionary.json, report.json, "
        "LICENSE_SOURCE.txt, croissant.json, dcat.ttl, quality.ttl e validation.json. Croissant "
        "foi validado e todas as linhas foram lidas com mlcroissant. DCAT é um "
        "mapeamento RDF com sintaxe e distribuições verificadas, não uma certificação"
        " universal. quality.ttl descreve contagens de linhas, vazios e duplicados em "
        "DQV; não atribui uma nota universal de qualidade. Avisos do validador ficam em "
        "validation.json. O leitor CSV do SDK "
        "usa inferência do pandas: textos como NA podem ser tratados como ausentes e "
        "números podem perder zeros iniciais ou precisão. A leitura pelo SDK verifica "
        "extração e contagens, sem garantir equivalência de cada valor. Para treinar, "
        "ler os CSV com tipos explícitos do dicionário e desativar a inferência de "
        "ausentes quando necessário. Os CSV e a reprodução preservam os valores da "
        "preparação confirmada.\n\nReprodução sem "
        "dependências externas: usar a versão major/minor de Python indicada em "
        "report.json e executar python reproduce.py. Os resultados são escritos em "
        "reproduced/ e todos os checksums e índices são comparados.\n\nLicença ausente "
        "continua desconhecida. Anotações são conteúdo do utilizador. Dados temporais"
        " não recebem automaticamente um intervalo de segurança para horizontes de "
        "previsão. Tipos unknown são exportados como texto; os tipos declarados devem"
        " ser revistos.\n"
    ).encode()
    if sum(len(content) for content in files.values()) > 64 * 1024 * 1024:
        raise HTTPException(413, "O pacote excede 64 MiB de conteúdo. Reduza as colunas ou linhas.")
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name in sorted(files):
            entry = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(entry, files[name])
    if output.tell() > 32 * 1024 * 1024:
        raise HTTPException(413, "O ZIP excede 32 MiB. Reduza o volume preparado.")
    return output.getvalue(), validation
