import hashlib
import math
import random
import statistics
from datetime import UTC, datetime
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from ads.csv_cleaning import serialize_csv
from ads.csv_profile import parse_csv


class SplitPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target: str = Field(min_length=1, max_length=256)
    task: Literal["classification", "regression"] = "regression"
    mode: Literal["random", "stratified", "group", "temporal"] = "random"
    partition_column: str | None = Field(default=None, max_length=256)
    train: int = Field(default=70, ge=1, le=98)
    validation: int = Field(default=15, ge=1, le=98)
    test: int = Field(default=15, ge=1, le=98)
    seed: int = Field(default=42, ge=0, le=4294967295)
    numeric_columns: list[str] = Field(default_factory=list, max_length=128)
    imputation: Literal["none", "mean", "median"] = "none"
    standardize: bool = False
    expected_cleaning_revision: int = Field(ge=1)
    expected_split_revision: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def coherent(self):
        if self.train + self.validation + self.test != 100:
            raise ValueError("As proporções devem somar 100%.")
        if len(set(self.numeric_columns)) != len(self.numeric_columns):
            raise ValueError("Colunas numéricas repetidas.")
        if self.target in self.numeric_columns or self.partition_column in self.numeric_columns:
            raise ValueError("Alvo e coluna de divisão não podem ser transformados.")
        if self.mode == "stratified" and self.task != "classification":
            raise ValueError("Estratificação exige classificação.")
        if self.mode in ("group", "temporal") and not self.partition_column:
            raise ValueError("Escolha a coluna de grupos ou tempo.")
        if self.mode not in ("group", "temporal") and self.partition_column:
            raise ValueError("Coluna de divisão só se aplica a grupos ou tempo.")
        return self


def fail(message):
    raise HTTPException(422, message)


def number(value):
    try:
        result = float(value)
    except (ValueError, OverflowError):
        fail("Uma coluna numérica contém valores que não são números.")
    if not math.isfinite(result):
        fail("Valores numéricos têm de ser finitos.")
    return result


def allocate(values, plan):
    n = len(values)
    a = max(1, n * plan.train // 100)
    b = max(1, n * plan.validation // 100)
    if n < 3 or a + b >= n:
        fail("Há poucas linhas, classes ou unidades para estas três proporções.")
    return [values[:a], values[a : a + b], values[a + b :]]


def split_csv(content: bytes, lineage: list[int], plan: SplitPlan, limit: int):
    header, rows = parse_csv(content)
    if plan.target not in header or any(c not in header for c in plan.numeric_columns):
        fail("Alvo ou coluna numérica não existe no resultado limpo.")
    if plan.partition_column and (
        plan.partition_column not in header or plan.partition_column == plan.target
    ):
        fail("A coluna de divisão deve existir e ser diferente do alvo.")
    if len(lineage) != len(rows) or len(set(lineage)) != len(lineage):
        fail("A proveniência das linhas é inconsistente.")
    target = header.index(plan.target)
    if any(not row[target] for row in rows):
        fail("O alvo tem valores em falta. Retire essas linhas na limpeza; não invente rótulos.")
    if plan.task == "regression":
        for row in rows:
            number(row[target])
    elif len({r[target] for r in rows}) < 2:
        fail("Classificação exige pelo menos duas classes.")
    rng = random.Random(plan.seed)
    partitions = [[], [], []]
    if plan.mode in ("random", "stratified"):
        if len({tuple(r) for r in rows}) != len(rows):
            fail("Remova duplicados antes de uma divisão aleatória ou estratificada.")
        units = {}
        for i, row in enumerate(rows):
            units.setdefault(row[target] if plan.mode == "stratified" else "all", []).append(i)
        for key in sorted(units):
            values = units[key]
            rng.shuffle(values)
            for partition, selected in zip(partitions, allocate(values, plan), strict=True):
                partition.extend(selected)
    else:
        position = header.index(plan.partition_column)
        units = {}
        for i, row in enumerate(rows):
            key = row[position]
            if not key:
                fail("A coluna de tempo/grupos contém vazios.")
            if plan.mode == "temporal":
                try:
                    parsed = datetime.fromisoformat(key.replace("Z", "+00:00"))
                    key = (
                        parsed.replace(tzinfo=UTC)
                        if parsed.tzinfo is None
                        else parsed.astimezone(UTC)
                    )
                except ValueError:
                    fail("Use datas ou instantes ISO 8601 na divisão temporal.")
            units.setdefault(key, []).append(i)
        keys = sorted(units)
        if plan.mode == "group":
            rng.shuffle(keys)
        for partition, selected in zip(partitions, allocate(keys, plan), strict=True):
            for key in selected:
                partition.extend(units[key])
    transformed = [[list(rows[i]) for i in ids] for ids in partitions]
    fitted = {}
    for column in plan.numeric_columns:
        if plan.imputation == "none" and not plan.standardize:
            continue
        position = header.index(column)
        observed = [number(r[position]) for r in transformed[0] if r[position] != ""]
        if not observed:
            fail("Uma coluna numérica não tem valores observados no treino.")
        fill = None
        if plan.imputation != "none":
            fill = (
                statistics.mean(observed)
                if plan.imputation == "mean"
                else statistics.median(observed)
            )
        train_values = [number(r[position]) if r[position] != "" else fill for r in transformed[0]]
        if any(v is None for v in train_values) and plan.standardize:
            fail("A normalização exige tratar os vazios das colunas numéricas.")
        mean = statistics.mean(train_values) if plan.standardize else None
        scale = statistics.pstdev(train_values) if plan.standardize else None
        if scale == 0:
            scale = 1.0
        for partition in transformed:
            for row in partition:
                value = number(row[position]) if row[position] != "" else fill
                if value is None:
                    if plan.standardize:
                        fail("Há vazios fora do treino sem política de imputação.")
                    continue
                value = (value - mean) / scale if plan.standardize else value
                if not math.isfinite(value):
                    fail("A transformação excede a precisão numérica suportada.")
                if plan.standardize or row[position] == "":
                    row[position] = repr(value)
        fitted[column] = {
            "imputation": plan.imputation,
            "fill": fill,
            "mean": mean,
            "scale": scale,
            "fit_rows": len(partitions[0]),
        }
    assets = {}
    report = {
        "counts": {},
        "classes": {},
        "sha256": {},
        "fitted": fitted,
        "fit_scope": "train only",
        "fraction_scope": "rows per class"
        if plan.mode == "stratified"
        else "unique timestamps"
        if plan.mode == "temporal"
        else "unique groups"
        if plan.mode == "group"
        else "rows",
        "rounding": "floor with at least one unit per partition; test receives remainder",
        "temporal_scope": (
            "Equal timestamps stay together; naive ISO times interpreted as UTC. "
            "No prediction-horizon gap is inferred."
        ),
    }
    membership = {}
    for name, ids, data in zip(
        ("train", "validation", "test"), partitions, transformed, strict=True
    ):
        assets[name] = serialize_csv(header, data, limit)
        membership[name] = [lineage[i] for i in ids]
        report["counts"][name] = len(ids)
        report["sha256"][name] = hashlib.sha256(assets[name]).hexdigest()
        if plan.task == "classification":
            counts = {}
            for i in ids:
                counts[rows[i][target]] = counts.get(rows[i][target], 0) + 1
            report["classes"][name] = counts
    flat = [i for ids in membership.values() for i in ids]
    if len(flat) != len(rows) or len(set(flat)) != len(rows):
        fail("As partições não são disjuntas e completas.")
    return assets, report, membership
