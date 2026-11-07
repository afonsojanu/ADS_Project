import asyncio
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import delete, func, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError

from ads.collections import Session
from ads.identity import (
    AUTH_COOKIE,
    account_for_request,
    guest_for_request,
    require_app_request,
    token_hash,
)
from ads.models import (
    Account,
    AccountSession,
    AccountToken,
    Annotation,
    AuthThrottle,
    Collection,
    MailOutbox,
    Preparation,
)

router = APIRouter(prefix="/api/auth", tags=["Contas"])
password_hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=2)
DUMMY_HASH = password_hasher.hash(secrets.token_urlsafe(32))


class EmailInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(max_length=254)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value):
        value = value.strip().lower()
        import re

        if not re.fullmatch(
            r"[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}", value
        ):
            raise ValueError("Invalid email")
        if ".." in value or len(value.split("@")) != 2:
            raise ValueError("Invalid email")
        return value


class LoginInput(EmailInput):
    password: str = Field(min_length=1, max_length=128)


class Registration(LoginInput):
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=12, max_length=128)

    @field_validator("name")
    @classmethod
    def valid_name(cls, value):
        value = value.strip()
        if not value or any(ord(c) < 32 for c in value):
            raise ValueError("Invalid name")
        return value


class TokenInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class ResetInput(TokenInput):
    password: str = Field(min_length=12, max_length=128)


async def throttle(request: Request, session: Session, scope: str, identity: str, limit: int):
    now = datetime.now(UTC)
    key = token_hash(scope + ":" + identity)
    statement = insert(AuthThrottle).values(
        key=key, attempts=1, expires_at=now + timedelta(minutes=15)
    )
    statement = statement.on_conflict_do_update(
        index_elements=[AuthThrottle.key],
        set_={
            "attempts": AuthThrottle.attempts + 1,
        },
    )
    await session.execute(delete(AuthThrottle).where(AuthThrottle.expires_at <= now))
    await session.execute(statement)
    attempts = await session.scalar(select(AuthThrottle.attempts).where(AuthThrottle.key == key))
    await session.commit()
    if attempts > limit:
        raise HTTPException(
            429,
            "Demasiadas tentativas. Aguarde 15 minutos e tente novamente.",
            headers={"Retry-After": "900"},
        )


async def protect(request: Request, session: Session):
    require_app_request(request)
    client = request.client.host if request.client else "local"
    await throttle(request, session, "auth-ip", client, 120)


Protected = Annotated[None, Depends(protect)]


def public_account(account: Account):
    return {"id": str(account.id), "name": account.name, "email": account.email}


async def queue_token(
    session: Session, account: Account, purpose: Literal["verify", "reset"], request: Request
):
    token = secrets.token_urlsafe(32)
    await session.execute(
        delete(AccountToken).where(
            AccountToken.account_id == account.id, AccountToken.purpose == purpose
        )
    )
    session.add(
        AccountToken(
            token_hash=token_hash(token),
            account_id=account.id,
            purpose=purpose,
            expires_at=datetime.now(UTC) + timedelta(hours=24 if purpose == "verify" else 1),
        )
    )
    route = "/verificar-email" if purpose == "verify" else "/redefinir-palavra-passe"
    url = request.app.state.settings.public_url.rstrip("/") + route + "#token=" + token
    subject = (
        "Confirme o seu email · ADS Project"
        if purpose == "verify"
        else "Recupere o acesso · ADS Project"
    )
    body = (
        (
            "Confirme o seu email para começar a guardar o seu trabalho na conta.\n\n"
            if purpose == "verify"
            else "Defina uma nova palavra-passe para a sua conta.\n\n"
        )
        + url
        + (
            "\n\nA ligação é válida durante 24 horas."
            if purpose == "verify"
            else "\n\nA ligação é válida durante uma hora."
        )
        + "\nSe não pediu esta mensagem, pode ignorá-la.\n"
    )
    session.add(MailOutbox(recipient=account.email, subject=subject, body=body))


@router.get("/me")
async def me(request: Request, response: Response, session: Session):
    account = await account_for_request(request, session)
    if request.cookies.get(AUTH_COOKIE) and account is None:
        response.delete_cookie(AUTH_COOKIE)
    guest = await guest_for_request(request, session)
    count = (
        await session.scalar(
            select(func.count())
            .select_from(Collection)
            .where(Collection.owner_id == guest.token_hash)
        )
        if guest
        else 0
    )
    preparations = (
        await session.scalar(
            select(func.count())
            .select_from(Preparation)
            .where(Preparation.owner_id == guest.token_hash)
        )
        if guest
        else 0
    )
    return {
        "user": public_account(account) if account else None,
        "guest_collections": count,
        "guest_preparations": preparations,
    }


@router.post("/register", status_code=202)
async def register(payload: Registration, request: Request, session: Session, protected: Protected):
    if not request.app.state.settings.smtp_host:
        raise HTTPException(503, "A entrega de emails ainda não está configurada.")
    await throttle(request, session, "register", payload.email, 3)
    async with request.app.state.password_slots:
        password_hash = await asyncio.to_thread(password_hasher.hash, payload.password)
    account = await session.scalar(
        select(Account).where(Account.email == payload.email).with_for_update()
    )
    if account is None:
        identifier = uuid4()
        account = Account(
            id=identifier,
            owner_id=token_hash("account:" + str(identifier)),
            email=payload.email,
            name=payload.name,
            password_hash=password_hash,
        )
        session.add(account)
        try:
            await session.flush()
        except IntegrityError:
            await session.rollback()
            return {
                "message": "Se este email puder ser utilizado, receberá uma ligação de verificação."
            }
        await queue_token(session, account, "verify", request)
        await session.commit()
    elif account.verified_at is None:
        await queue_token(session, account, "verify", request)
        await session.commit()
    return {"message": "Se este email puder ser utilizado, receberá uma ligação de verificação."}


@router.post("/login")
async def login(
    payload: LoginInput,
    request: Request,
    response: Response,
    session: Session,
    protected: Protected,
):
    await throttle(request, session, "login", payload.email, 10)
    account = await session.scalar(select(Account).where(Account.email == payload.email))
    async with request.app.state.password_slots:
        try:
            await asyncio.to_thread(
                password_hasher.verify,
                account.password_hash if account else DUMMY_HASH,
                payload.password,
            )
        except VerificationError:
            raise HTTPException(401, "Email ou palavra-passe incorretos.") from None
    if account is None:
        raise HTTPException(401, "Email ou palavra-passe incorretos.")
    if account.verified_at is None:
        raise HTTPException(
            403, "Confirme o seu email antes de entrar. Pode pedir uma nova mensagem."
        )
    await session.refresh(account, with_for_update=True)
    # Recheck after taking the lock so a concurrent reset cannot restore a revoked session.
    async with request.app.state.password_slots:
        try:
            await asyncio.to_thread(password_hasher.verify, account.password_hash, payload.password)
        except VerificationError:
            raise HTTPException(401, "Email ou palavra-passe incorretos.") from None
    await session.execute(
        delete(AccountSession).where(AccountSession.expires_at <= datetime.now(UTC))
    )
    existing = (
        await session.scalars(
            select(AccountSession)
            .where(AccountSession.account_id == account.id)
            .order_by(AccountSession.created_at)
        )
    ).all()
    for old in existing[:-9]:
        await session.delete(old)
    old_cookie = request.cookies.get(AUTH_COOKIE)
    if old_cookie:
        await session.execute(
            delete(AccountSession).where(AccountSession.token_hash == token_hash(old_cookie))
        )
    token = secrets.token_urlsafe(32)
    session.add(
        AccountSession(
            token_hash=token_hash(token),
            account_id=account.id,
            expires_at=datetime.now(UTC) + timedelta(days=7),
        )
    )
    await session.commit()
    response.set_cookie(
        AUTH_COOKIE,
        token,
        httponly=True,
        samesite="strict",
        secure=request.app.state.settings.environment == "production",
        max_age=604800,
    )
    return public_account(account)


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response, session: Session, protected: Protected):
    token = request.cookies.get(AUTH_COOKIE)
    if token:
        await session.execute(
            delete(AccountSession).where(AccountSession.token_hash == token_hash(token))
        )
        await session.commit()
    response.delete_cookie(AUTH_COOKIE)


@router.post("/forgot-password", status_code=202)
@router.post("/resend-verification", status_code=202)
async def request_link(
    payload: EmailInput, request: Request, session: Session, protected: Protected
):
    if not request.app.state.settings.smtp_host:
        raise HTTPException(503, "A entrega de emails ainda não está configurada.")
    await throttle(request, session, "email-link", payload.email, 3)
    account = await session.scalar(
        select(Account).where(Account.email == payload.email).with_for_update()
    )
    verifying = request.url.path.endswith("resend-verification")
    if account and (
        (verifying and account.verified_at is None)
        or (not verifying and account.verified_at is not None)
    ):
        await queue_token(session, account, "verify" if verifying else "reset", request)
        await session.commit()
    return {
        "message": "Se existir uma conta elegível, receberá uma mensagem com os próximos passos."
    }


async def consume_token(payload: TokenInput, purpose: str, session: Session):
    account_id = await session.scalar(
        select(AccountToken.account_id).where(
            AccountToken.token_hash == token_hash(payload.token), AccountToken.purpose == purpose
        )
    )
    if account_id is None:
        raise HTTPException(400, "A ligação expirou ou já foi utilizada. Peça uma nova mensagem.")
    account = await session.scalar(
        select(Account).where(Account.id == account_id).with_for_update()
    )
    value = await session.get(AccountToken, token_hash(payload.token), populate_existing=True)
    if value is None or value.expires_at <= datetime.now(UTC) or value.purpose != purpose:
        raise HTTPException(400, "A ligação expirou ou já foi utilizada. Peça uma nova mensagem.")
    await session.delete(value)
    return account


@router.post("/verify-email")
async def verify_email(
    payload: TokenInput, request: Request, session: Session, protected: Protected
):
    account = await consume_token(payload, "verify", session)
    account.verified_at = datetime.now(UTC)
    await session.commit()
    return {"message": "Email confirmado. Já pode entrar na sua conta."}


@router.post("/reset-password")
async def reset_password(
    payload: ResetInput, request: Request, session: Session, protected: Protected
):
    async with request.app.state.password_slots:
        password_hash = await asyncio.to_thread(password_hasher.hash, payload.password)
    account = await consume_token(payload, "reset", session)
    account.password_hash = password_hash
    await session.execute(delete(AccountSession).where(AccountSession.account_id == account.id))
    await session.commit()
    return {"message": "Palavra-passe atualizada. Entre novamente nos seus dispositivos."}


@router.post("/import-session")
async def import_session(
    request: Request, response: Response, session: Session, protected: Protected
):
    account = await account_for_request(request, session)
    if account is None:
        raise HTTPException(401, "Entre na sua conta para associar o trabalho.")
    await session.execute(text("SELECT pg_advisory_xact_lock(220019)"))
    await session.execute(text("SELECT pg_advisory_xact_lock(220022)"))
    await session.refresh(account, with_for_update=True)
    if await account_for_request(request, session) is None:
        raise HTTPException(401, "A sessão da conta expirou. Entre novamente.")
    guest = await guest_for_request(request, session)
    if guest is None:
        return {"message": "O trabalho desta sessão já está associado ou não está disponível."}
    await session.refresh(guest, with_for_update=True)
    if guest.expires_at <= datetime.now(UTC):
        raise HTTPException(409, "O trabalho da sessão expirou.")
    keys = sorted([int(account.owner_id[:16], 16), int(guest.token_hash[:16], 16)])
    for key in keys:
        await session.execute(
            text("SELECT pg_advisory_xact_lock(:key)"), {"key": key if key < 2**63 else key - 2**64}
        )
    count = await session.scalar(
        select(func.count())
        .select_from(Collection)
        .where(Collection.owner_id.in_([account.owner_id, guest.token_hash]))
    )
    if count > 50:
        raise HTTPException(
            409,
            "A associação ultrapassaria o limite de 50 coleções. "
            "Reduza o número de coleções e repita.",
        )
    preparation_count = await session.scalar(
        select(func.count())
        .select_from(Preparation)
        .where(
            Preparation.owner_id.in_([account.owner_id, guest.token_hash]),
            Preparation.status != "expired",
            Preparation.expires_at > datetime.now(UTC),
        )
    )
    if preparation_count > 10:
        raise HTTPException(409, "A associação ultrapassaria o limite de 10 preparações ativas.")
    annotations = (
        await session.scalars(
            select(Annotation)
            .where(Annotation.owner_id == guest.token_hash)
            .order_by(Annotation.dataset_id, Annotation.version)
            .with_for_update()
        )
    ).all()
    for annotation in annotations:
        latest = await session.scalar(
            select(func.coalesce(func.max(Annotation.version), 0)).where(
                Annotation.owner_id == account.owner_id,
                Annotation.dataset_id == annotation.dataset_id,
            )
        )
        annotation.owner_id = account.owner_id
        annotation.version = latest + 1
        await session.flush()
    for model in (Collection, Preparation):
        await session.execute(
            update(model)
            .where(model.owner_id == guest.token_hash)
            .values(owner_id=account.owner_id)
        )
    await session.delete(guest)
    await session.commit()
    response.delete_cookie("ads_session")
    return {"message": "O trabalho da sessão foi associado à sua conta."}
