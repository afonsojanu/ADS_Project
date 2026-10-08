import json
from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import Text, func, select, text

from ads.collections import Owner, Session
from ads.csv_profile import parse_csv
from ads.models import Preparation, PreparationAnnotation, PreparationAsset
from ads.preparations import owned_preparation

router = APIRouter(prefix="/api/preparations", tags=["Anotação"])


class DataField(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=256)
    meaning: str = Field(min_length=1, max_length=512)
    datatype: Literal["text", "integer", "number", "datetime", "boolean", "unknown"]
    unit: str = Field(default="", max_length=128)
    role: Literal["feature", "target", "identifier", "group", "time"] = "feature"


class AnnotationContent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1, max_length=256)
    task: Literal["classification", "regression", "unsupervised"]
    target: str | None = Field(default=None, max_length=256)
    purpose: str = Field(min_length=1, max_length=2000)
    author: str = Field(min_length=1, max_length=256)
    limitations: str = Field(min_length=1, max_length=2000)
    biases: str = Field(min_length=1, max_length=2000)
    fields: list[DataField] = Field(min_length=1, max_length=128)
    labels: dict[str, str] = Field(default_factory=dict, max_length=256)

    @model_validator(mode="after")
    def coherent(self):
        if any(
            not s.strip()
            for s in (self.title, self.purpose, self.author, self.limitations, self.biases)
        ):
            raise ValueError("Preencha os campos obrigatórios com conteúdo.")
        if len({f.name for f in self.fields}) != len(self.fields) or any(
            not f.meaning.strip() for f in self.fields
        ):
            raise ValueError("Cada coluna precisa de significado e não pode repetir-se.")
        targets = [f.name for f in self.fields if f.role == "target"]
        if self.task != "unsupervised" and (not self.target or targets != [self.target]):
            raise ValueError(
                "A tarefa exige exatamente uma coluna alvo identificada no dicionário."
            )
        if self.task == "unsupervised" and (self.target or targets):
            raise ValueError("A tarefa não supervisionada não tem coluna alvo.")
        if self.task != "classification" and self.labels:
            raise ValueError("Rótulos de classe só se aplicam a classificação.")
        if any(
            not k or len(k) > 256 or not v.strip() or len(v) > 512 for k, v in self.labels.items()
        ):
            raise ValueError("Cada rótulo precisa de identificador e significado limitado.")
        return self


class AnnotationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_version: int = Field(ge=0, le=20)
    content: AnnotationContent


@router.get("/{identifier}/annotations")
async def read_annotations(identifier: UUID, session: Session, owner_id: Owner):
    await owned_preparation(identifier, session, owner_id)
    values = (
        await session.scalars(
            select(PreparationAnnotation)
            .where(PreparationAnnotation.preparation_id == identifier)
            .order_by(PreparationAnnotation.version.desc())
        )
    ).all()
    return [
        {"version": v.version, "created_at": v.created_at.isoformat(), "content": v.content}
        for v in values
    ]


@router.put("/{identifier}/annotations")
async def save_annotation(
    identifier: UUID, payload: AnnotationUpdate, session: Session, owner_id: Owner
):
    value = await owned_preparation(identifier, session, owner_id, require_assets=True)
    content = payload.content.model_dump()
    encoded = json.dumps(content, ensure_ascii=False).encode()
    if len(encoded) > 16384:
        raise HTTPException(413, "A anotação excede 16 KiB. Resuma o dicionário ou as descrições.")
    names = [
        f["name"]
        for f in value.provenance.get("cleaned_profile", value.provenance["profile"])["columns"]
    ]
    if [f.name for f in payload.content.fields] != names:
        raise HTTPException(
            422, "O dicionário deve corresponder às colunas atuais, na mesma ordem."
        )
    cleaning_revision = value.provenance.get("cleaning_revision", 0)
    split = value.parameters.get("split")
    if split and (
        split["target"] != payload.content.target or split["task"] != payload.content.task
    ):
        raise HTTPException(422, "Tarefa e alvo devem coincidir com a divisão guardada.")
    if payload.content.task == "classification":
        asset = await session.get(PreparationAsset, (identifier, "cleaned"))
        separator = ","
        if asset is None:
            asset = await session.get(PreparationAsset, (identifier, "original"))
            separator = value.parameters["separator"]
        if asset is None:
            raise HTTPException(410, "Os dados já não estão disponíveis.")
        header, rows = parse_csv(asset.content, separator)
        position = header.index(payload.content.target)
        observed = {row[position] for row in rows}
        if "" in observed or set(payload.content.labels) != observed:
            raise HTTPException(
                422,
                "Documente todas as classes observadas; o alvo não pode ter vazios.",
            )
    await session.execute(text("SELECT pg_advisory_xact_lock(220022)"))
    value = await session.scalar(
        select(Preparation)
        .where(Preparation.id == identifier, Preparation.owner_id == owner_id)
        .execution_options(populate_existing=True)
        .with_for_update()
    )
    if value is None:
        raise HTTPException(404, "Preparação não encontrada.")
    if value.expires_at <= datetime.now(UTC):
        raise HTTPException(410, "A preparação expirou.")
    current_names = [
        f["name"]
        for f in value.provenance.get("cleaned_profile", value.provenance["profile"])["columns"]
    ]
    current_split = value.parameters.get("split")
    if (
        current_names != names
        or current_split != split
        or value.provenance.get("cleaning_revision", 0) != cleaning_revision
    ):
        raise HTTPException(409, "A preparação foi alterada. Atualize o dicionário.")
    version = await session.scalar(
        select(func.coalesce(func.max(PreparationAnnotation.version), 0)).where(
            PreparationAnnotation.preparation_id == identifier
        )
    )
    if version != payload.expected_version:
        raise HTTPException(409, "A anotação foi alterada noutra aba. Atualize antes de guardar.")
    if version >= 20:
        raise HTTPException(
            422, "Limite de 20 versões atingido. Exporte ou crie uma nova preparação."
        )
    total = await session.scalar(
        select(
            func.coalesce(func.sum(func.octet_length(PreparationAnnotation.content.cast(Text))), 0)
        )
    )
    saved_content = {
        **content,
        "annotation_origin": "user",
        "preparation_revisions": {
            "cleaning": value.provenance.get("cleaning_revision", 0),
            "split": value.provenance.get("split_revision", 0),
        },
        "source_metadata": {
            k: value.provenance.get(k) for k in ("origin", "doi", "license", "filename", "sha256")
        },
    }
    stored_size = len(json.dumps(saved_content, ensure_ascii=False).encode())
    if total + stored_size > 64 * 1024 * 1024:
        raise HTTPException(503, "O armazenamento de anotações atingiu o limite.")
    saved = PreparationAnnotation(
        preparation_id=identifier,
        version=version + 1,
        content=saved_content,
    )
    session.add(saved)
    await session.commit()
    return {
        "version": saved.version,
        "created_at": saved.created_at.isoformat(),
        "content": saved.content,
    }
