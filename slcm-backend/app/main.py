import importlib.util
import logging
from contextlib import asynccontextmanager
from datetime import timedelta
from uuid import uuid4

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse
from sqlalchemy import func, select, text
from starlette.exceptions import HTTPException

from app.config import Settings
from app.db import build_engine, now, session_factory
from app.errors import AppError
from app.integrations import PackageBridge
from app.models import WorkerHeartbeat
from app.routes_auth import router as auth_router
from app.routes_chat import router as chat_router
from app.routes_documents import router as documents_router
from app.schemas import ErrorEnvelope, HealthReady

logger = logging.getLogger(__name__)


class BodyLimitMiddleware:
    def __init__(self, app, max_bytes):
        self.app, self.max_bytes = app, max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        total = 0

        async def limited_receive():
            nonlocal total
            message = await receive()
            if message["type"] == "http.request":
                total += len(message.get("body", b""))
                if total > self.max_bytes:
                    raise HTTPException(413, "Request body exceeds the size limit.")
            return message

        return await self.app(scope, limited_receive, send)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    engine = build_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(app):
        yield
        engine.dispose()

    app = FastAPI(
        title="SLCM Backend",
        version="0.1.0",
        lifespan=lifespan,
        responses={
            code: {"model": ErrorEnvelope}
            for code in (401, 403, 404, 409, 413, 415, 422, 429, 500, 503, 504)
        },
        description="Peeyush's API. Cookie sessions + Origin + X-CSRF-Token on writes. Run migrations and seed users before login.",
    )
    app.state.settings = settings
    app.state.engine = engine
    app.state.sessions = session_factory(engine)
    app.state.bridge = PackageBridge(settings)
    app.add_middleware(BodyLimitMiddleware, max_bytes=settings.max_upload_bytes + 65536)

    @app.middleware("http")
    async def headers(request: Request, call_next):
        request.state.request_id = str(uuid4())
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    def error_response(request, status, code, message):
        return JSONResponse(
            status_code=status,
            content={
                "error": {
                    "code": code,
                    "message": message,
                    "request_id": getattr(request.state, "request_id", str(uuid4())),
                }
            },
            headers={"Retry-After": "60"} if status == 429 else None,
        )

    @app.exception_handler(AppError)
    async def app_error(request, exc):
        return error_response(request, exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        return error_response(
            request, 422, "validation_error", "Request fields are invalid. Check the API schema."
        )

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        return error_response(request, exc.status_code, "http_error", str(exc.detail))

    @app.exception_handler(Exception)
    async def unexpected_error(request, exc):
        logger.error("Unhandled %s request_id=%s", type(exc).__name__, request.state.request_id)
        return error_response(
            request, 500, "internal_error", "The server could not complete this request."
        )

    @app.get("/api/v1/health/live", tags=["Health"])
    def live():
        return {"status": "ok", "version": "0.1.0", "demo_mode": settings.demo_mode}

    @app.get(
        "/api/v1/health/ready",
        tags=["Health"],
        response_model=HealthReady,
        responses={503: {"model": HealthReady}},
    )
    def ready():
        checks = {"database": False, "worker": False, "qdrant": False, "integrations": False}
        try:
            with app.state.sessions() as db:
                db.execute(text("SELECT 1"))
                heartbeat = db.scalar(select(func.max(WorkerHeartbeat.updated_at)))
                checks["database"] = True
                checks["worker"] = heartbeat is not None and heartbeat > now() - timedelta(
                    seconds=settings.worker_stale_seconds
                )
        except Exception:
            pass
        try:
            qdrant_key = settings.qdrant_api_key.get_secret_value()
            checks["qdrant"] = httpx.get(
                settings.qdrant_url.rstrip("/") + "/readyz",
                headers={"api-key": qdrant_key} if qdrant_key else {},
                timeout=2,
            ).is_success
        except httpx.HTTPError:
            pass
        try:
            checks["integrations"] = all(
                importlib.util.find_spec(name) is not None
                for name in (settings.data_module, settings.rag_module)
            )
        except (ImportError, ValueError, AttributeError):
            pass
        return JSONResponse(
            status_code=200 if all(checks.values()) else 503,
            content={"status": "ready" if all(checks.values()) else "not_ready", "checks": checks},
        )

    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(chat_router, prefix="/api/v1")
    app.include_router(documents_router, prefix="/api/v1")

    def openapi():
        if app.openapi_schema is None:
            schema = get_openapi(
                title=app.title, version=app.version, description=app.description, routes=app.routes
            )
            for operations in schema["paths"].values():
                for operation in operations.values():
                    if not isinstance(operation, dict):
                        continue
                    requirements = operation.get("security", [])
                    schemes = {key for requirement in requirements for key in requirement}
                    if {"APIKeyCookie", "APIKeyHeader"} <= schemes:
                        operation["security"] = [{"APIKeyCookie": [], "APIKeyHeader": []}]
            app.openapi_schema = schema
        return app.openapi_schema

    app.openapi = openapi
    return app
