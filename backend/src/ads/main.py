import asyncio
import logging
from contextlib import asynccontextmanager
from uuid import uuid4

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import text
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ads.ai_analysis import router as ai_router
from ads.annotations import router as annotations_router
from ads.auth import router as auth_router
from ads.collection_sharing import router as sharing_router
from ads.collections import dataset_router
from ads.collections import router as collections_router
from ads.config import Settings
from ads.connectors.base import SourceError
from ads.connectors.re3data import Re3dataConnector
from ads.connectors.re3data import router as repository_router
from ads.connectors.routes import router as source_router
from ads.connectors.scholexplorer import ScholeXplorer
from ads.connectors.scholexplorer import router as scientific_links_router
from ads.database import create_engine
from ads.discovery import Discovery
from ads.discovery import router as discovery_router
from ads.exports import router as exports_router
from ads.mailer import mail_loop
from ads.preparation_advice import router as advice_router
from ads.preparations import cleanup_loop, preparation_job_loop
from ads.preparations import router as preparations_router
from ads.processing import AnalysisAdmission, SessionAdmission
from ads.search_history import router as history_router

logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    status: str
    version: str


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.engine = create_engine(config)
        app.state.settings = config
        app.state.upstream = httpx.AsyncClient(
            timeout=config.upstream_timeout_seconds, follow_redirects=False
        )
        app.state.ollama_client = httpx.AsyncClient(follow_redirects=False, trust_env=False)
        app.state.ai_slots = asyncio.Semaphore(1)
        app.state.ai_admission = AnalysisAdmission()
        app.state.repositories = Re3dataConnector(app.state.upstream)
        app.state.scientific_links = ScholeXplorer(app.state.upstream)
        token = config.openaire_token
        app.state.discovery = Discovery(
            app.state.upstream, token.get_secret_value() if token else None, app.state.engine
        )
        app.state.preparation_slots = asyncio.Semaphore(2)
        app.state.session_admission = SessionAdmission()
        app.state.password_slots = asyncio.Semaphore(2)
        cleanup = asyncio.create_task(cleanup_loop(app))
        preparation_worker = asyncio.create_task(preparation_job_loop(app))
        mailer = asyncio.create_task(mail_loop(app)) if config.smtp_host else None
        try:
            yield
        finally:
            cleanup.cancel()
            preparation_worker.cancel()
            if mailer:
                mailer.cancel()
            await asyncio.gather(
                cleanup, preparation_worker, *([mailer] if mailer else []), return_exceptions=True
            )
            await app.state.discovery.close()
            await app.state.upstream.aclose()
            await app.state.ollama_client.aclose()
            await app.state.engine.dispose()

    app = FastAPI(
        title="ADS_Project API",
        description="Descoberta, comparação e preparação de datasets de ciência aberta.",
        version="1.0.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
        lifespan=lifespan,
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.allowed_hosts)
    app.include_router(auth_router)
    app.include_router(ai_router)
    app.include_router(advice_router)
    app.include_router(history_router)
    app.include_router(source_router)
    app.include_router(scientific_links_router)
    app.include_router(repository_router)
    app.include_router(discovery_router)
    app.include_router(collections_router)
    app.include_router(sharing_router)
    app.include_router(dataset_router)
    app.include_router(preparations_router)
    app.include_router(annotations_router)
    app.include_router(exports_router)

    @app.exception_handler(SourceError)
    async def source_error(request: Request, exc: SourceError):
        return JSONResponse(
            status_code=exc.status,
            content={
                "code": exc.code,
                "source": exc.source,
                "message": "Não foi possível consultar esta fonte.",
                "request_id": request.state.request_id,
            },
        )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request.state.request_id = str(uuid4())
        response = await call_next(request)
        token = getattr(request.state, "new_session_token", None)
        if token:
            response.set_cookie(
                "ads_session",
                token,
                httponly=True,
                samesite="strict",
                max_age=2592000,
                secure=config.environment == "production",
            )
        if request.url.path.startswith(
            ("/api/auth", "/api/ai", "/api/collections", "/api/preparations", "/api/datasets/")
        ):
            response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Request-ID"] = request.state.request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "code": f"HTTP_{exc.status_code}",
                "message": str(exc.detail),
                "request_id": request.state.request_id,
            },
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "code": "VALIDATION_ERROR",
                "message": "Os parâmetros enviados não são válidos.",
                "request_id": request.state.request_id,
                "details": [{"field": list(e["loc"]), "type": e["type"]} for e in exc.errors()],
            },
        )

    @app.get("/api/preparation-limits", tags=["Preparação de dados"])
    async def preparation_limits():
        return {
            "max_upload_bytes": config.max_upload_bytes,
            "temporary_retention_hours": config.temporary_retention_hours,
        }

    @app.get("/api/health", response_model=HealthResponse, tags=["Estado"])
    async def health():
        return HealthResponse(status="ok", version=app.version)

    @app.get("/api/ready", response_model=HealthResponse, tags=["Estado"])
    async def ready():
        async def check():
            async with app.state.engine.connect() as connection:
                await connection.execute(text("SELECT 1"))

        try:
            await asyncio.wait_for(check(), timeout=3)
        except Exception:
            logger.warning("Base de dados indisponível na verificação de prontidão")
            return JSONResponse(
                status_code=503,
                content={"status": "unavailable", "version": app.version},
            )
        return HealthResponse(status="ready", version=app.version)

    return app


app = create_app()
