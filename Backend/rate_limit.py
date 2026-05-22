"""Shared slowapi limiter — imported by main.py (middleware setup)
and by individual routers that need @limiter.limit() decorators.

Uses Redis (Upstash) as storage so rate limit counters are shared
across all serverless function instances on Vercel."""
import os
from slowapi import Limiter
from slowapi.util import get_remote_address

_redis_url = os.environ.get("REDIS_URL")

# On Vercel (serverless), each invocation is a separate process —
# in-memory counters don't survive between calls.
# Redis storage shares counters across all instances.
if _redis_url:
    limiter = Limiter(key_func=get_remote_address, storage_uri=_redis_url)
else:
    # Local dev without Redis — fall back to in-memory
    limiter = Limiter(key_func=get_remote_address)
