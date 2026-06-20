from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from schemas.chat import ChatRequest, ChatResponse
from services.auth import CurrentUser, require_roles
from services.db import get_db, fetch_low_stock, fetch_recent_order_items, fetch_todays_costs
from services.claude_api import chat_with_context
from services.rate_limiter import limiter

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


def build_db_context(db: Session, restaurant_id: str) -> str:
    low_stock = fetch_low_stock(db, restaurant_id)
    recent_items = fetch_recent_order_items(db, restaurant_id)
    costs = fetch_todays_costs(db, restaurant_id)

    stock_lines = ", ".join(f"{r['name']} {r['quantity']:.1f} (mín {r['min_stock']:.1f})" for r in low_stock) or "ninguno"
    orders_lines = ", ".join(f"{r['qty']}x {r['name']}" for r in recent_items) or "ninguno"
    cost_total = sum(r["amount"] for r in costs)

    return (
        f"Stock bajo (top 10): {stock_lines}.\n"
        f"Últimos 20 pedidos: {orders_lines}.\n"
        f"Costos hoy: ${cost_total:,.0f} COP."
    )


@router.post("", response_model=ChatResponse)
@limiter.limit("10/minute")
def chat(request: Request, req: ChatRequest, user: CurrentUser, db: Session = Depends(get_db)):
    context = build_db_context(db, user.restaurant_id)
    reply = chat_with_context(req.message, context)
    return ChatResponse(reply=reply)
