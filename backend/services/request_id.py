"""
Request ID context variable.

Each incoming request gets a UUID stored here via middleware.
Any code running within that request's async context can read it.
The logging filter (services/logger.py) injects it into every log line automatically.
"""

import uuid
from contextvars import ContextVar

_request_id: ContextVar[str] = ContextVar("request_id", default="-")


def set_request_id(value: str) -> None:
    _request_id.set(value)


def get_request_id() -> str:
    return _request_id.get()


def new_request_id() -> str:
    return str(uuid.uuid4())[:8]  # short 8-char prefix — readable in logs
