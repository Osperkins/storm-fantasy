"""Shared slowapi limiter — imported by main.py (middleware setup)
and by individual routers that need @limiter.limit() decorators.

Uses Redis (Upstash) as storage so rate limit counters are shared
across all serverless function instances on Vercel."""
import os
import logging
from slowapi import Limiter
from slowapi.util import get_remote_address

logger = logging.getLogger(__name__)

_redis_url = os.environ.get("REDIS_URL")

# On Vercel (serverless), each invocation is a separate process —
# in-memory counters don't survive between calls.
# Redis storage shares counters across all instances.
if _redis_url:
    limiter = Limiter(key_func=get_remote_address, storage_uri=_redis_url)
else:
    # Local dev without Redis — fall back to in-memory.
    # ⚠️  In-memory counters reset on every process restart — brute-force
    # protection is ineffective without a persistent Redis backend.
    logger.warning(
        "REDIS_URL is not set — rate limiter is running in-memory. "
        "Counters reset on every restart. Set REDIS_URL for production deployments."
    )
    limiter = Limiter(key_func=get_remote_address)
