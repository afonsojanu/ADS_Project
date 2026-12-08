import gzip
import hashlib
import json
import re
import secrets
import zlib
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from sqlalchemy import String, case, cast, delete, func, or_, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from ads.connectors.base import SourceDataset
from ads.connectors.openaire import map_dataset as map_openaire
from ads.connectors.zenodo import map_dataset as map_zenodo
from ads.database import session_factory
from ads.discovery import Dataset as DatasetResponse
from ads.discovery import SourceStatus, aggregate
from ads.identity import AUTH_COOKIE, account_for_request, owner_still_valid
from ads.models import (
    AnonymousSession,
    Collection,
    CollectionItem,
    CollectionItemRevision,
    Dataset,
    Preparation,
    SearchHistory,
    SourceReference,
)

COOKIE = "ads_session"


async def db_session(request: Request):
    async with session_factory(request.app.state.engine)() as session:
        yield session


async def owner(
    request: Request, response: Response, session: Annotated[AsyncSession, Depends(db_session)]
) -> str:
    if request.method not in ("GET", "HEAD") and request.headers.get("x-ads-request") != "1":
        raise HTTPException(403, "O pedido deve ser enviado pela aplicação.")
    if request.cookies.get(AUTH_COOKIE):
        account = await account_for_request(request, session)
        if account is None:
            raise HTTPException(401, "A sessão da conta expirou. Entre novamente.")
        return account.owner_id
    token = request.cookies.get(COOKIE)
    now = datetime.now(UTC)
    if token is None:
        if request.method in ("GET", "HEAD"):
            return ""
        client = request.client.host if request.client else "local"
        if not request.app.state.session_admission.allow(client):
            raise HTTPException(
                429,
                "Demasiadas sessões novas. Reutilize a sessão atual ou tente mais tarde.",
                headers={"Retry-After": "3600"},
            )
        await session.execute(text("SELECT pg_advisory_xact_lock(220019)"))
        expired = select(AnonymousSession.token_hash).where(AnonymousSession.expires_at <= now)
        await session.execute(delete(Collection).where(Collection.owner_id.in_(expired)))
        await session.execute(delete(AnonymousSession).where(AnonymousSession.expires_at <= now))
        count = await session.scalar(select(func.count()).select_from(AnonymousSession))
        if count >= request.app.state.settings.max_anonymous_sessions:
            raise HTTPException(
                503,
                "O limite de sessões foi atingido. Tente mais tarde.",
                headers={"Retry-After": "60"},
            )
        token = secrets.token_urlsafe(32)
        identifier = hashlib.sha256(token.encode()).hexdigest()
        session.add(AnonymousSession(token_hash=identifier, expires_at=now + timedelta(days=30)))
        await session.commit()
        request.state.new_session_token = token
    else:
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
            raise HTTPException(401, "A sessão não é válida. Abra novamente a aplicação.")
        identifier = hashlib.sha256(token.encode()).hexdigest()
        stored = await session.get(AnonymousSession, identifier)
        if stored is None or stored.expires_at <= now:
            raise HTTPException(
                401, "A sessão expirou. Limpe o cookie da aplicação para iniciar outra sessão."
            )
    return identifier


Owner = Annotated[str, Depends(owner)]
Session = Annotated[AsyncSession, Depends(db_session)]


class CollectionName(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=256)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def trim_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Empty name")
        return value

    @field_validator("description")
    @classmethod
    def trim_description(cls, value):
        return value.strip() if value is not None else None


class ItemAnnotation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str | None = Field(default=None, max_length=5000)
    tags: list[str] = Field(default_factory=list, max_length=12)
    decision: Literal["review", "candidate", "excluded"] = "review"
    decision_reason: str | None = Field(default=None, max_length=2000)

    @field_validator("note")
    @classmethod
    def trim_note(cls, value):
        return value.strip() or None if value is not None else None

    @field_validator("decision_reason")
    @classmethod
    def trim_decision_reason(cls, value):
        return value.strip() or None if value is not None else None

    @model_validator(mode="after")
    def require_reason_for_exclusion(self):
        if self.decision == "excluded" and not self.decision_reason:
            raise ValueError("An excluded reference requires a reason")
        return self

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, values):
        cleaned = [value.strip() for value in values]
        if any(not value or len(value) > 32 for value in cleaned):
            raise ValueError("Invalid tag")
        if len({value.casefold() for value in cleaned}) != len(cleaned):
            raise ValueError("Duplicate tag")
        return cleaned


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: Literal["openaire", "zenodo"]
    external_id: str = Field(min_length=1, max_length=512)

    @field_validator("external_id")
    @classmethod
    def trim_id(cls, value):
        if value != value.strip() or any(ord(c) < 32 for c in value):
            raise ValueError("Invalid identifier")
        return value


class CollectionResponse(BaseModel):
    id: UUID
    name: str
    description: str = ""
    created_at: datetime
    updated_at: datetime
    item_count: int


class CollectionDetail(CollectionResponse):
    items: list[DatasetResponse]
    item_annotations: dict[str, ItemAnnotation] = Field(default_factory=dict)
    metadata_scope: str = "Metadados guardados; não são uma consulta atual às fontes."


class ArchiveSource(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: Literal["openaire", "zenodo"]
    external_id: str = Field(min_length=1, max_length=512)
    raw: dict

    @model_validator(mode="after")
    def matching_identity(self):
        try:
            mapped = (map_zenodo if self.source == "zenodo" else map_openaire)(self.raw)
        except (KeyError, TypeError, ValueError, AttributeError) as exc:
            raise ValueError("Invalid source metadata") from exc
        if mapped.source != self.source or mapped.external_id != self.external_id:
            raise ValueError("Source metadata does not match the identifier")
        return self


class ArchiveItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(max_length=2000)
    doi: str | None = Field(default=None, max_length=512)
    version: str | None = Field(default=None, max_length=256)
    description: str | None = Field(default=None, max_length=50_000)
    authors: list[str] = Field(default_factory=list, max_length=100)
    subjects: list[str] = Field(default_factory=list, max_length=100)
    annotation: ItemAnnotation = Field(default_factory=ItemAnnotation)
    sources: list[ArchiveSource] = Field(min_length=1, max_length=4)
    history: list["ArchiveRevision"] = Field(default_factory=list, max_length=100)


class ArchiveRevision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    created_at: datetime
    before: ItemAnnotation
    after: ItemAnnotation


class ArchiveCriteria(BaseModel):
    model_config = ConfigDict(extra="forbid")
    q: str = Field(min_length=1, max_length=200)
    source: Literal["all", "openaire", "zenodo"]
    page: int = Field(ge=1, le=10000)
    page_size: int = Field(ge=1, le=50)
    subject: str = Field(default="", max_length=200)
    license: str = Field(default="", max_length=100)
    access: str = Field(default="", max_length=100)
    format: str = Field(default="", max_length=100)
    sort: str = Field(default="relevance", max_length=30)


class ArchiveIndexReference(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: Literal["openaire", "zenodo"]
    external_id: str = Field(min_length=1, max_length=512)
    url: str | None = Field(default=None, max_length=2000)
    license: str | None = Field(default=None, max_length=512)
    access: str | None = Field(default=None, max_length=100)
    formats: list[str] = Field(default_factory=list, max_length=20)


class ArchiveIndexItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=512)
    title: str = Field(max_length=500)
    doi: str | None = Field(default=None, max_length=512)
    version: str | None = Field(default=None, max_length=256)
    license: str | None = Field(default=None, max_length=512)
    access: str | None = Field(default=None, max_length=100)
    references: list[ArchiveIndexReference] = Field(max_length=4)


class DescriptionRefinement(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: str = Field(min_length=1, max_length=200)
    mode: Literal["all", "any"]
    visible_ids: list[Annotated[str, Field(min_length=1, max_length=512)]] = Field(max_length=100)

    @field_validator("query")
    @classmethod
    def nonempty_query(cls, value: str):
        value = value.strip()
        if not value:
            raise ValueError("O filtro da descrição não pode estar vazio.")
        return value

    @model_validator(mode="after")
    def unique_ids(self):
        if len(self.visible_ids) != len(set(self.visible_ids)):
            raise ValueError("O refinamento contém identificadores repetidos.")
        return self


class ArchiveSearch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    schema_version: Literal[1]
    criteria: ArchiveCriteria
    queried_at: datetime
    sources: list[SourceStatus] = Field(max_length=2)
    complete: bool
    returned_count: int = Field(ge=0, le=100)
    scope: str = Field(max_length=500)
    index: list[ArchiveIndexItem] = Field(max_length=100)
    files_downloaded: Literal[False]
    refinement: DescriptionRefinement | None = None

    @model_validator(mode="after")
    def refinement_in_index(self):
        if self.refinement:
            selected = set(self.refinement.visible_ids)
            if self.refinement.visible_ids != [
                entry.id for entry in self.index if entry.id in selected
            ]:
                raise ValueError("O refinamento não corresponde à ordem do índice.")
        return self


class CollectionArchive(BaseModel):
    model_config = ConfigDict(extra="forbid")
    format: Literal["ads-collection-v1"]
    name: str = Field(min_length=1, max_length=256)
    description: str | None = Field(default=None, max_length=2000)
    items: list[ArchiveItem] = Field(max_length=100)
    searches: list[ArchiveSearch] = Field(max_length=30)


async def owned(
    session: AsyncSession, identifier: UUID, owner_id: str, lock: bool = False
) -> Collection:
    query = select(Collection).where(Collection.id == identifier, Collection.owner_id == owner_id)
    if lock:
        query = query.with_for_update()
    value = await session.scalar(query)
    if value is None:
        raise HTTPException(404, "Coleção não encontrada.")
    return value


async def describe(session: AsyncSession, collection: Collection) -> CollectionResponse:
    count = await session.scalar(
        select(func.count())
        .select_from(CollectionItem)
        .where(CollectionItem.collection_id == collection.id)
    )
    return CollectionResponse(
        id=collection.id,
        name=collection.name,
        description=collection.description or "",
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        item_count=count,
    )


def snapshot_from_references(dataset: Dataset, refs: list[SourceReference]) -> DatasetResponse:
    sources = []
    for ref in refs:
        try:
            mapper = map_zenodo if ref.source == "zenodo" else map_openaire
            sources.append(mapper(ref.original_metadata))
        except (KeyError, TypeError, ValueError, AttributeError):
            sources.append(
                SourceDataset(
                    source=ref.source,
                    external_id=ref.external_id,
                    title=dataset.title,
                    raw=ref.original_metadata,
                )
            )
    grouped = aggregate(sources)
    if len(grouped) == 1:
        return grouped[0].model_copy(update={"id": str(dataset.id)})
    return DatasetResponse(
        id=str(dataset.id),
        title=dataset.title,
        description=dataset.description,
        doi=dataset.doi,
        version=dataset.version,
        authors=dataset.authors,
        subjects=dataset.subjects,
        license=None,
        access=None,
        sources=sources,
        conflicts=["identity"],
    )


async def snapshot(session: AsyncSession, dataset: Dataset) -> DatasetResponse:
    refs = (
        await session.scalars(
            select(SourceReference)
            .where(SourceReference.dataset_id == dataset.id)
            .order_by(SourceReference.source, SourceReference.external_id)
        )
    ).all()
    return snapshot_from_references(dataset, refs)


async def item_snapshot(
    session: AsyncSession,
    dataset: Dataset,
    item: CollectionItem,
    references: dict[UUID, list[SourceReference]] | None = None,
) -> DatasetResponse:
    if item.metadata_override:
        return DatasetResponse.model_validate(item.metadata_override["dataset"])
    if references is not None:
        return snapshot_from_references(dataset, references.get(dataset.id, []))
    return await snapshot(session, dataset)


async def references_for_rows(
    session: AsyncSession, rows: list[tuple[Dataset, CollectionItem]]
) -> dict[UUID, list[SourceReference]]:
    dataset_ids = [dataset.id for dataset, item in rows if not item.metadata_override]
    if not dataset_ids:
        return {}
    refs = (
        await session.scalars(
            select(SourceReference)
            .where(SourceReference.dataset_id.in_(dataset_ids))
            .order_by(SourceReference.source, SourceReference.external_id)
        )
    ).all()
    index: dict[UUID, list[SourceReference]] = {}
    for ref in refs:
        index.setdefault(ref.dataset_id, []).append(ref)
    return index


router = APIRouter(prefix="/api/collections", tags=["Coleções"])
dataset_router = APIRouter(prefix="/api/datasets", tags=["Datasets guardados"])
MAX_ARCHIVE_JSON = 256_000_000
MAX_ARCHIVE_GZIP = 160_000_000


@router.get("/preparable")
async def preparable_references(
    session: Session, owner_id: Owner, offset: int = Query(default=0, ge=0, le=5000)
):
    query = (
        select(Collection, CollectionItem, Dataset)
        .join(CollectionItem, CollectionItem.collection_id == Collection.id)
        .join(Dataset, Dataset.id == CollectionItem.dataset_id)
        .where(
            Collection.owner_id == owner_id,
            or_(
                select(SourceReference.id)
                .where(SourceReference.dataset_id == Dataset.id, SourceReference.source == "zenodo")
                .exists(),
                CollectionItem.metadata_override["dataset"]["sources"].contains(
                    [{"source": "zenodo"}]
                ),
            ),
        )
        .order_by(CollectionItem.created_at.desc(), Collection.id, Dataset.id)
        .offset(offset)
        .limit(51)
    )
    rows = (await session.execute(query)).all()
    items = []
    for collection, item, dataset in rows[:50]:
        current = await item_snapshot(session, dataset, item)
        for source in current.sources:
            if source.source != "zenodo" or source.access != "open":
                continue
            for file in source.distributions:
                name = str(file.get("name") or "") if isinstance(file, dict) else ""
                if (
                    name.lower().endswith((".csv", ".tsv"))
                    and file.get("download_url")
                    and file.get("access") not in {"closed", "restricted"}
                ):
                    items.append(
                        {
                            "collection_id": str(collection.id),
                            "collection_name": collection.name,
                            "dataset_id": str(dataset.id),
                            "title": current.title,
                            "record_id": source.external_id,
                            "filename": name,
                            "license": source.license,
                            "size_bytes": file.get("size_bytes"),
                        }
                    )
    return {"items": items, "has_more": len(rows) > 50, "next_offset": offset + 50}


@router.get("/library")
async def global_library(
    session: Session,
    owner_id: Owner,
    q: str = "",
    source: Literal["all", "zenodo", "openaire"] = "all",
    decision: Literal["all", "review", "candidate", "excluded"] = "all",
    license: str = "",
    access: Literal["all", "open", "restricted", "closed", "embargoed", "missing"] = "all",
    sort: Literal["recent", "title"] = "recent",
    offset: int = 0,
):
    display_title = case(
        (
            CollectionItem.metadata_override.is_not(None),
            CollectionItem.metadata_override["dataset"]["title"].astext,
        ),
        else_=Dataset.title,
    )
    display_doi = case(
        (
            CollectionItem.metadata_override.is_not(None),
            CollectionItem.metadata_override["dataset"]["doi"].astext,
        ),
        else_=Dataset.doi,
    )
    display_description = case(
        (
            CollectionItem.metadata_override.is_not(None),
            CollectionItem.metadata_override["dataset"]["description"].astext,
        ),
        else_=Dataset.description,
    )
    display_subjects = case(
        (
            CollectionItem.metadata_override.is_not(None),
            CollectionItem.metadata_override["dataset"]["subjects"],
        ),
        else_=Dataset.subjects,
    )
    display_license = case(
        (
            CollectionItem.metadata_override.is_not(None),
            CollectionItem.metadata_override["dataset"]["license"].astext,
        ),
        else_=Dataset.license,
    )
    display_access = case(
        (
            CollectionItem.metadata_override.is_not(None),
            CollectionItem.metadata_override["dataset"]["access"].astext,
        ),
        else_=Dataset.access,
    )
    term = q.strip()[:120]
    license_term = license.strip()[:100]
    if offset < 0 or offset > 5000:
        raise HTTPException(422, "Página da biblioteca inválida.")
    query = (
        select(Collection, CollectionItem, Dataset)
        .join(CollectionItem, CollectionItem.collection_id == Collection.id)
        .join(Dataset, Dataset.id == CollectionItem.dataset_id)
        .where(Collection.owner_id == owner_id)
    )
    if term:
        escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        query = query.where(
            or_(
                display_title.ilike(pattern, escape="\\"),
                display_doi.ilike(pattern, escape="\\"),
                display_description.ilike(pattern, escape="\\"),
                cast(display_subjects, String).ilike(pattern, escape="\\"),
                CollectionItem.note.ilike(pattern, escape="\\"),
                cast(CollectionItem.tags, String).ilike(pattern, escape="\\"),
            )
        )
    if source != "all":
        query = query.where(
            or_(
                select(SourceReference.id)
                .where(SourceReference.dataset_id == Dataset.id, SourceReference.source == source)
                .exists(),
                CollectionItem.metadata_override["dataset"]["sources"].contains(
                    [{"source": source}]
                ),
            )
        )
    if decision != "all":
        query = query.where(CollectionItem.decision == decision)
    if license_term:
        escaped = license_term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.where(display_license.ilike(f"%{escaped}%", escape="\\"))
    if access == "missing":
        query = query.where(or_(display_access.is_(None), display_access == ""))
    elif access != "all":
        query = query.where(func.lower(display_access) == access)
    if sort == "title":
        query = query.order_by(
            func.lower(display_title).asc().nulls_last(),
            CollectionItem.created_at.desc(),
            Collection.id,
            Dataset.id,
        )
    else:
        query = query.order_by(CollectionItem.created_at.desc(), Collection.id, Dataset.id)
    query = query.offset(offset).limit(51)
    rows = (await session.execute(query)).all()
    dataset_ids = {dataset.id for _, _, dataset in rows[:50]}
    references = (
        (
            await session.execute(
                select(SourceReference.dataset_id, SourceReference.source).where(
                    SourceReference.dataset_id.in_(dataset_ids)
                )
            )
        ).all()
        if dataset_ids
        else []
    )
    source_index: dict[UUID, set[str]] = {}
    for dataset_id, source_name in references:
        source_index.setdefault(dataset_id, set()).add(source_name)
    return {
        "items": [
            {
                "collection_id": str(collection.id),
                "collection_name": collection.name,
                "dataset_id": str(dataset.id),
                "title": (item.metadata_override or {})
                .get("dataset", {})
                .get("title", dataset.title),
                "doi": (item.metadata_override or {}).get("dataset", {}).get("doi", dataset.doi),
                "license": (item.metadata_override or {})
                .get("dataset", {})
                .get("license", dataset.license),
                "access": (item.metadata_override or {})
                .get("dataset", {})
                .get("access", dataset.access),
                "sources": sorted(
                    source_index.get(dataset.id, set())
                    | {
                        value.get("source")
                        for value in (item.metadata_override or {})
                        .get("dataset", {})
                        .get("sources", [])
                        if isinstance(value, dict) and isinstance(value.get("source"), str)
                    }
                ),
                "note": item.note,
                "tags": item.tags or [],
                "decision": item.decision,
                "saved_at": item.created_at,
            }
            for collection, item, dataset in rows[:50]
        ],
        "has_more": len(rows) > 50,
    }


@router.get("", response_model=list[CollectionResponse])
async def list_collections(session: Session, owner_id: Owner):
    values = (
        await session.scalars(
            select(Collection)
            .where(Collection.owner_id == owner_id)
            .order_by(Collection.created_at, Collection.id)
        )
    ).all()
    return [await describe(session, value) for value in values]


@router.post("", response_model=CollectionResponse, status_code=201)
async def create_collection(payload: CollectionName, session: Session, owner_id: Owner):
    key = int(owner_id[:16], 16)
    if key >= 2**63:
        key -= 2**64
    await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": key})
    count = await session.scalar(
        select(func.count()).select_from(Collection).where(Collection.owner_id == owner_id)
    )
    if count >= 50:
        raise HTTPException(409, "Esta sessão atingiu o limite de 50 coleções.")
    value = Collection(owner_id=owner_id, name=payload.name, description=payload.description)
    session.add(value)
    await session.flush()
    result = await describe(session, value)
    await session.commit()
    return result


@router.post("/import-gzip", response_model=CollectionResponse, status_code=201)
async def import_compressed_collection(request: Request, session: Session, owner_id: Owner):
    if request.headers.get("content-type", "").split(";", 1)[0] != "application/gzip":
        raise HTTPException(415, "Envie um arquivo GZIP.")
    content_length = request.headers.get("content-length", "0")
    if not content_length.isdecimal():
        raise HTTPException(422, "Tamanho do arquivo inválido.")
    if int(content_length) > MAX_ARCHIVE_GZIP:
        raise HTTPException(413, "O arquivo comprimido excede 160 MB.")
    chunks = []
    length = 0
    async for chunk in request.stream():
        length += len(chunk)
        if length > MAX_ARCHIVE_GZIP:
            raise HTTPException(413, "O arquivo comprimido excede 160 MB.")
        chunks.append(chunk)
    compressed = b"".join(chunks)
    try:
        decoder = zlib.decompressobj(wbits=31)
        plain = decoder.decompress(compressed, MAX_ARCHIVE_JSON + 1)
        if len(plain) > MAX_ARCHIVE_JSON:
            raise HTTPException(413, "O arquivo descomprimido excede 256 MB.")
        plain += decoder.flush(max(1, MAX_ARCHIVE_JSON + 1 - len(plain)))
        if not decoder.eof or decoder.unused_data or len(plain) > MAX_ARCHIVE_JSON:
            raise HTTPException(422, "O arquivo GZIP está incompleto ou contém dados adicionais.")
        payload = CollectionArchive.model_validate_json(plain)
    except (zlib.error, ValidationError, ValueError) as exc:
        raise HTTPException(422, "O arquivo comprimido é inválido.") from exc
    return await import_collection(payload, session, owner_id)


@router.post("/import", response_model=CollectionResponse, status_code=201)
async def import_collection(payload: CollectionArchive, session: Session, owner_id: Owner):
    if len(payload.model_dump_json().encode()) > MAX_ARCHIVE_JSON:
        raise HTTPException(413, "O arquivo excede 256 MB.")
    seen_sources = set()
    for item in payload.items:
        for source in item.sources:
            key = (source.source, source.external_id)
            if key in seen_sources or not isinstance(source.raw, dict):
                raise HTTPException(422, "O arquivo contém fontes repetidas ou inválidas.")
            seen_sources.add(key)
        if len(json.dumps(item.model_dump(mode="json"), ensure_ascii=False).encode()) > 120_000:
            raise HTTPException(413, "Uma referência do arquivo é demasiado grande.")
    for search in payload.searches:
        if len(search.model_dump_json().encode()) > 65_536:
            raise HTTPException(422, "O arquivo contém um índice de pesquisa inválido.")
    key = int(owner_id[:16], 16)
    if key >= 2**63:
        key -= 2**64
    await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": key})
    count = await session.scalar(
        select(func.count()).select_from(Collection).where(Collection.owner_id == owner_id)
    )
    if count >= 50:
        raise HTTPException(409, "Esta conta atingiu o limite de 50 coleções.")
    collection = Collection(
        owner_id=owner_id, name=payload.name.strip(), description=payload.description
    )
    session.add(collection)
    await session.flush()
    for archived in payload.items:
        dataset_id = uuid4()
        session.add(
            Dataset(
                id=dataset_id,
                title=archived.title,
                description=archived.description,
                doi=archived.doi,
                version=archived.version,
                authors=archived.authors,
                subjects=archived.subjects,
            )
        )
        await session.flush()
        sources = [
            (map_zenodo if source.source == "zenodo" else map_openaire)(source.raw)
            for source in archived.sources
        ]
        grouped = aggregate(sources)
        imported_snapshot = (
            grouped[0].model_copy(update={"id": str(dataset_id)})
            if len(grouped) == 1
            else DatasetResponse(
                id=str(dataset_id),
                title=archived.title,
                description=archived.description,
                doi=archived.doi,
                version=archived.version,
                authors=archived.authors,
                subjects=archived.subjects,
                license=None,
                access=None,
                sources=sources,
                conflicts=["identity"],
            )
        )
        annotation = archived.annotation
        session.add(
            CollectionItem(
                collection_id=collection.id,
                dataset_id=dataset_id,
                note=annotation.note,
                tags=annotation.tags,
                decision=annotation.decision,
                decision_reason=annotation.decision_reason,
                metadata_override={
                    "dataset": imported_snapshot.model_dump(mode="json"),
                    "imported_at": datetime.now(UTC).isoformat(),
                },
            )
        )
        await session.flush()
        for revision in archived.history:
            session.add(
                CollectionItemRevision(
                    collection_id=collection.id,
                    dataset_id=dataset_id,
                    actor_owner_id=owner_id,
                    before=revision.before.model_dump(),
                    after=revision.after.model_dump(),
                    created_at=revision.created_at,
                )
            )
    for search in payload.searches:
        snapshot_value = search.model_dump(mode="json", exclude_none=True)
        snapshot_value["index"] = [
            item.model_dump(mode="json", exclude_unset=True) for item in search.index
        ]
        digest = hashlib.sha256(json.dumps(snapshot_value, sort_keys=True).encode()).hexdigest()
        session.add(
            SearchHistory(
                collection_id=collection.id, snapshot=snapshot_value, receipt_digest=digest
            )
        )
    await session.flush()
    result = await describe(session, collection)
    await session.commit()
    return result


@router.get("/{identifier}", response_model=CollectionDetail)
async def detail_collection(identifier: UUID, session: Session, owner_id: Owner):
    value = await owned(session, identifier, owner_id)
    rows = (
        await session.execute(
            select(Dataset, CollectionItem)
            .join(CollectionItem)
            .where(CollectionItem.collection_id == value.id)
            .order_by(CollectionItem.created_at, Dataset.id)
        )
    ).all()
    data = await describe(session, value)
    references = await references_for_rows(session, rows)
    return CollectionDetail(
        **data.model_dump(),
        items=[await item_snapshot(session, dataset, item, references) for dataset, item in rows],
        item_annotations={
            str(dataset.id): ItemAnnotation(
                note=item.note,
                tags=item.tags or [],
                decision=item.decision,
                decision_reason=item.decision_reason,
            )
            for dataset, item in rows
        },
        metadata_scope=(
            "Algumas referências foram importadas de um arquivo; "
            "confirme-as na origem antes da preparação."
            if any(item.metadata_override for _, item in rows)
            else "Metadados guardados; não são uma consulta atual às fontes."
        ),
    )


@router.get("/{identifier}/archive")
async def export_collection(
    identifier: UUID, session: Session, owner_id: Owner, compressed: bool = False
):
    collection = await owned(session, identifier, owner_id)
    rows = (
        await session.execute(
            select(Dataset, CollectionItem)
            .join(CollectionItem)
            .where(CollectionItem.collection_id == identifier)
            .order_by(CollectionItem.created_at)
        )
    ).all()
    references = await references_for_rows(session, rows)
    dataset_ids = [dataset.id for dataset, _ in rows]
    revision_rank = (
        func.row_number()
        .over(
            partition_by=CollectionItemRevision.dataset_id,
            order_by=(
                CollectionItemRevision.created_at.desc(),
                CollectionItemRevision.id.desc(),
            ),
        )
        .label("rank")
    )
    ranked_revisions = (
        select(CollectionItemRevision.id.label("revision_id"), revision_rank)
        .where(
            CollectionItemRevision.collection_id == identifier,
            CollectionItemRevision.dataset_id.in_(dataset_ids),
        )
        .subquery()
    )
    all_revisions = (
        await session.scalars(
            select(CollectionItemRevision)
            .join(ranked_revisions, ranked_revisions.c.revision_id == CollectionItemRevision.id)
            .where(ranked_revisions.c.rank <= 100)
            .order_by(
                CollectionItemRevision.dataset_id,
                CollectionItemRevision.created_at.desc(),
                CollectionItemRevision.id.desc(),
            )
        )
    ).all()
    revisions_by_dataset: dict[UUID, list[CollectionItemRevision]] = {}
    for revision in all_revisions:
        revisions_by_dataset.setdefault(revision.dataset_id, []).append(revision)
    items = []
    for dataset, item in rows:
        value = await item_snapshot(session, dataset, item, references)
        revisions = revisions_by_dataset.get(dataset.id, [])
        items.append(
            {
                "title": value.title or "",
                "doi": value.doi,
                "version": value.version,
                "description": value.description,
                "authors": value.authors,
                "subjects": value.subjects,
                "annotation": ItemAnnotation(
                    note=item.note,
                    tags=item.tags or [],
                    decision=item.decision,
                    decision_reason=item.decision_reason,
                ).model_dump(),
                "sources": [
                    {
                        "source": source.source,
                        "external_id": source.external_id,
                        "raw": source.raw,
                    }
                    for source in value.sources
                ],
                "history": [
                    {
                        "created_at": revision.created_at.isoformat(),
                        "before": revision.before,
                        "after": revision.after,
                    }
                    for revision in reversed(revisions)
                ],
            }
        )
    searches = (
        await session.scalars(
            select(SearchHistory)
            .where(SearchHistory.collection_id == identifier)
            .order_by(SearchHistory.created_at)
        )
    ).all()
    archive = {
        "format": "ads-collection-v1",
        "name": collection.name,
        "description": collection.description,
        "items": items,
        "searches": [row.snapshot for row in searches],
    }
    payload = json.dumps(archive, ensure_ascii=False).encode()
    if len(payload) > MAX_ARCHIVE_JSON:
        raise HTTPException(413, "O arquivo excede 256 MB.")
    if compressed:
        blob = gzip.compress(payload, compresslevel=6)
        if len(blob) > MAX_ARCHIVE_GZIP:
            raise HTTPException(413, "O arquivo comprimido excede 160 MB.")
        return Response(
            blob,
            media_type="application/gzip",
            headers={"Content-Disposition": 'attachment; filename="ads-colecao.json.gz"'},
        )
    return archive


@router.get("/{identifier}/dossier")
async def research_dossier(identifier: UUID, session: Session, owner_id: Owner):
    collection = await owned(session, identifier, owner_id)
    detail = await detail_collection(identifier, session, owner_id)
    searches = (
        await session.scalars(
            select(SearchHistory)
            .where(SearchHistory.collection_id == identifier)
            .order_by(SearchHistory.created_at, SearchHistory.id)
        )
    ).all()
    preparations = (
        await session.scalars(
            select(Preparation)
            .where(Preparation.collection_id == identifier, Preparation.owner_id == owner_id)
            .order_by(Preparation.created_at, Preparation.id)
        )
    ).all()
    return {
        "generated_at": datetime.now(UTC),
        "scope": (
            "Dossiê de metadados e decisões. As pesquisas guardam apenas a página devolvida; "
            "ficheiros e amostras não estão incluídos."
        ),
        "collection": {
            "id": str(collection.id),
            "name": collection.name,
            "objective": collection.description,
            "created_at": collection.created_at,
            "updated_at": collection.updated_at,
        },
        "searches": [
            {"id": str(value.id), "created_at": value.created_at, "snapshot": value.snapshot}
            for value in searches
        ],
        "references": [
            {
                "id": item.id,
                "title": item.title,
                "doi": item.doi,
                "version": item.version,
                "sources": [
                    {
                        "source": ref.source,
                        "external_id": ref.external_id,
                        "license": ref.license,
                        "access": ref.access,
                        "landing_urls": ref.landing_urls,
                    }
                    for ref in item.sources
                ],
                "decision": detail.item_annotations.get(item.id, ItemAnnotation()).model_dump(),
            }
            for item in detail.items
        ],
        "preparations": [
            {
                "id": str(value.id),
                "created_at": value.created_at,
                "status": value.status,
                "filename": value.provenance.get("filename"),
                "origin": value.provenance.get("origin"),
                "sha256": value.provenance.get("sha256"),
                "doi": value.provenance.get("doi"),
                "license": value.provenance.get("license"),
                "research_context": value.provenance.get("research_context"),
                "row_count": (value.provenance.get("profile") or {}).get("row_count"),
                "column_count": (value.provenance.get("profile") or {}).get("column_count"),
                "cleaning_revision": value.provenance.get("cleaning_revision"),
                "split_revision": value.provenance.get("split_revision"),
            }
            for value in preparations
        ],
    }


@router.patch("/{identifier}", response_model=CollectionResponse)
async def rename_collection(
    identifier: UUID, payload: CollectionName, session: Session, owner_id: Owner
):
    value = await owned(session, identifier, owner_id, lock=True)
    value.name = payload.name
    if payload.description is not None:
        value.description = payload.description
    value.updated_at = datetime.now(UTC)
    await session.flush()
    result = await describe(session, value)
    await session.commit()
    return result


@router.delete("/{identifier}", status_code=204)
async def delete_collection(identifier: UUID, session: Session, owner_id: Owner):
    value = await owned(session, identifier, owner_id, lock=True)
    await session.delete(value)
    await session.commit()
    return Response(status_code=204)


@router.patch("/{identifier}/items/{dataset_id}", response_model=ItemAnnotation)
async def annotate_item(
    identifier: UUID,
    dataset_id: UUID,
    payload: ItemAnnotation,
    session: Session,
    owner_id: Owner,
):
    collection = await owned(session, identifier, owner_id, lock=True)
    item = await session.get(CollectionItem, (identifier, dataset_id))
    if item is None:
        raise HTTPException(404, "Referência não encontrada na coleção.")
    before = ItemAnnotation(
        note=item.note,
        tags=list(item.tags or []),
        decision=item.decision,
        decision_reason=item.decision_reason,
    ).model_dump()
    changed = payload.model_fields_set
    if "note" in changed:
        item.note = payload.note
    if "tags" in changed:
        item.tags = payload.tags
    if "decision" in changed:
        item.decision = payload.decision
    if "decision_reason" in changed:
        item.decision_reason = payload.decision_reason
    elif "decision" in changed:
        item.decision_reason = None
    after = ItemAnnotation(
        note=item.note,
        tags=list(item.tags or []),
        decision=item.decision,
        decision_reason=item.decision_reason,
    ).model_dump()
    if after != before:
        session.add(
            CollectionItemRevision(
                collection_id=identifier,
                dataset_id=dataset_id,
                actor_owner_id=owner_id,
                before=before,
                after=after,
                created_at=datetime.now(UTC),
            )
        )
    collection.updated_at = datetime.now(UTC)
    await session.commit()
    return ItemAnnotation.model_validate(after)


@router.get("/{identifier}/items/{dataset_id}/history")
async def item_history(identifier: UUID, dataset_id: UUID, session: Session, owner_id: Owner):
    await owned(session, identifier, owner_id)
    if await session.get(CollectionItem, (identifier, dataset_id)) is None:
        raise HTTPException(404, "Referência não encontrada na coleção.")
    rows = (
        await session.scalars(
            select(CollectionItemRevision)
            .where(
                CollectionItemRevision.collection_id == identifier,
                CollectionItemRevision.dataset_id == dataset_id,
            )
            .order_by(CollectionItemRevision.created_at.desc(), CollectionItemRevision.id.desc())
            .limit(100)
        )
    ).all()
    return [
        {
            "id": str(value.id),
            "created_at": value.created_at,
            "before": value.before,
            "after": value.after,
        }
        for value in rows
    ]


@router.post("/{identifier}/items", response_model=CollectionDetail)
async def select_dataset(
    identifier: UUID, payload: Selection, request: Request, session: Session, owner_id: Owner
):
    collection = await owned(session, identifier, owner_id, lock=True)
    existing = await session.scalar(
        select(SourceReference).where(
            SourceReference.source == payload.source,
            SourceReference.external_id == payload.external_id,
        )
    )
    if existing and await session.get(CollectionItem, (identifier, existing.dataset_id)):
        return await detail_collection(identifier, session, owner_id)
    count = await session.scalar(
        select(func.count())
        .select_from(CollectionItem)
        .where(CollectionItem.collection_id == identifier)
    )
    if count >= 100:
        raise HTTPException(409, "Esta coleção atingiu o limite de 100 datasets.")
    external_id = payload.external_id
    if payload.source == "zenodo":
        if not re.fullmatch(r"[1-9][0-9]{0,19}", external_id):
            raise HTTPException(422, "Identificador Zenodo inválido.")
        external_id = int(external_id)
    record = await request.app.state.discovery.connectors[payload.source].detail(external_id)
    if not await owner_still_valid(request, session, owner_id):
        raise HTTPException(401, "A sessão expirou durante a consulta. Entre novamente.")
    item = aggregate([record])[0]
    if len(item.doi or "") > 512 or len(item.version or "") > 256:
        raise HTTPException(502, "A fonte devolveu identificadores demasiado longos.")
    dataset_id = existing.dataset_id if existing else UUID(item.id)
    await session.execute(
        insert(Dataset)
        .values(
            id=dataset_id,
            title=(item.title or "")[:2000],
            description=item.description,
            doi=item.doi,
            version=item.version,
            authors=item.authors,
            subjects=item.subjects,
            license=(item.license or "")[:512] or None,
            access=(item.access or "")[:128] or None,
        )
        .on_conflict_do_nothing(index_elements=[Dataset.id])
    )
    url = record.landing_urls[0] if record.landing_urls else ""
    statement = insert(SourceReference).values(
        dataset_id=dataset_id,
        source=record.source,
        external_id=record.external_id,
        url=url,
        original_metadata=record.raw,
    )
    await session.execute(statement.on_conflict_do_nothing(constraint="uq_source_external_id"))
    saved_id = await session.scalar(
        select(SourceReference.dataset_id).where(
            SourceReference.source == record.source,
            SourceReference.external_id == record.external_id,
        )
    )
    await session.execute(
        insert(CollectionItem)
        .values(collection_id=identifier, dataset_id=saved_id)
        .on_conflict_do_nothing()
    )
    collection.updated_at = datetime.now(UTC)
    await session.flush()
    result = await detail_collection(identifier, session, owner_id)
    await session.commit()
    return result


@router.delete("/{identifier}/items/{dataset_id}", status_code=204)
async def remove_dataset(identifier: UUID, dataset_id: UUID, session: Session, owner_id: Owner):
    collection = await owned(session, identifier, owner_id, lock=True)
    await session.execute(
        delete(CollectionItem).where(
            CollectionItem.collection_id == identifier, CollectionItem.dataset_id == dataset_id
        )
    )
    collection.updated_at = datetime.now(UTC)
    await session.commit()
    return Response(status_code=204)


@dataset_router.get("/{identifier}", response_model=DatasetResponse)
async def saved_dataset(identifier: UUID, session: Session, owner_id: Owner):
    row = (
        await session.execute(
            select(Dataset, CollectionItem)
            .join(CollectionItem)
            .join(Collection)
            .where(Dataset.id == identifier, Collection.owner_id == owner_id)
            .limit(1)
        )
    ).first()
    if row is None:
        raise HTTPException(404, "Dataset não encontrado nesta sessão.")
    return await item_snapshot(session, row[0], row[1])


@dataset_router.get("/{identifier}/relations")
async def saved_relations(identifier: UUID, session: Session, owner_id: Owner):
    dataset = await saved_dataset(identifier, session, owner_id)
    return {
        "dataset_id": dataset.id,
        "metadata_scope": "Relações declaradas nos metadados guardados.",
        "items": [
            {**relation, "source": source.source, "source_id": source.external_id}
            for source in dataset.sources
            for relation in source.relations
        ],
        "warnings": [
            {"source": source.source, "message": source.relations_warning}
            for source in dataset.sources
            if source.relations_warning
        ],
        "unsupported_sources": [
            source.source for source in dataset.sources if not source.relations_supported
        ],
    }
