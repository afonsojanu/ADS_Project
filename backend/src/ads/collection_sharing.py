from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from ads.collections import Session, item_snapshot, owned
from ads.identity import account_for_request, require_app_request
from ads.models import (
    Account,
    Collection,
    CollectionItem,
    CollectionMembership,
    Dataset,
    SearchHistory,
)

router = APIRouter(tags=["Partilha de coleções"])


class Invite(BaseModel):
    model_config = ConfigDict(extra="forbid")
    account_id: UUID
    username: str = Field(min_length=3, max_length=30, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,29}$")


async def require_account(request: Request, session: Session):
    account = await account_for_request(request, session)
    if account is None:
        raise HTTPException(401, "Entre na sua conta para consultar coleções partilhadas.")
    return account


@router.get("/api/collections/{identifier}/members")
async def list_members(identifier: UUID, request: Request, session: Session):
    account = await require_account(request, session)
    await owned(session, identifier, account.owner_id)
    rows = (
        await session.execute(
            select(Account, CollectionMembership)
            .join(CollectionMembership, CollectionMembership.account_id == Account.id)
            .where(CollectionMembership.collection_id == identifier)
            .order_by(CollectionMembership.created_at)
        )
    ).all()
    return [
        {
            "account_id": str(member.id),
            "name": member.name,
            "username": member.username,
            "role": link.role,
        }
        for member, link in rows
    ]


@router.get("/api/collections/{identifier}/members/lookup")
async def lookup_member(identifier: UUID, username: str, request: Request, session: Session):
    account = await require_account(request, session)
    await owned(session, identifier, account.owner_id)
    target = await session.scalar(
        select(Account).where(func.lower(Account.username) == username.strip().lower())
    )
    if target is None:
        raise HTTPException(404, "Não existe uma conta com esse nome de utilizador.")
    return {"account_id": str(target.id), "name": target.name, "username": target.username}


@router.post("/api/collections/{identifier}/members", status_code=201)
async def add_member(identifier: UUID, payload: Invite, request: Request, session: Session):
    require_app_request(request)
    account = await require_account(request, session)
    await owned(session, identifier, account.owner_id, lock=True)
    target = await session.scalar(
        select(Account).where(func.lower(Account.username) == payload.username.lower())
    )
    if target is None or target.id != payload.account_id:
        raise HTTPException(404, "Não existe uma conta com esse nome de utilizador.")
    if target.id == account.id:
        raise HTTPException(422, "A sua conta já é proprietária desta coleção.")
    count = await session.scalar(
        select(func.count())
        .select_from(CollectionMembership)
        .where(CollectionMembership.collection_id == identifier)
    )
    if count >= 20:
        raise HTTPException(409, "Esta coleção já tem 20 pessoas convidadas.")
    await session.execute(
        insert(CollectionMembership)
        .values(collection_id=identifier, account_id=target.id, role="viewer")
        .on_conflict_do_nothing()
    )
    await session.commit()
    return {
        "account_id": str(target.id),
        "name": target.name,
        "username": target.username,
        "role": "viewer",
    }


@router.delete("/api/collections/{identifier}/members/{account_id}", status_code=204)
async def remove_member(identifier: UUID, account_id: UUID, request: Request, session: Session):
    require_app_request(request)
    account = await require_account(request, session)
    await owned(session, identifier, account.owner_id, lock=True)
    await session.execute(
        delete(CollectionMembership).where(
            CollectionMembership.collection_id == identifier,
            CollectionMembership.account_id == account_id,
        )
    )
    await session.commit()
    return Response(status_code=204)


@router.get("/api/shared-collections")
async def shared_collections(request: Request, session: Session):
    account = await require_account(request, session)
    rows = (
        await session.scalars(
            select(Collection)
            .join(CollectionMembership)
            .where(CollectionMembership.account_id == account.id)
            .order_by(Collection.updated_at.desc())
        )
    ).all()
    return [
        {
            "id": str(value.id),
            "name": value.name,
            "description": value.description or "",
            "updated_at": value.updated_at,
        }
        for value in rows
    ]


@router.get("/api/shared-collections/{identifier}")
async def shared_collection(identifier: UUID, request: Request, session: Session):
    account = await require_account(request, session)
    collection = await session.scalar(
        select(Collection)
        .join(CollectionMembership)
        .where(Collection.id == identifier, CollectionMembership.account_id == account.id)
    )
    if collection is None:
        raise HTTPException(404, "Coleção partilhada não encontrada.")
    rows = (
        await session.execute(
            select(Dataset, CollectionItem)
            .join(CollectionItem)
            .where(CollectionItem.collection_id == identifier)
            .order_by(CollectionItem.created_at)
        )
    ).all()
    searches = (
        await session.scalars(
            select(SearchHistory)
            .where(SearchHistory.collection_id == identifier)
            .order_by(SearchHistory.created_at.desc())
            .limit(30)
        )
    ).all()
    return {
        "id": str(collection.id),
        "name": collection.name,
        "description": collection.description or "",
        "items": [
            {
                "dataset": await item_snapshot(session, dataset, item),
                "note": item.note,
                "tags": item.tags or [],
                "decision": item.decision,
                "decision_reason": item.decision_reason,
            }
            for dataset, item in rows
        ],
        "searches": [
            {"created_at": value.created_at, "snapshot": value.snapshot} for value in searches
        ],
        "access": "viewer",
    }
