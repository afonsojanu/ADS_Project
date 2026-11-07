import hashlib
import re
from datetime import UTC, datetime

from fastapi import HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ads.models import Account, AccountSession, AnonymousSession

AUTH_COOKIE = "ads_account"


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def valid_token(token: str | None) -> bool:
    return bool(token and re.fullmatch(r"[A-Za-z0-9_-]{43}", token))


async def account_for_request(request: Request, session: AsyncSession) -> Account | None:
    token = request.cookies.get(AUTH_COOKIE)
    if not valid_token(token):
        return None
    return await session.scalar(
        select(Account)
        .join(AccountSession, AccountSession.account_id == Account.id)
        .where(
            AccountSession.token_hash == token_hash(token),
            AccountSession.expires_at > datetime.now(UTC),
            Account.verified_at.is_not(None),
        )
        .execution_options(populate_existing=True)
    )


async def guest_for_request(request: Request, session: AsyncSession) -> AnonymousSession | None:
    token = request.cookies.get("ads_session")
    if not valid_token(token):
        return None
    value = await session.get(AnonymousSession, token_hash(token), populate_existing=True)
    return value if value and value.expires_at > datetime.now(UTC) else None


async def owner_still_valid(request: Request, session: AsyncSession, owner_id: str) -> bool:
    if request.cookies.get(AUTH_COOKIE):
        account = await account_for_request(request, session)
        return bool(account and account.owner_id == owner_id)
    guest = await guest_for_request(request, session)
    if guest:
        return guest.token_hash == owner_id
    new_token = getattr(request.state, "new_session_token", None)
    return bool(new_token and token_hash(new_token) == owner_id)


def require_app_request(request: Request):
    if request.headers.get("x-ads-request") != "1":
        raise HTTPException(403, "O pedido deve ser enviado pela aplicação.")
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") != request.app.state.settings.public_url.rstrip("/"):
        raise HTTPException(403, "A origem do pedido não é válida.")
