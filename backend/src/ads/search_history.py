import hashlib
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select, text

from ads.collections import Owner, Session, owned
from ads.models import Collection, SearchHistory
from ads.search_receipts import read_receipt

router = APIRouter(prefix="/api/collections", tags=["Histórico de pesquisas"])


class SaveHistory(BaseModel):
    model_config = ConfigDict(extra="forbid")
    receipt: str = Field(min_length=65, max_length=90000)


def describe(value):
    return {"id": str(value.id), "created_at": value.created_at, "snapshot": value.snapshot}


@router.post("/{identifier}/searches", status_code=201)
async def save_history(
    identifier: UUID, payload: SaveHistory, request: Request, session: Session, owner_id: Owner
):
    await owned(session, identifier, owner_id, lock=True)
    snapshot = read_receipt(payload.receipt, request.app.state.discovery.history_key)
    digest = hashlib.sha256(payload.receipt.encode()).hexdigest()
    existing = await session.scalar(
        select(SearchHistory).where(
            SearchHistory.collection_id == identifier, SearchHistory.receipt_digest == digest
        )
    )
    if existing:
        return describe(existing)
    await session.execute(text("SELECT pg_advisory_xact_lock(220023)"))
    total = await session.scalar(select(func.count()).select_from(SearchHistory))
    count = await session.scalar(
        select(func.count())
        .select_from(SearchHistory)
        .where(SearchHistory.collection_id == identifier)
    )
    owner_count = await session.scalar(
        select(func.count())
        .select_from(SearchHistory)
        .join(Collection)
        .where(Collection.owner_id == owner_id)
    )
    if total >= 5000 or count >= 30 or owner_count >= 100:
        raise HTTPException(
            409,
            "Limite de histórico atingido. "
            "Exporte e retire pesquisas antigas antes de guardar outras.",
        )
    value = SearchHistory(collection_id=identifier, snapshot=snapshot, receipt_digest=digest)
    session.add(value)
    await session.commit()
    return describe(value)


@router.get("/{identifier}/searches")
async def list_history(
    identifier: UUID, session: Session, owner_id: Owner, offset: int = Query(default=0, ge=0)
):
    await owned(session, identifier, owner_id)
    values = (
        await session.scalars(
            select(SearchHistory)
            .where(SearchHistory.collection_id == identifier)
            .order_by(SearchHistory.created_at.desc(), SearchHistory.id.desc())
            .offset(offset)
            .limit(10)
        )
    ).all()
    return [describe(value) for value in values]


@router.delete("/{identifier}/searches/{history_id}", status_code=204)
async def delete_history(identifier: UUID, history_id: UUID, session: Session, owner_id: Owner):
    await owned(session, identifier, owner_id, lock=True)
    value = await session.scalar(
        select(SearchHistory).where(
            SearchHistory.id == history_id, SearchHistory.collection_id == identifier
        )
    )
    if value is None:
        raise HTTPException(404, "Pesquisa não encontrada nesta coleção.")
    await session.delete(value)
    await session.commit()
    return Response(status_code=204)
