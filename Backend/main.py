from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

load_dotenv()

# ── Rate limiter (shared across all routers via app.state) ─────────
from rate_limit import limiter

# FIX: imports match actual file locations in Backend/
from database import init_db
from routers import players, matches, auth, leaderboard, backup

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(title="Storm Fantasy API", version="1.0.0", lifespan=lifespan)

# Attach limiter and its error handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "https://stormfantasy.gg"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(auth.router,        prefix="/api/auth",        tags=["auth"])
app.include_router(players.router,     prefix="/api/players",     tags=["players"])
app.include_router(matches.router,     prefix="/api/match",       tags=["matches"])
app.include_router(leaderboard.router, prefix="/api/leaderboard", tags=["leaderboard"])
app.include_router(backup.router,      prefix="/api/admin",       tags=["admin"])

@app.get("/health")
async def health():
    return {"status": "ok"}