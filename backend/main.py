# run locally the backend with: python -m uvicorn main:app --reload --port 8000
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic_settings import BaseSettings
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from sqlalchemy import text as sql_text

from services.logger import setup_logging, get_logger
from services.rate_limiter import limiter
from services.request_id import new_request_id, set_request_id, get_request_id

setup_logging()
logger = get_logger(__name__)


class Settings(BaseSettings):
    allowed_origins: str = "http://localhost:8080"
    database_url: str
    jwt_secret: str
    jwt_expire_minutes: int = 60
    anthropic_api_key: str = ""

    class Config:
        env_file = ".env"


settings = Settings()
logger.info("FoodFlow backend starting up")

# ── .env sanity checks ────────────────────────────────────────────────────────
_WEAK_SECRETS = {"super_secret_key_123", "secret", "changeme", "your_secret_key", ""}
if settings.jwt_secret in _WEAK_SECRETS or len(settings.jwt_secret) < 32:
    raise RuntimeError("JWT_SECRET is weak or default — refusing to start. Set a strong secret (>=32 chars).")
if settings.anthropic_api_key in {"tu_api_key_aqui", ""}:
    logger.warning("[!] ANTHROPIC_API_KEY is not configured - AI features will not work")

from routers import auth, tables, orders, menu, chat, recommend
from routers import dashboard, sales, stock, providers, purchases, notifications, inventory, stats, recipes
from routers import products, costs, plate_calculator, imports, audit, categories
from services.db import engine
from services.audit import ensure_table as ensure_audit_table

# ── Startup DB connection check ───────────────────────────────────────────────
# Fail-open: log the error but don't crash. The server starts degraded and
# self-heals when the DB comes back. Each request will fail and log individually.
try:
    with engine.connect() as conn:
        conn.execute(sql_text("SELECT 1"))
    logger.info("Database connection verified [ok]")
except Exception as e:
    logger.error(f"[!] Cannot reach database at startup - check DATABASE_URL: {e}")

try:
    ensure_audit_table(engine)
    logger.info("Audit table ready")
except Exception as e:
    logger.exception(f"Failed to initialize audit table: {e}")
    raise

app = FastAPI(title="FoodFlow API", version="0.1.0")

# ── Request ID middleware ─────────────────────────────────────────────────────
@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID") or new_request_id()
    set_request_id(req_id)
    logger.info(f">> {request.method} {request.url.path}")
    response = await call_next(request)
    response.headers["X-Request-ID"] = req_id
    logger.info(f"<< {request.method} {request.url.path} {response.status_code}")
    return response


# ── Rate limiting ─────────────────────────────────────────────────────────────
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    logger.warning(
        f"Rate limit exceeded on {request.method} {request.url.path} "
        f"from IP {request.client.host if request.client else 'unknown'}"
    )
    return JSONResponse(
        status_code=429,
        content={"detail": "Too many attempts. Please wait a moment and try again."},
    )


# ── Global error catch-all ────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(
        f"Unhandled exception on {request.method} {request.url.path}: {exc}"
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )

@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.allowed_origins.strip().split(",")],
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID", "ngrok-skip-browser-warning"],
)

app.include_router(auth.router,          prefix="/auth",          tags=["auth"])
app.include_router(tables.router,        prefix="/tables",        tags=["tables"])
app.include_router(orders.router,        prefix="/orders",        tags=["orders"])
app.include_router(menu.router,          prefix="/menu",          tags=["menu"])
app.include_router(chat.router,          prefix="/chat",          tags=["chat"])
app.include_router(recommend.router,     prefix="/recommend",     tags=["recommend"])
app.include_router(dashboard.router,     prefix="/dashboard",     tags=["dashboard"])
app.include_router(sales.router,         prefix="/sales",         tags=["sales"])
app.include_router(stock.router,         prefix="/stock",         tags=["stock"])
app.include_router(providers.router,     prefix="/providers",     tags=["providers"])
app.include_router(purchases.router,     prefix="/purchases",     tags=["purchases"])
app.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
app.include_router(inventory.router,     prefix="/inventory",     tags=["inventory"])
app.include_router(stats.router,         prefix="/stats",         tags=["stats"])
app.include_router(recipes.router,       prefix="/recipes",       tags=["recipes"])
app.include_router(products.router,      prefix="/products",      tags=["products"])
app.include_router(costs.router,         prefix="/costs",         tags=["costs"])
app.include_router(plate_calculator.router, prefix="/plate-calculator", tags=["plate-calculator"])
app.include_router(imports.router,       prefix="/import",        tags=["import"])
app.include_router(audit.router,         prefix="/audit",         tags=["audit"])
app.include_router(categories.router,    prefix="/categories",    tags=["categories"])


@app.get("/health")
def health():
    logger.debug("Health check called")
    return {"status": "ok"}
