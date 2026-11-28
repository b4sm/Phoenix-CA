"""
Phoenix CA – FastAPI application entry point.
"""
import logging
from uuid import UUID
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.ws.agent_handler import handle_agent_ws
from app.ws.dashboard_handler import handle_dashboard_ws

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Phoenix CA starting up…")
    # Ensure MinIO buckets exist
    try:
        from app.services.storage import storage_service
        storage_service.ensure_buckets()
    except Exception as e:
        log.warning("MinIO bucket check failed: %s", e)

    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="Phoenix CA – Compromise Assessment Platform",
        version="1.1.0",
        description="Central platform for agent-based YARA + Hayabusa compromise assessments.",
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    # ── CORS ──────────────────────────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── REST API ──────────────────────────────────────────────────────────
    app.include_router(api_router)

    # ── WebSocket: agent connections ──────────────────────────────────────
    @app.websocket("/ws/agent/{agent_id}")
    async def agent_ws(agent_id: UUID, ws: WebSocket):
        await handle_agent_ws(agent_id, ws)

    # ── WebSocket: dashboard live feed ────────────────────────────────────
    @app.websocket("/ws/dashboard")
    async def dashboard_ws(ws: WebSocket):
        await handle_dashboard_ws(ws)

    # ── Health ────────────────────────────────────────────────────────────
    # Must be under /api/ so nginx proxies it to the backend (not Next.js)
    @app.get("/api/health", tags=["meta"])
    async def health():
        return JSONResponse({"status": "ok", "version": "1.1.0"})

    return app


app = create_app()

