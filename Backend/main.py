from contextlib import asynccontextmanager
import os
from datetime import datetime, timezone
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

load_dotenv()

DEV_MODE = os.environ.get("DEV_MODE", "false").lower() == "true"

# ── Rate limiter (shared across all routers via app.state) ─────────
from rate_limit import limiter

# FIX: imports match actual file locations in Backend/
from database import init_db
from routers import players, matches, auth, leaderboard, backup, predictions, votes, tournament, events, stats

@asynccontextmanager
async def lifespan(app: FastAPI):
    _required = ["DATABASE_URL", "REDIS_URL", "ADMIN_NICKNAMES"]
    _missing = [k for k in _required if not os.getenv(k)]
    if _missing:
        raise RuntimeError(f"Missing required environment variables: {_missing}")
    await init_db()
    yield

app = FastAPI(
    title="Storm Fantasy API",
    version="1.0.0",
    lifespan=lifespan,
    # Hide API docs in production — exposes all routes/schemas to attackers
    docs_url="/docs"          if DEV_MODE else None,
    redoc_url="/redoc"        if DEV_MODE else None,
    openapi_url="/openapi.json" if DEV_MODE else None,
)

# Attach limiter and its error handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# On Vercel the frontend and API share one origin — no real CORS needed.
# FRONTEND_URL covers custom domain or *.vercel.app preview URLs.
_extra_origin = os.environ.get("FRONTEND_URL", "")
_origins = ["https://stormfantasy.gg"]
if DEV_MODE:
    # Include local dev servers only in development — never in production
    _origins += ["http://localhost:5173", "http://localhost:3000"]
if _extra_origin:
    _origins.append(_extra_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(auth.router,        prefix="/api/auth",        tags=["auth"])
app.include_router(players.router,     prefix="/api/players",     tags=["players"])
app.include_router(matches.router,     prefix="/api/match",       tags=["matches"])
app.include_router(leaderboard.router, prefix="/api/leaderboard", tags=["leaderboard"])
app.include_router(backup.router,      prefix="/api/admin",       tags=["admin"])
app.include_router(predictions.router, prefix="/api/predictions",  tags=["predictions"])
app.include_router(votes.router,       prefix="/api/votes",         tags=["votes"])
app.include_router(tournament.router,  prefix="/api/tournament",    tags=["tournament"])
app.include_router(events.router,      prefix="/api/events",         tags=["events"])
app.include_router(stats.router,       prefix="/api/stats",           tags=["stats"])

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach security headers to every response."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"]  = "nosniff"
    response.headers["X-Frame-Options"]          = "DENY"
    response.headers["Referrer-Policy"]          = "strict-origin-when-cross-origin"
    response.headers["X-XSS-Protection"]         = "1; mode=block"
    if not DEV_MODE:
        # HSTS: tell browsers to use HTTPS for 1 year
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.get("/api/health")
@limiter.limit("30/minute")
async def health(request: Request):
    """
    Extended health check — verifies DB and Redis connectivity.
    Returns 200 when both are reachable, 503 when either is degraded.
    Used by load-balancers, Docker health checks, and the admin panel.
    """
    from database import get_pool
    from services.redis_cache import get_redis

    checks: dict[str, str] = {}
    degraded = False

    # ── PostgreSQL ────────────────────────────────────────────────────
    try:
        pool = await get_pool()
        await pool.fetchval("SELECT 1")
        checks["db"] = "ok"
    except Exception as exc:
        # Hide internal details (connection strings, stack traces) from clients
        checks["db"] = f"error: {exc}" if DEV_MODE else "error: unhealthy"
        degraded = True

    # ── Redis ─────────────────────────────────────────────────────────
    try:
        r = get_redis()
        await r.ping()
        checks["redis"] = "ok"
    except Exception as exc:
        checks["redis"] = f"error: {exc}" if DEV_MODE else "error: unhealthy"
        degraded = True

    payload = {
        "status":     "degraded" if degraded else "ok",
        "checked_at": datetime.now(timezone.utc).isoformat(),
        **checks,
    }
    return JSONResponse(content=payload, status_code=503 if degraded else 200)