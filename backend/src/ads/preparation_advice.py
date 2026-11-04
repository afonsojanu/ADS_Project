"""Assistência por regras: diagnóstico descritivo, decisão humana e rastreabilidade."""

import json
from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import Text, cast, func, select, text

from ads.collections import Owner, Session
from ads.models import Preparation, PreparationReview
from ads.preparations import owned_preparation

router = APIRouter(prefix="/api/preparations", tags=["Preparação assistida"])
REFERENCE = {
    "title": "Automated Data Preparation for Machine Learning: A Survey",
    "authors": ["Sasa Mladenovic", "Marius Lindauer", "Carola Doerr"],
    "year": 2026,
    "url": "https://hal.science/hal-05562201v1",
    "sections": ["4", "5", "7.2.3"],
}


class TaskContext(BaseModel):
    model_config = ConfigDict(extra="forbid")
    task: Literal["classification", "regression", "unsupervised"] = "unsupervised"
    target: str | None = Field(default=None, max_length=256)

    @model_validator(mode="after")
    def coherent(self):
        if self.task == "unsupervised" and self.target:
            raise ValueError("A tarefa não supervisionada não usa alvo.")
        if self.task != "unsupervised" and not self.target:
            raise ValueError("Escolha uma coluna alvo para a tarefa supervisionada.")
        return self


def quality_metrics(profile):
    return {
        "rows": profile["row_count"],
        "columns": profile["column_count"],
        "duplicate_rows": profile["duplicate_rows"],
        "missing_cells": sum(c["missing"] for c in profile["columns"]),
    }


def diagnose(provenance: dict, context: TaskContext) -> dict:
    profile = provenance["profile"]
    names = [c["name"] for c in profile["columns"]]
    if context.target and context.target not in names:
        raise HTTPException(422, "A coluna alvo não existe no original.")
    recommendations = []

    def add(identifier, title, category, evidence, reason, risk, plan=None):
        recommendations.append(
            {
                "id": identifier,
                "title": title,
                "category": category,
                "evidence": evidence,
                "reason": reason,
                "risk": risk,
                "cleaning_plan": plan,
            }
        )

    if profile["duplicate_rows"]:
        add(
            "duplicates",
            "Rever linhas duplicadas",
            "cleaning",
            {"duplicate_rows": profile["duplicate_rows"], "rows": profile["row_count"]},
            "Foram encontradas linhas integralmente iguais. Pode pré-visualizar a remoção.",
            "Repetições podem ser observações legítimas. A remoção exige conhecimento do domínio.",
            {"columns": names, "drop_duplicates": True, "missing_policy": "keep", "constant": ""},
        )
    missing = {c["name"]: c["missing"] for c in profile["columns"] if c["missing"]}
    if missing:
        add(
            "missing",
            "Escolher o tratamento de valores em falta",
            "cleaning",
            missing,
            "Existem campos vazios. Compare conservar, excluir linhas ou preencher explicitamente.",
            "Excluir linhas altera a população. Ajustar imputação aprendida apenas no treino.",
        )
    constants = [c["name"] for c in profile["columns"] if c["distinct"] <= 1]
    if constants:
        add(
            "constants",
            "Rever colunas constantes ou vazias",
            "feature_engineering",
            {"columns": constants},
            "Estas colunas têm até um valor distinto não vazio; reveja a utilidade para a tarefa.",
            "Uma coluna constante pode ter significado de domínio. Não é excluída automaticamente.",
        )
    numeric = [
        c["name"]
        for c in profile["columns"]
        if c["inferred_type"] in ("integer", "number") and c["name"] != context.target
    ]
    if numeric:
        add(
            "scaling",
            "Avaliar transformações numéricas na divisão",
            "preprocessing",
            {"columns": numeric},
            "Há variáveis numéricas. A necessidade de normalizar depende do modelo e da tarefa.",
            "Aprender média, mediana e escala apenas no treino, nunca no conjunto inteiro.",
        )
    if context.target:
        target = next(c for c in profile["columns"] if c["name"] == context.target)
        if target["missing"]:
            add(
                "target_missing",
                "Rever exemplos sem alvo",
                "cleaning",
                {"column": context.target, "missing": target["missing"]},
                "A tarefa supervisionada contém exemplos sem alvo observado.",
                "Não inventar rótulos. A divisão rejeita alvos originalmente vazios.",
            )
    add(
        "types",
        "Confirmar tipos e significado das colunas",
        "integration",
        {"inferred_types": {c["name"]: c["inferred_type"] for c in profile["columns"]}},
        "Tipos inferidos: confirme identificadores, unidades e papéis no dicionário.",
        "Números podem representar códigos. Converter tipos sem contexto pode perder informação.",
    )
    current = provenance.get("cleaned_profile", profile)
    return {
        "method": "human-assisted-rules-v1",
        "reference": REFERENCE,
        "context": context.model_dump(),
        "cleaning_revision": provenance.get("cleaning_revision", 0),
        "split_revision": provenance.get("split_revision", 0),
        "original_sha256": provenance["sha256"],
        "recommendations": recommendations,
        "evaluation": {"before": quality_metrics(profile), "after": quality_metrics(current)},
        "scope": "Diagnóstico descritivo; não avalia desempenho preditivo.",
        "evaluation_limit": (
            "Menos vazios ou duplicados não prova melhor qualidade científica. "
            "Remover colunas ou linhas também altera as contagens."
        ),
    }


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=40)
    choice: Literal["accept", "reject", "defer"]
    note: str = Field(default="", max_length=500)


class ReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    context: TaskContext
    expected_version: int = Field(ge=0, le=19)
    expected_cleaning_revision: int = Field(ge=0)
    expected_split_revision: int = Field(ge=0)
    decisions: list[Decision] = Field(min_length=1, max_length=10)


def revisions(value):
    return (value.provenance.get("cleaning_revision", 0), value.provenance.get("split_revision", 0))


def review_record(value):
    return {"version": value.version, "created_at": value.created_at, "content": value.content}


@router.post("/{identifier}/advice")
async def advice(identifier: UUID, context: TaskContext, session: Session, owner_id: Owner):
    value = await owned_preparation(identifier, session, owner_id, require_assets=True)
    return diagnose(value.provenance, context)


@router.get("/{identifier}/reviews")
async def reviews(identifier: UUID, session: Session, owner_id: Owner):
    await owned_preparation(identifier, session, owner_id)
    values = (
        await session.scalars(
            select(PreparationReview)
            .where(PreparationReview.preparation_id == identifier)
            .order_by(PreparationReview.version.desc())
            .limit(20)
        )
    ).all()
    return [review_record(value) for value in values]


@router.put("/{identifier}/reviews")
async def save_review(identifier: UUID, payload: ReviewRequest, session: Session, owner_id: Owner):
    await owned_preparation(identifier, session, owner_id, require_assets=True)
    await session.execute(text("SELECT pg_advisory_xact_lock(220022)"))
    value = await session.scalar(
        select(Preparation)
        .where(Preparation.id == identifier, Preparation.owner_id == owner_id)
        .execution_options(populate_existing=True)
        .with_for_update()
    )
    if value is None or value.expires_at <= datetime.now(UTC):
        raise HTTPException(410, "A preparação expirou durante a revisão.")
    if revisions(value) != (payload.expected_cleaning_revision, payload.expected_split_revision):
        raise HTTPException(
            409, "A preparação mudou. Atualize o diagnóstico antes de guardar decisões."
        )
    version = await session.scalar(
        select(func.coalesce(func.max(PreparationReview.version), 0)).where(
            PreparationReview.preparation_id == identifier
        )
    )
    if version != payload.expected_version:
        raise HTTPException(409, "A revisão mudou noutra aba. Atualize antes de guardar.")
    diagnosis = diagnose(value.provenance, payload.context)
    expected = {r["id"] for r in diagnosis["recommendations"]}
    ids = [d.id for d in payload.decisions]
    if set(ids) != expected or len(ids) != len(set(ids)):
        raise HTTPException(422, "Registe uma decisão para cada recomendação do diagnóstico atual.")
    record = PreparationReview(
        preparation_id=identifier,
        version=version + 1,
        content={**diagnosis, "decisions": [d.model_dump() for d in payload.decisions]},
    )
    if len(json.dumps(record.content, ensure_ascii=False).encode()) > 131072:
        raise HTTPException(413, "A revisão excede 128 KiB. Reduza notas ou nomes de colunas.")
    total = await session.scalar(
        select(func.coalesce(func.sum(func.octet_length(cast(PreparationReview.content, Text))), 0))
    )
    if total > 128 * 1024 * 1024 - 131072:
        raise HTTPException(503, "O armazenamento de revisões atingiu o limite.")
    session.add(record)
    await session.commit()
    return review_record(record)


@router.get("/{identifier}/plan")
async def export_plan(identifier: UUID, session: Session, owner_id: Owner):
    value = await owned_preparation(identifier, session, owner_id)
    latest = await session.scalar(
        select(PreparationReview)
        .where(PreparationReview.preparation_id == identifier)
        .order_by(PreparationReview.version.desc())
        .limit(1)
    )
    return {
        "schema_version": 1,
        "execution_status": "plan_only",
        "reference": REFERENCE,
        "source": {
            key: value.provenance.get(key)
            for key in ("filename", "origin", "doi", "sha256", "size_bytes")
        },
        "parameters": value.parameters,
        "cleaning_revision": revisions(value)[0],
        "split_revision": revisions(value)[1],
        "latest_review": review_record(latest) if latest else None,
        "files_included": False,
        "execution_requirements": (
            "Este JSON descreve as escolhas; não executa transformações. "
            "A execução requer acesso autorizado aos dados e um executor compatível."
        ),
    }
