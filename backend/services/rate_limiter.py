"""
Rate limiter instance — shared across the app.

Lives here (not in main.py) to avoid circular imports:
main.py imports routers, routers import services, so the
limiter must be in services, not main.

Default storage: in-memory (fine for a single-process server).
For multi-worker deployments swap to Redis:
    limiter = Limiter(key_func=_client_ip, storage_uri="redis://localhost:6379",
                      default_limits=["200/minute"])
"""

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address


def _client_ip(request: Request) -> str:
    # Render appends the real client IP as the right-most XFF entry.
    # The left-most entry is client-supplied and spoofable; always take the last.
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return get_remote_address(request)


limiter = Limiter(key_func=_client_ip, default_limits=["200/minute"])
