"""
Central logging configuration for FoodFlow backend.

Usage in any module:
    from services.logger import get_logger
    logger = get_logger(__name__)

Log level is controlled by the LOG_LEVEL env var (default: INFO).
Set LOG_LEVEL=WARNING in CI/AI runs to silence debug noise.

Every log line includes the current request ID automatically (set by
RequestIDMiddleware in main.py). When no request is active the ID shows as "-".

Sensitive fields (password, token, api_key, secret, hash, authorization) are
automatically scrubbed from log messages before output.
"""

import logging
import os
import re
import sys

# Regex that matches: <sensitive_key><separator><value>
# Covers formats like: password=abc123, "password": "abc", token=Bearer xxx
# Separator MUST include = or : so plain English ("secret is weak") isn't matched.
_SENSITIVE_PATTERN = re.compile(
    r"(password|token|api_key|secret|hash|authorization)"
    r"(\s*[=:][\"'\s]*)"
    r"([^\s\"',}\]\n]+)",
    re.IGNORECASE,
)
_REDACTED = r"\1\2***REDACTED***"


def _scrub(message: str) -> str:
    return _SENSITIVE_PATTERN.sub(_REDACTED, message)


class _RequestIDFilter(logging.Filter):
    """Injects the current request ID into every log record."""

    def filter(self, record: logging.LogRecord) -> bool:
        from services.request_id import get_request_id
        record.request_id = get_request_id()
        # Scrub sensitive data from the message (f-strings land in msg directly)
        if isinstance(record.msg, str):
            record.msg = _scrub(record.msg)
        return True


def setup_logging() -> None:
    """Call once at startup from main.py."""
    level = os.getenv("LOG_LEVEL", "INFO").upper()

    handler = logging.StreamHandler(sys.stdout)
    handler.addFilter(_RequestIDFilter())
    handler.setFormatter(logging.Formatter(
        fmt="%(asctime)s %(levelname)-8s [%(request_id)s] %(name)-20s %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    ))

    root = logging.getLogger()
    root.setLevel(level)
    root.handlers.clear()
    root.addHandler(handler)

    # Silence noisy third-party libraries
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)

    logging.getLogger(__name__).info(f"Logging initialized at level: {level}")


def get_logger(name: str) -> logging.Logger:
    """Return a named logger. Pass __name__ from the calling module."""
    return logging.getLogger(name)
