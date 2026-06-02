"""
Rate limiter instance — shared across the app.

Lives here (not in main.py) to avoid circular imports:
main.py imports routers, routers import services, so the
limiter must be in services, not main.

Default storage: in-memory (fine for a single-process server).
For multi-worker deployments swap to Redis:
    from slowapi import Limiter
    limiter = Limiter(key_func=get_remote_address, storage_uri="redis://localhost:6379")
"""

from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
