from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    allowed_origins: str = "http://localhost:8080"
    database_url: str
    jwt_secret: str
    jwt_expire_minutes: int = 480
    anthropic_api_key: str = ""

    class Config:
        env_file = ".env"


settings = Settings()

from routers import auth, tables, orders, menu, chat, recommend
from routers import dashboard, sales, stock, providers, purchases, notifications, inventory, stats, recipes
from routers import products, costs, plate_calculator, imports, audit, categories
from services.db import engine
from services.audit import ensure_table as ensure_audit_table

ensure_audit_table(engine)

app = FastAPI(title="FoodFlow API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.allowed_origins.strip().split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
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
    return {"status": "ok"}
