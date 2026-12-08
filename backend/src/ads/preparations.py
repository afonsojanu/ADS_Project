import asyncio
import hashlib
import json
import logging
import re
import statistics
from datetime import UTC, datetime, timedelta
from typing import Literal
from urllib.parse import quote, urlsplit
from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, func, or_, select, text
from starlette.concurrency import run_in_threadpool

from ads.collections import Owner, Session
from ads.connectors.base import SourceError
from ads.csv_cleaning import CleaningConfirmation, CleaningPlan, clean_csv
from ads.csv_profile import parse_csv, profile_csv
from ads.csv_split import SplitPlan, split_csv
from ads.identity import owner_still_valid
from ads.models import (
    Account,
    AnonymousSession,
    Collection,
    CollectionItem,
    Preparation,
    PreparationAsset,
    SourceReference,
)
from ads.processing import preparation_slot

router = APIRouter(prefix="/api/preparations", tags=["Preparação de dados"])
MAX_STORAGE = 512 * 1024 * 1024
logger = logging.getLogger(__name__)


def filename(value: str) -> str:
    if (
        not value
        or len(value) > 256
        or any(ord(c) < 32 for c in value)
        or any(c in value for c in ("/", "\\"))
        or value in (".", "..")
        or not value.lower().endswith((".csv", ".tsv"))
    ):
        raise HTTPException(422, "Escolha um ficheiro .csv ou .tsv com nome válido, sem caminhos.")
    return value


def checked_separator(name: str, separator: str) -> str:
    if name.lower().endswith(".tsv") and separator != "\t":
        raise HTTPException(422, "Um ficheiro TSV deve usar tabulação como separador.")
    return separator


def download_url(value: str | None, record_id: str, name: str) -> str:
    if not isinstance(value, str) or not value:
        raise HTTPException(
            422, "A fonte não disponibiliza uma ligação pública para este ficheiro."
        )
    try:
        parsed = urlsplit(value)
        allowed = (
            parsed.scheme == "https"
            and parsed.hostname == "zenodo.org"
            and parsed.port in (None, 443)
            and "@" not in parsed.netloc
            and not parsed.username
            and not parsed.password
            and not parsed.query
            and not parsed.fragment
        )
    except ValueError as exc:
        raise HTTPException(422, "A ligação do ficheiro é inválida.") from exc
    encoded = quote(filename(name), safe="")
    current = f"/api/records/{record_id}/files/{encoded}/content"
    legacy = re.fullmatch(r"/api/files/([0-9a-fA-F-]{36})/" + re.escape(encoded), parsed.path)
    if legacy:
        try:
            UUID(legacy[1])
        except ValueError:
            legacy = None
    if not allowed or (parsed.path != current and not legacy):
        raise HTTPException(
            422, "A ligação não pertence a um endpoint de ficheiros Zenodo suportado."
        )
    return value


def verify_checksum(content: bytes, expected: str | None) -> str:
    if expected is None or expected == "":
        return "not_available"
    if not isinstance(expected, str):
        raise HTTPException(502, "A fonte devolveu um checksum inválido.")
    algorithm, _, digest = expected.partition(":")
    lengths = {"md5": 32, "sha256": 64}
    if algorithm not in lengths:
        return "unsupported"
    if not re.fullmatch(r"[0-9a-fA-F]{" + str(lengths[algorithm]) + r"}", digest):
        raise HTTPException(502, "A fonte devolveu um checksum inválido.")
    actual = hashlib.new(algorithm, content, usedforsecurity=False).hexdigest()
    if actual != digest.lower():
        raise HTTPException(422, "O conteúdo não coincide com o checksum declarado pela fonte.")
    return "verified"


async def expire_preparations(session: Session):
    await session.execute(text("SELECT pg_advisory_xact_lock(220019)"))
    await session.execute(text("SELECT pg_advisory_xact_lock(220022)"))
    now = datetime.now(UTC)
    valid_owners = (
        select(AnonymousSession.token_hash)
        .where(AnonymousSession.expires_at > now)
        .union(select(Account.owner_id))
    )
    await session.execute(delete(Preparation).where(Preparation.owner_id.not_in(valid_owners)))
    expired_ids = select(Preparation.id).where(Preparation.expires_at <= now)
    await session.execute(
        delete(PreparationAsset).where(PreparationAsset.preparation_id.in_(expired_ids))
    )
    values = (
        await session.scalars(
            select(Preparation).where(
                Preparation.expires_at <= now, Preparation.status != "expired"
            )
        )
    ).all()
    for value in values:
        value.status = "expired"
        value.provenance = {
            key: {**item, "sample": [], "sample_removed_on_expiry": True}
            if key.endswith("profile") and isinstance(item, dict)
            else item
            for key, item in value.provenance.items()
        }
        value.original_path = None
        value.output_path = None
    await session.commit()


async def cleanup_loop(app):
    while True:
        from ads.database import session_factory

        async with session_factory(app.state.engine)() as session:
            try:
                await expire_preparations(session)
            except Exception:
                await session.rollback()
        await asyncio.sleep(900)


async def owned_preparation(
    identifier: UUID, session: Session, owner_id: str, require_assets: bool = False
):
    value = await session.scalar(
        select(Preparation).where(Preparation.id == identifier, Preparation.owner_id == owner_id)
    )
    if value is None:
        raise HTTPException(404, "Preparação não encontrada nesta sessão.")
    if value.status == "expired" or (value.expires_at and value.expires_at <= datetime.now(UTC)):
        await expire_preparations(session)
        if require_assets:
            raise HTTPException(
                410, "Os ficheiros desta preparação expiraram. Importe novamente o original."
            )
    if value.status == "expired" and require_assets:
        raise HTTPException(410, "Os ficheiros desta preparação expiraram.")
    return value


def describe(value: Preparation) -> dict:
    return {
        "id": str(value.id),
        "status": value.status,
        "error_code": value.error_code,
        "created_at": value.created_at,
        "expires_at": value.expires_at,
        "provenance": value.provenance,
        "parameters": value.parameters,
    }


async def store(
    content: bytes,
    name: str,
    separator: str,
    provenance: dict,
    request: Request | None,
    session: Session,
    owner_id: str,
    *,
    app=None,
    existing_id: UUID | None = None,
):
    app = app or request.app
    profile = await run_in_threadpool(profile_csv, content, separator)
    await expire_preparations(session)
    await session.execute(text("SELECT pg_advisory_xact_lock(220019)"))
    await session.execute(text("SELECT pg_advisory_xact_lock(220022)"))
    if request is not None:
        valid_owner = await owner_still_valid(request, session, owner_id)
    else:
        valid_owner = bool(
            await session.scalar(
                select(Account.owner_id)
                .where(Account.owner_id == owner_id)
                .union(
                    select(AnonymousSession.token_hash).where(
                        AnonymousSession.token_hash == owner_id,
                        AnonymousSession.expires_at > datetime.now(UTC),
                    )
                )
            )
        )
    if not valid_owner:
        raise HTTPException(401, "A sessão expirou durante a importação.")
    count = await session.scalar(
        select(func.count())
        .select_from(Preparation)
        .where(Preparation.owner_id == owner_id, Preparation.status != "expired")
    )
    total = await session.scalar(
        select(func.coalesce(func.sum(func.octet_length(PreparationAsset.content)), 0))
    )
    records = await session.scalar(select(func.count()).select_from(Preparation))
    if records >= 5000:
        raise HTTPException(503, "O limite de registos temporários foi atingido. Tente mais tarde.")
    if count >= 10 and existing_id is None:
        raise HTTPException(
            409, "Esta sessão tem 10 preparações ativas. Elimine uma antes de importar."
        )
    if total + len(content) > MAX_STORAGE:
        raise HTTPException(503, "O armazenamento temporário atingiu o limite. Tente mais tarde.")
    provenance = {
        **provenance,
        "filename": name,
        "size_bytes": len(content),
        "sha256": hashlib.sha256(content).hexdigest(),
        "profile": profile,
        "rights_confirmation": "Confirmação declarada pelo utilizador; não é validação jurídica.",
    }
    if existing_id is None:
        value = Preparation(owner_id=owner_id)
        session.add(value)
    else:
        value = await session.scalar(
            select(Preparation)
            .where(
                Preparation.id == existing_id,
                Preparation.owner_id == owner_id,
                Preparation.status == "running",
            )
            .with_for_update()
        )
        if value is None or value.expires_at <= datetime.now(UTC):
            raise HTTPException(410, "A preparação deixou de estar disponível.")
    context = provenance.get("research_context")
    if context:
        value.collection_id = UUID(context["collection_id"])
    value.status = "profiled"
    value.provenance = provenance
    value.parameters = {"separator": separator, "encoding": "utf-8-sig"}
    value.expires_at = datetime.now(UTC) + timedelta(
        hours=app.state.settings.temporary_retention_hours
    )
    await session.flush()
    session.add(PreparationAsset(preparation_id=value.id, kind="original", content=content))
    await session.commit()
    return describe(value)


@router.get("")
async def list_preparations(session: Session, owner_id: Owner):
    values = (
        await session.scalars(
            select(Preparation)
            .where(
                Preparation.owner_id == owner_id,
            )
            .order_by(Preparation.created_at.desc())
        )
    ).all()
    return [
        {
            "id": str(value.id),
            "status": value.status,
            "filename": value.provenance.get("filename"),
            "expires_at": value.expires_at,
        }
        for value in values
    ]


@router.post("", status_code=201)
async def import_local(
    request: Request,
    session: Session,
    owner_id: Owner,
    name: str = Query(max_length=256),
    separator: Literal[",", ";", "\t"] = ",",
    rights_confirmed: bool = False,
    license: str | None = Query(default=None, max_length=512),
):
    if not rights_confirmed:
        raise HTTPException(
            422, "Confirme que pode tratar este ficheiro e as suas condições de reutilização."
        )
    name = filename(name)
    checked_separator(name, separator)
    limit = request.app.state.settings.max_upload_bytes
    async with preparation_slot(request):
        content = bytearray()
        try:
            async with asyncio.timeout(20):
                async for chunk in request.stream():
                    if len(content) + len(chunk) > limit:
                        raise HTTPException(413, "O ficheiro excede o limite de importação.")
                    content.extend(chunk)
        except TimeoutError as exc:
            raise HTTPException(408, "A importação demorou demasiado tempo.") from exc
        return await store(
            bytes(content),
            name,
            separator,
            {
                "origin": "local_upload",
                "license": license,
                "license_scope": "Informação declarada pelo utilizador.",
            },
            request,
            session,
            owner_id,
        )


class RemoteSelection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    record_id: str = Field(pattern=r"^[1-9][0-9]{0,19}$")
    filename: str = Field(max_length=256)
    separator: Literal[",", ";", "\t"] = ","
    rights_confirmed: Literal[True]
    collection_id: UUID | None = None
    dataset_id: UUID | None = None


async def research_context(
    payload: RemoteSelection, session: Session, owner_id: str
) -> dict | None:
    if payload.collection_id is None and payload.dataset_id is None:
        return None
    if payload.collection_id is None or payload.dataset_id is None:
        raise HTTPException(422, "Indique a coleção e a referência em conjunto.")
    row = (
        await session.execute(
            select(Collection, CollectionItem, SourceReference)
            .join(CollectionItem, CollectionItem.collection_id == Collection.id)
            .outerjoin(
                SourceReference,
                (SourceReference.dataset_id == CollectionItem.dataset_id)
                & (SourceReference.source == "zenodo")
                & (SourceReference.external_id == payload.record_id),
            )
            .where(
                Collection.id == payload.collection_id,
                Collection.owner_id == owner_id,
                CollectionItem.dataset_id == payload.dataset_id,
            )
            .limit(1)
        )
    ).first()
    if row is None:
        raise HTTPException(404, "A referência Zenodo não pertence a esta coleção.")
    collection, item, source = row
    if item.metadata_override:
        imported_sources = item.metadata_override.get("dataset", {}).get("sources", [])
        imported = next(
            (
                value
                for value in imported_sources
                if value.get("source") == "zenodo" and value.get("external_id") == payload.record_id
            ),
            None,
        )
        if imported is None:
            raise HTTPException(404, "A referência Zenodo não pertence a esta coleção.")
        record = imported.get("raw") or {}
        source_id = imported["external_id"]
        saved_at = item.metadata_override.get("imported_at")
        metadata_origin = "arquivo importado, por confirmar na origem"
    elif (
        source is not None and source.source == "zenodo" and source.external_id == payload.record_id
    ):
        record = source.original_metadata
        source_id = source.external_id
        saved_at = source.retrieved_at.isoformat()
        metadata_origin = "fonte consultada"
    else:
        raise HTTPException(404, "A referência Zenodo não pertence a esta coleção.")
    metadata = record.get("metadata") or {}
    license_value = metadata.get("license")
    return {
        "collection_id": str(collection.id),
        "collection_name": collection.name,
        "study_objective": collection.description,
        "dataset_id": str(item.dataset_id),
        "decision": item.decision,
        "decision_reason": item.decision_reason,
        "source": "zenodo",
        "source_id": source_id,
        "metadata_origin": metadata_origin,
        "saved_title": metadata.get("title"),
        "saved_version": metadata.get("version"),
        "saved_license": (
            license_value.get("id") if isinstance(license_value, dict) else license_value
        ),
        "saved_doi": record.get("doi") or metadata.get("doi"),
        "saved_at": saved_at,
    }


@router.post("/zenodo/jobs", status_code=202)
async def queue_zenodo_import(
    payload: RemoteSelection,
    request: Request,
    response: Response,
    session: Session,
    owner_id: Owner,
):
    checked_separator(filename(payload.filename), payload.separator)
    await expire_preparations(session)
    await session.execute(text("SELECT pg_advisory_xact_lock(220019)"))
    if not await owner_still_valid(request, session, owner_id):
        raise HTTPException(401, "A sessão expirou durante a importação.")
    context = await research_context(payload, session, owner_id)
    count = await session.scalar(
        select(func.count())
        .select_from(Preparation)
        .where(Preparation.owner_id == owner_id, Preparation.status != "expired")
    )
    if count >= 10:
        raise HTTPException(
            409, "Esta sessão tem 10 preparações ativas. Elimine uma antes de importar."
        )
    total = await session.scalar(select(func.count()).select_from(Preparation))
    if total >= 5000:
        raise HTTPException(503, "O limite de registos temporários foi atingido.")
    value = Preparation(
        owner_id=owner_id,
        collection_id=payload.collection_id,
        status="queued",
        provenance={
            "origin": "zenodo",
            "job_kind": "zenodo_import",
            "record_id": payload.record_id,
            "filename": payload.filename,
            **({"research_context": context} if context else {}),
            "rights_confirmation": (
                "Confirmação declarada pelo utilizador; não é validação jurídica."
            ),
        },
        parameters={"separator": payload.separator},
        expires_at=datetime.now(UTC)
        + timedelta(hours=request.app.state.settings.temporary_retention_hours),
    )
    session.add(value)
    await session.commit()
    response.headers["Location"] = f"/api/preparations/{value.id}"
    return describe(value)


@router.post("/zenodo", status_code=201)
async def import_zenodo(
    payload: RemoteSelection, request: Request, session: Session, owner_id: Owner
):
    async with preparation_slot(request):
        context = await research_context(payload, session, owner_id)
        content, provenance = await fetch_zenodo_content(request.app, payload)
        return await store(
            content,
            payload.filename,
            payload.separator,
            {**provenance, **({"research_context": context} if context else {})},
            request,
            session,
            owner_id,
        )


async def fetch_zenodo_content(app, payload: RemoteSelection) -> tuple[bytes, dict]:
    name = filename(payload.filename)
    checked_separator(name, payload.separator)
    record = await app.state.discovery.connectors["zenodo"].detail(int(payload.record_id))
    if record.access != "open":
        raise HTTPException(403, "A aplicação só importa distribuições publicamente acessíveis.")
    distribution = next((d for d in record.distributions if d.get("name") == name), None)
    if distribution is None:
        raise HTTPException(404, "O ficheiro não consta do registo consultado.")
    url = download_url(distribution.get("download_url"), payload.record_id, name)
    limit = app.state.settings.max_upload_bytes
    if isinstance(distribution.get("size_bytes"), int) and distribution["size_bytes"] > limit:
        raise HTTPException(413, "O ficheiro da fonte excede o limite de importação.")
    content = bytearray()
    try:
        async with asyncio.timeout(20):
            async with app.state.upstream.stream("GET", url, follow_redirects=False) as response:
                if response.status_code == 429:
                    raise HTTPException(
                        429, "O Zenodo atingiu o limite de pedidos. Tente mais tarde."
                    )
                if response.is_redirect:
                    raise HTTPException(422, "O download exige um redirecionamento não autorizado.")
                response.raise_for_status()
                async for chunk in response.aiter_bytes():
                    if len(content) + len(chunk) > limit:
                        raise HTTPException(
                            413, "O ficheiro da fonte excede o limite de importação."
                        )
                    content.extend(chunk)
    except (httpx.HTTPError, TimeoutError) as exc:
        raise HTTPException(502, "Não foi possível importar o ficheiro da fonte.") from exc
    checksum_state = verify_checksum(bytes(content), distribution.get("checksum"))
    return bytes(content), {
        "origin": "zenodo",
        "source_id": record.external_id,
        "doi": record.doi,
        "license": record.license,
        "source_metadata": record.raw,
        "source_checksum": distribution.get("checksum"),
        "checksum_validation": checksum_state,
        "download_url": url,
    }


async def process_next_preparation_job(app) -> bool:
    from ads.database import session_factory

    factory = session_factory(app.state.engine)
    now = datetime.now(UTC)
    async with factory() as session:
        value = await session.scalar(
            select(Preparation)
            .where(
                Preparation.provenance["job_kind"].astext == "zenodo_import",
                Preparation.expires_at > now,
                or_(
                    Preparation.status == "queued",
                    (Preparation.status == "running")
                    & (Preparation.job_started_at < now - timedelta(minutes=5)),
                ),
            )
            .order_by(Preparation.created_at)
            .with_for_update(skip_locked=True)
            .limit(1)
        )
        if value is None:
            return False
        identifier = value.id
        owner_id = value.owner_id
        record_id = value.provenance["record_id"]
        name = value.provenance["filename"]
        context = value.provenance.get("research_context")
        separator = value.parameters["separator"]
        value.status = "running"
        value.job_started_at = now
        await session.commit()
    try:
        payload = RemoteSelection(
            record_id=record_id,
            filename=name,
            separator=separator,
            rights_confirmed=True,
        )
        async with app.state.preparation_slots:
            content, provenance = await fetch_zenodo_content(app, payload)
            async with factory() as session:
                await store(
                    content,
                    name,
                    separator,
                    {**provenance, **({"research_context": context} if context else {})},
                    None,
                    session,
                    owner_id,
                    app=app,
                    existing_id=identifier,
                )
    except asyncio.CancelledError:
        raise
    except (HTTPException, SourceError, ValueError) as exc:
        code = (
            f"HTTP_{exc.status_code}"
            if isinstance(exc, HTTPException)
            else exc.code
            if isinstance(exc, SourceError)
            else "INVALID_JOB"
        )
        async with factory() as session:
            value = await session.get(Preparation, identifier)
            if value is not None and value.status == "running":
                value.status = "failed"
                value.error_code = code
                await session.commit()
    except Exception:
        logger.exception("Falha inesperada na preparação %s", identifier)
        async with factory() as session:
            value = await session.get(Preparation, identifier)
            if value is not None and value.status == "running":
                value.status = "failed"
                value.error_code = "PROCESSING_FAILED"
                await session.commit()
    return True


async def preparation_job_loop(app):
    while True:
        try:
            processed = await process_next_preparation_job(app)
            if not processed:
                await asyncio.sleep(2)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Falha no processador de preparações")
            await asyncio.sleep(5)


@router.get("/{identifier}")
async def detail_preparation(identifier: UUID, session: Session, owner_id: Owner):
    return describe(await owned_preparation(identifier, session, owner_id))


@router.get("/{identifier}/original")
async def original_file(identifier: UUID, session: Session, owner_id: Owner):
    value = await owned_preparation(identifier, session, owner_id, require_assets=True)
    asset = await session.get(PreparationAsset, (identifier, "original"))
    if asset is None:
        raise HTTPException(410, "O original já não está disponível.")
    name = quote(value.provenance["filename"], safe="")
    return Response(
        asset.content,
        media_type=(
            "text/tab-separated-values; charset=utf-8"
            if value.provenance["filename"].lower().endswith(".tsv")
            else "text/csv; charset=utf-8"
        ),
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{name}",
            "Cache-Control": "private, no-store",
        },
    )


@router.delete("/{identifier}", status_code=204)
async def delete_preparation(identifier: UUID, session: Session, owner_id: Owner):
    value = await owned_preparation(identifier, session, owner_id)
    await session.delete(value)
    await session.commit()
    return Response(status_code=204)


async def cleaning_result(identifier, plan, request, session, owner_id):
    value = await owned_preparation(identifier, session, owner_id, require_assets=True)
    asset = await session.get(PreparationAsset, (identifier, "original"))
    if asset is None:
        raise HTTPException(410, "O original já não está disponível.")
    if hashlib.sha256(asset.content).hexdigest() != value.provenance["sha256"]:
        raise HTTPException(409, "A integridade do original não foi confirmada.")
    content, report, lineage = await run_in_threadpool(
        clean_csv,
        asset.content,
        value.parameters["separator"],
        plan,
        request.app.state.settings.max_upload_bytes,
    )
    return value, content, report, lineage


@router.post("/{identifier}/cleaning/preview")
async def preview_cleaning(
    identifier: UUID, plan: CleaningPlan, request: Request, session: Session, owner_id: Owner
):
    async with preparation_slot(request):
        value, _, report, _ = await cleaning_result(identifier, plan, request, session, owner_id)
        return {
            "plan": plan.model_dump(),
            "report": report,
            "original_sha256": value.provenance["sha256"],
            "revision": value.provenance.get("cleaning_revision", 0),
        }


@router.post("/{identifier}/cleaning/confirm")
async def confirm_cleaning(
    identifier: UUID,
    payload: CleaningConfirmation,
    request: Request,
    session: Session,
    owner_id: Owner,
):
    async with preparation_slot(request):
        value, content, report, lineage = await cleaning_result(
            identifier, payload.plan, request, session, owner_id
        )
        if report["result_sha256"] != payload.expected_sha256:
            raise HTTPException(
                409, "O resultado não coincide com a pré-visualização. Reveja o plano."
            )
        if not report["result_rows"]:
            raise HTTPException(422, "Não ficaram linhas após a limpeza. Reveja as opções.")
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
            raise HTTPException(410, "A preparação expirou durante a operação.")
        if value.provenance.get("cleaning_revision", 0) != payload.expected_revision:
            raise HTTPException(409, "A limpeza foi alterada noutra aba. Atualize a preparação.")
        await session.execute(
            delete(PreparationAsset).where(
                PreparationAsset.preparation_id == identifier, PreparationAsset.kind != "original"
            )
        )
        lineage_bytes = json.dumps(lineage, separators=(",", ":")).encode()
        total = await session.scalar(
            select(func.coalesce(func.sum(func.octet_length(PreparationAsset.content)), 0))
        )
        if total + len(content) + len(lineage_bytes) > MAX_STORAGE:
            raise HTTPException(503, "O armazenamento temporário atingiu o limite.")
        session.add_all(
            [
                PreparationAsset(preparation_id=identifier, kind="cleaned", content=content),
                PreparationAsset(preparation_id=identifier, kind="lineage", content=lineage_bytes),
            ]
        )
        value.provenance = {
            key: item
            for key, item in value.provenance.items()
            if key not in ("split_report", "split_revision")
        }
        value.completed_at = None
        value.parameters = {
            "separator": value.parameters["separator"],
            "encoding": value.parameters["encoding"],
            "cleaning": payload.plan.model_dump(),
        }
        summary = {key: item for key, item in report.items() if key != "profile"}
        value.provenance = {
            **value.provenance,
            "cleaning_revision": payload.expected_revision + 1,
            "cleaned_profile": report["profile"],
            "cleaning_report": summary,
        }
        value.status = "profiled"
        await session.commit()
        return describe(value)


@router.post("/{identifier}/split")
async def prepare_split(
    identifier: UUID, payload: SplitPlan, request: Request, session: Session, owner_id: Owner
):
    async with preparation_slot(request):
        value = await owned_preparation(identifier, session, owner_id, require_assets=True)
        original = await session.get(PreparationAsset, (identifier, "original"))
        cleaned = await session.get(PreparationAsset, (identifier, "cleaned"))
        lineage_asset = await session.get(PreparationAsset, (identifier, "lineage"))
        if original is None or cleaned is None or lineage_asset is None:
            raise HTTPException(422, "Confirme primeiro a limpeza dos dados.")
        lineage = json.loads(lineage_asset.content)
        header, rows = parse_csv(original.content, value.parameters["separator"])
        if payload.target not in header:
            raise HTTPException(422, "A coluna alvo não existe no original.")
        target_position = header.index(payload.target)
        if any(not rows[i][target_position] for i in lineage):
            raise HTTPException(
                422, "O alvo tinha vazios no original. Retire essas linhas; não preencha rótulos."
            )
        try:
            assets, report, membership = await run_in_threadpool(
                split_csv,
                cleaned.content,
                lineage,
                payload,
                request.app.state.settings.max_upload_bytes,
            )
        except (OverflowError, statistics.StatisticsError) as exc:
            raise HTTPException(422, "Estatísticas fora dos limites numéricos suportados.") from exc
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
            raise HTTPException(410, "A preparação expirou durante a divisão.")
        if (
            value.provenance.get("cleaning_revision", 0) != payload.expected_cleaning_revision
            or value.provenance.get("split_revision", 0) != payload.expected_split_revision
        ):
            raise HTTPException(409, "A preparação foi alterada. Atualize antes de dividir.")
        await session.execute(
            delete(PreparationAsset).where(
                PreparationAsset.preparation_id == identifier,
                PreparationAsset.kind.in_(["train", "validation", "test", "split_lineage"]),
            )
        )
        assets["split_lineage"] = json.dumps(membership, separators=(",", ":")).encode()
        total = await session.scalar(
            select(func.coalesce(func.sum(func.octet_length(PreparationAsset.content)), 0))
        )
        if total + sum(len(v) for v in assets.values()) > MAX_STORAGE:
            raise HTTPException(503, "O armazenamento temporário atingiu o limite.")
        for kind, content in assets.items():
            session.add(PreparationAsset(preparation_id=identifier, kind=kind, content=content))
        value.parameters = {**value.parameters, "split": payload.model_dump()}
        value.provenance = {
            **value.provenance,
            "split_revision": payload.expected_split_revision + 1,
            "split_report": report,
        }
        value.status = "completed"
        value.completed_at = datetime.now(UTC)
        await session.commit()
        return describe(value)
