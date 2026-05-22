"""Shared slowapi limiter — imported by main.py (middleware setup)
and by individual routers that need @limiter.limit() decorators."""
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
