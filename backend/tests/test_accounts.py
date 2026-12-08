import re
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import UUID, uuid4

import httpx
from sqlalchemy import delete, select

from ads.identity import AUTH_COOKIE
from ads.models import Account, AccountSession, AccountToken, MailOutbox, Preparation
from ads.preparations import expire_preparations
from ads.search_receipts import issue_receipt

HEADERS = {"X-ADS-Request": "1"}
PASSWORD = "Uma frase privada com 2026"


async def register_account(app, client, email):
    response = await client.post(
        "/api/auth/register",
        headers=HEADERS,
        json={
            "name": "Investigador",
            "username": "user_" + uuid4().hex[:20],
            "email": email,
            "password": PASSWORD,
        },
    )
    assert response.status_code == 201, response.text


async def sign_in(client, email, password=PASSWORD):
    response = await client.post(
        "/api/auth/login", headers=HEADERS, json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    return response


async def test_shared_collection_is_read_only_and_revocation_is_immediate(collection_app):
    transport = httpx.ASGITransport(app=collection_app)
    owner_email = f"{uuid4().hex}@example.test"
    viewer_email = f"{uuid4().hex}@example.test"
    async with (
        httpx.AsyncClient(transport=transport, base_url="http://localhost") as owner,
        httpx.AsyncClient(transport=transport, base_url="http://localhost") as viewer,
        httpx.AsyncClient(transport=transport, base_url="http://localhost") as third,
    ):
        await register_account(collection_app, owner, owner_email)
        await register_account(collection_app, viewer, viewer_email)
        await sign_in(owner, owner_email)
        viewer_account = (await sign_in(viewer, viewer_email)).json()
        created = await owner.post(
            "/api/collections", headers=HEADERS, json={"name": "Estudo partilhado"}
        )
        identifier = created.json()["id"]
        selected = await owner.post(
            f"/api/collections/{identifier}/items",
            headers=HEADERS,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        dataset_id = selected.json()["items"][0]["id"]
        receipt = issue_receipt(
            SimpleNamespace(items=[], sources=[], complete=True, returned_count=0, scope="Página"),
            {
                "q": "climate",
                "source": "all",
                "page": 1,
                "page_size": 12,
                "subject": "",
                "license": "",
                "access": "",
                "format": "",
                "sort": "relevance",
            },
            collection_app.state.discovery.history_key,
        )
        assert (
            await owner.post(
                f"/api/collections/{identifier}/searches",
                headers=HEADERS,
                json={"receipt": receipt},
            )
        ).status_code == 201
        path = f"/api/collections/{identifier}/members"
        preview = await owner.get(path + "/lookup", params={"username": viewer_account["username"]})
        assert preview.status_code == 200
        assert preview.json()["account_id"] == viewer_account["id"]
        assert (
            await owner.post(
                path,
                headers=HEADERS,
                json={"username": viewer_account["username"], "account_id": str(uuid4())},
            )
        ).status_code == 404
        invited = await owner.post(
            path,
            headers=HEADERS,
            json={
                "username": viewer_account["username"],
                "account_id": preview.json()["account_id"],
            },
        )
        assert invited.status_code == 201
        assert (await viewer.get("/api/shared-collections")).json()[0]["id"] == identifier
        shared = await viewer.get(f"/api/shared-collections/{identifier}")
        assert shared.status_code == 200
        assert shared.json()["items"][0]["dataset"]["id"] == dataset_id
        assert shared.json()["searches"][0]["snapshot"]["criteria"]["q"] == "climate"
        assert (
            await viewer.patch(
                f"/api/collections/{identifier}/items/{dataset_id}",
                headers=HEADERS,
                json={"note": "Alteração não autorizada"},
            )
        ).status_code == 404
        assert (await viewer.get(f"/api/datasets/{dataset_id}")).status_code == 404
        assert (await third.get(f"/api/shared-collections/{identifier}")).status_code == 401
        assert (
            await owner.delete(path + f"/{viewer_account['id']}", headers=HEADERS)
        ).status_code == 204
        assert (await viewer.get(f"/api/shared-collections/{identifier}")).status_code == 404


async def test_accounts_share_work_across_browsers_but_isolate_other_users(collection_app):
    app = collection_app
    transport = httpx.ASGITransport(app=app)
    email = f"{uuid4().hex}@example.test"
    async with (
        httpx.AsyncClient(transport=transport, base_url="http://localhost") as first,
        httpx.AsyncClient(transport=transport, base_url="http://localhost") as second,
        httpx.AsyncClient(transport=transport, base_url="http://localhost") as other,
    ):
        await register_account(app, first, email)
        signed = await sign_in(first, email.upper())
        assert "HttpOnly" in signed.headers["set-cookie"]
        assert "SameSite=strict" in signed.headers["set-cookie"]
        assert "private, no-store" == signed.headers["cache-control"]
        assert set(signed.json()) == {"id", "name", "email", "username"}
        uploaded = await first.post(
            "/api/preparations?name=account.csv&rights_confirmed=true",
            headers=HEADERS,
            content=b"x,y\n1,2\n3,4\n",
        )
        assert uploaded.status_code == 201
        created = await first.post(
            "/api/collections", headers=HEADERS, json={"name": "Trabalho permanente"}
        )
        identifier = created.json()["id"]
        receipt = issue_receipt(
            SimpleNamespace(items=[], sources=[], complete=True, returned_count=0, scope="Índice"),
            {
                "q": "climate",
                "source": "all",
                "page": 1,
                "page_size": 12,
                "subject": "science",
                "license": "",
                "access": "open",
                "format": "",
                "sort": "relevance",
            },
            app.state.discovery.history_key,
        )
        assert (
            await first.post(
                f"/api/collections/{identifier}/searches",
                headers=HEADERS,
                json={"receipt": receipt},
            )
        ).status_code == 201
        await sign_in(second, email)
        history = (await second.get(f"/api/collections/{identifier}/searches")).json()
        assert history[0]["snapshot"]["criteria"]["q"] == "climate"
        assert history[0]["snapshot"]["criteria"]["access"] == "open"
        assert first.cookies.get(AUTH_COOKIE) != second.cookies.get(AUTH_COOKIE)
        assert (await second.get("/api/collections")).json()[0]["id"] == identifier
        await register_account(app, other, f"{uuid4().hex}@example.test")
        other_email = (
            (await app.state.test_session.scalars(select(Account).where(Account.email != email)))
            .first()
            .email
        )
        await sign_in(other, other_email)
        assert (await other.get("/api/collections")).json() == []
        assert (await other.get("/api/preparations/" + uploaded.json()["id"])).status_code == 404
        assert (await other.get(f"/api/collections/{identifier}")).status_code == 404
        assert (
            await other.delete(f"/api/collections/{identifier}", headers=HEADERS)
        ).status_code == 404
        assert (await other.get(f"/api/collections/{identifier}/searches")).status_code == 404
        stale_cookie = first.cookies.get(AUTH_COOKIE)
        await first.post("/api/auth/logout", headers=HEADERS, json={})
        assert (await first.get("/api/auth/me")).json()["user"] is None
        first.cookies.set(AUTH_COOKIE, stale_cookie)
        assert (await first.get(f"/api/collections/{identifier}")).status_code == 401
        assert (await second.get(f"/api/collections/{identifier}")).status_code == 200


async def test_recovery_tokens_expire_and_reset_revokes_sessions(collection_app):
    app = collection_app
    app.state.settings.smtp_host = "unused.test"
    transport = httpx.ASGITransport(app=app)
    email = f"{uuid4().hex}@example.test"
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        await register_account(app, client, email)
        await sign_in(client, email)
        response = await client.post(
            "/api/auth/forgot-password", headers=HEADERS, json={"email": email}
        )
        unknown = await client.post(
            "/api/auth/forgot-password", headers=HEADERS, json={"email": "unknown@example.test"}
        )
        assert response.status_code == unknown.status_code == 202
        assert response.json() == unknown.json()
        message = await app.state.test_session.scalar(
            select(MailOutbox).where(
                MailOutbox.recipient == email, MailOutbox.subject.like("Recupere%")
            )
        )
        token = re.search(r"#token=([A-Za-z0-9_-]{43})", message.body)[1]
        stored = await app.state.test_session.scalar(
            select(AccountToken).where(AccountToken.purpose == "reset")
        )
        assert stored.token_hash != token
        old_session = client.cookies.get(AUTH_COOKIE)
        new_password = "Outra frase longa para os testes"
        result = await client.post(
            "/api/auth/reset-password",
            headers=HEADERS,
            json={"token": token, "password": new_password},
        )
        assert result.status_code == 200
        assert (await client.get("/api/auth/me")).json()["user"] is None
        assert (
            await client.post(
                "/api/auth/reset-password",
                headers=HEADERS,
                json={"token": token, "password": new_password},
            )
        ).status_code == 400
        assert (
            await client.post(
                "/api/auth/login", headers=HEADERS, json={"email": email, "password": PASSWORD}
            )
        ).status_code == 401
        await sign_in(client, email, new_password)
        assert client.cookies.get(AUTH_COOKIE) != old_session
        session_record = await app.state.test_session.scalar(select(AccountSession))
        session_record.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        await app.state.test_session.commit()
        assert (await client.get("/api/auth/me")).json()["user"] is None


async def test_explicit_claim_preserves_collections_history_and_preparation_cleanup(collection_app):
    app = collection_app
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        created = await client.post(
            "/api/collections", headers=HEADERS, json={"name": "Sessão anterior"}
        )
        identifier = created.json()["id"]
        imported = await client.post(
            "/api/preparations?name=local.csv&rights_confirmed=true",
            headers=HEADERS,
            content=b"x,y\n1,2\n3,4\n",
        )
        assert imported.status_code == 201, imported.text
        preparation_id = imported.json()["id"]
        email = f"{uuid4().hex}@example.test"
        await register_account(app, client, email)
        await sign_in(client, email)
        assert (await client.get("/api/collections")).json() == []
        assert (await client.get("/api/auth/me")).json()["guest_collections"] == 1
        claimed = await client.post("/api/auth/import-session", headers=HEADERS, json={})
        assert claimed.status_code == 200, claimed.text
        assert (await client.get("/api/collections")).json()[0]["id"] == identifier
        assert (await client.get(f"/api/preparations/{preparation_id}")).status_code == 200
        await expire_preparations(app.state.test_session)
        assert (await client.get(f"/api/preparations/{preparation_id}/original")).status_code == 200
        assert (
            await client.post("/api/auth/import-session", headers=HEADERS, json={})
        ).status_code == 200
        assert len((await client.get("/api/collections")).json()) == 1
        preparation = await app.state.test_session.get(Preparation, UUID(preparation_id))
        preparation.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        await app.state.test_session.commit()
        await expire_preparations(app.state.test_session)
        assert (await client.get(f"/api/preparations/{preparation_id}/original")).status_code == 410
        assert (await client.get(f"/api/collections/{identifier}")).status_code == 200


async def test_auth_requires_same_origin_and_limits_login_attempts(collection_app):
    app = collection_app
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        assert (await client.post("/api/auth/logout", json={})).status_code == 403
        assert (
            await client.post(
                "/api/auth/logout", headers={**HEADERS, "Origin": "https://untrusted.test"}, json={}
            )
        ).status_code == 403
        for _ in range(10):
            result = await client.post(
                "/api/auth/login",
                headers=HEADERS,
                json={"email": "missing@example.test", "password": PASSWORD},
            )
            assert result.status_code == 401
        result = await client.post(
            "/api/auth/login",
            headers=HEADERS,
            json={"email": "missing@example.test", "password": PASSWORD},
        )
        assert result.status_code == 429
        assert result.headers["retry-after"] == "900"


async def test_revoked_account_cannot_save_a_dataset_after_source_lookup(collection_app):
    app = collection_app
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        email = f"{uuid4().hex}@example.test"
        await register_account(app, client, email)
        await sign_in(client, email)
        created = await client.post("/api/collections", headers=HEADERS, json={"name": "Research"})
        connector = app.state.discovery.connectors["zenodo"]
        record = connector.detail.return_value

        async def revoke_during_lookup(identifier):
            await app.state.test_session.execute(delete(AccountSession))
            await app.state.test_session.commit()
            return record

        connector.detail.side_effect = revoke_during_lookup
        result = await client.post(
            "/api/collections/" + created.json()["id"] + "/items",
            headers=HEADERS,
            json={"source": "zenodo", "external_id": "23077368"},
        )
        assert result.status_code == 401


async def test_preparation_only_guest_can_claim_retained_plan_after_file_expiry(collection_app):
    app = collection_app
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://localhost"
    ) as client:
        imported = await client.post(
            "/api/preparations?name=plan.csv&rights_confirmed=true",
            headers=HEADERS,
            content=b"x,y\n1,2\n3,4\n",
        )
        identifier = UUID(imported.json()["id"])
        advice = await client.post(
            f"/api/preparations/{identifier}/advice",
            headers=HEADERS,
            json={"task": "unsupervised", "target": None},
        )
        diagnosis = advice.json()
        saved = await client.put(
            f"/api/preparations/{identifier}/reviews",
            headers=HEADERS,
            json={
                "context": diagnosis["context"],
                "expected_version": 0,
                "expected_cleaning_revision": 0,
                "expected_split_revision": 0,
                "decisions": [
                    {"id": recommendation["id"], "choice": "defer", "note": "Rever com o grupo"}
                    for recommendation in diagnosis["recommendations"]
                ],
            },
        )
        assert saved.status_code == 200
        preparation = await app.state.test_session.get(Preparation, identifier)
        preparation.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        await app.state.test_session.commit()
        await expire_preparations(app.state.test_session)
        email = f"{uuid4().hex}@example.test"
        await register_account(app, client, email)
        await sign_in(client, email)
        state = (await client.get("/api/auth/me")).json()
        assert state["guest_collections"] == 0
        assert state["guest_preparations"] == 1
        assert (
            await client.post("/api/auth/import-session", headers=HEADERS, json={})
        ).status_code == 200
        assert (await client.get(f"/api/preparations/{identifier}")).json()["status"] == "expired"
        assert (await client.get(f"/api/preparations/{identifier}/original")).status_code == 410
        retained = (await client.get(f"/api/preparations/{identifier}/plan")).json()
        assert retained["latest_review"]["version"] == 1


def test_production_requires_https_and_protected_email_transport():
    import pytest
    from pydantic import ValidationError

    from ads.config import Settings

    with pytest.raises(ValidationError):
        Settings(environment="production")
    with pytest.raises(ValidationError):
        Settings(smtp_user="account", smtp_starttls=False)
    valid = Settings(
        environment="production",
        public_url="https://research.example",
        allowed_hosts=["research.example"],
        smtp_host="smtp.example",
        smtp_port=587,
        smtp_from="accounts@research.example",
        smtp_starttls=True,
    )
    assert valid.environment == "production"


async def test_direct_registration_rejects_duplicate_email_and_username_without_smtp(
    collection_app,
):
    app = collection_app
    app.state.settings.smtp_host = None
    transport = httpx.ASGITransport(app=app)
    email = f"{uuid4().hex}@example.test"
    username = "User_" + uuid4().hex[:15]
    payload = {"name": "Ana", "username": username, "email": email, "password": PASSWORD}
    async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
        result = await client.post("/api/auth/register", headers=HEADERS, json=payload)
        assert result.status_code == 201
        assert (await sign_in(client, email)).json()["username"] == username.lower()
        duplicate = await client.post(
            "/api/auth/register", headers=HEADERS, json={**payload, "email": email.upper()}
        )
        assert duplicate.status_code == 409
        assert "email" in duplicate.json()["message"]
        duplicate = await client.post(
            "/api/auth/register",
            headers=HEADERS,
            json={**payload, "email": f"{uuid4().hex}@example.test", "username": username.upper()},
        )
        assert duplicate.status_code == 409
        assert "utilizador" in duplicate.json()["message"]
        invalid = await client.post(
            "/api/auth/register",
            headers=HEADERS,
            json={**payload, "email": f"{uuid4().hex}@example.test", "username": "bad space"},
        )
        assert invalid.status_code == 422
        session = app.state.test_session
        assert (
            await session.scalar(select(MailOutbox.id).where(MailOutbox.recipient == email)) is None
        )
        account = await session.scalar(select(Account).where(Account.email == email))
        assert account.verified_at is None
        account.username = None
        await session.commit()
        assert (await sign_in(client, email)).json()["username"] is None
        assert (await client.get("/api/auth/me")).json()["user"]["email"] == email
