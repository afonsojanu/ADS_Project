import hashlib
import json
from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, text
from starlette.concurrency import run_in_threadpool

from ads.collections import Owner, Session
from ads.exporting import NAMES, build_package
from ads.models import (
    AnonymousSession,
    Preparation,
    PreparationAnnotation,
    PreparationAsset,
    PreparationReview,
)
from ads.preparations import owned_preparation
from ads.processing import preparation_slot

router = APIRouter(prefix="/api/preparations", tags=["Exportação"])


class ExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_cleaning_revision: int = Field(ge=1)
    expected_split_revision: int = Field(ge=1)
    expected_annotation_version: int = Field(ge=1, le=20)


@router.post("/{identifier}/export")
async def export_preparation(
    identifier: UUID, payload: ExportRequest, request: Request, session: Session, owner_id: Owner
):
    async with preparation_slot(request):
        await session.execute(text("SELECT pg_advisory_xact_lock(220022)"))
        await owned_preparation(identifier, session, owner_id, require_assets=True)
        value = await session.scalar(
            select(Preparation)
            .where(Preparation.id == identifier, Preparation.owner_id == owner_id)
            .execution_options(populate_existing=True)
            .with_for_update()
        )
        if value is None:
            raise HTTPException(404, "Preparação não encontrada.")
        annotation = await session.scalar(
            select(PreparationAnnotation)
            .where(PreparationAnnotation.preparation_id == identifier)
            .order_by(PreparationAnnotation.version.desc())
            .limit(1)
        )
        if annotation is None or "split_report" not in value.provenance:
            raise HTTPException(422, "Guarde a divisão e o dicionário antes de exportar.")
        if (
            value.provenance.get("cleaning_revision") != payload.expected_cleaning_revision
            or value.provenance.get("split_revision") != payload.expected_split_revision
            or annotation.version != payload.expected_annotation_version
        ):
            raise HTTPException(409, "A preparação foi alterada. Atualize antes de exportar.")
        if (
            annotation.content["target"] != value.parameters["split"]["target"]
            or annotation.content["task"] != value.parameters["split"]["task"]
        ):
            raise HTTPException(422, "Atualize a anotação para a tarefa e alvo da divisão atual.")
        if annotation.content.get("preparation_revisions") != {
            "cleaning": payload.expected_cleaning_revision,
            "split": payload.expected_split_revision,
        }:
            raise HTTPException(
                422,
                "A preparação mudou. Reveja e guarde o dicionário para a divisão atual.",
            )
        assets = {
            a.kind: bytes(a.content)
            for a in await session.scalars(
                select(PreparationAsset).where(PreparationAsset.preparation_id == identifier)
            )
        }
        required = {"original", "cleaned", "split_lineage", *NAMES}
        if not required.issubset(assets):
            raise HTTPException(410, "Os ficheiros da preparação já não estão todos disponíveis.")
        expected = {
            "original": value.provenance["sha256"],
            "cleaned": value.provenance["cleaning_report"]["result_sha256"],
            **value.provenance["split_report"]["sha256"],
        }
        if any(hashlib.sha256(assets[k]).hexdigest() != digest for k, digest in expected.items()):
            raise HTTPException(409, "A integridade de um ficheiro não foi confirmada.")
        parameters = json.loads(json.dumps(value.parameters))
        provenance = json.loads(json.dumps(value.provenance))
        annotation_content = json.loads(json.dumps(annotation.content))
        review_values = (
            await session.scalars(
                select(PreparationReview)
                .where(PreparationReview.preparation_id == identifier)
                .order_by(PreparationReview.version)
            )
        ).all()
        provenance["assistance_reviews"] = [
            {"version": r.version, "created_at": r.created_at.isoformat(), "content": r.content}
            for r in review_values
        ]
        expires_at = value.expires_at
        await session.commit()
        content, validation = await run_in_threadpool(
            build_package,
            identifier,
            parameters,
            provenance,
            annotation_content,
            payload.expected_annotation_version,
            assets,
            request.app.state.settings.max_upload_bytes,
        )
        await owned_preparation(identifier, session, owner_id, require_assets=True)
        current = await session.scalar(
            select(Preparation)
            .where(Preparation.id == identifier, Preparation.owner_id == owner_id)
            .execution_options(populate_existing=True)
        )
        latest_annotation = await session.scalar(
            select(PreparationAnnotation.version)
            .where(PreparationAnnotation.preparation_id == identifier)
            .order_by(PreparationAnnotation.version.desc())
            .limit(1)
        )
        if (
            current is None
            or current.provenance.get("cleaning_revision") != payload.expected_cleaning_revision
            or current.provenance.get("split_revision") != payload.expected_split_revision
            or latest_annotation != payload.expected_annotation_version
        ):
            raise HTTPException(409, "A preparação mudou durante a exportação. Atualize e repita.")
        valid_owner = await session.get(AnonymousSession, owner_id, populate_existing=True)
        if (
            expires_at <= datetime.now(UTC)
            or valid_owner is None
            or valid_owner.expires_at <= datetime.now(UTC)
        ):
            raise HTTPException(410, "A sessão ou preparação expirou durante a exportação.")
        return Response(
            content,
            media_type="application/zip",
            headers={
                "Content-Disposition": 'attachment; filename="ADS_dataset_preparado.zip"',
                "Cache-Control": "private, no-store",
                "X-ADS-Croissant-Validated": "1",
                "X-ADS-Validation-Warnings": str(len(validation["warnings"])),
            },
        )
