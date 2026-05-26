import os
import json
import redis.asyncio as aioredis

_redis: aioredis.Redis | None = None

def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(
            os.environ.get("REDIS_URL", "redis://localhost:6379"),
            decode_responses=True,
            max_connections=20,
            socket_timeout=5,
            socket_connect_timeout=5,
        )
    return _redis

async def cache_get(key: str):
    r = get_redis()
    val = await r.get(key)
    return json.loads(val) if val else None

async def cache_set(key: str, value, ttl: int = 300):
    r = get_redis()
    await r.setex(key, ttl, json.dumps(value))

async def cache_del(key: str):
    r = get_redis()
    await r.delete(key)