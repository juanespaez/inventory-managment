from pydantic import BaseModel


class ReorderRequest(BaseModel):
    restaurant_id: str
    product_id: str


class ReorderResponse(BaseModel):
    product_id: str
    product_name: str
    stock_g: float
    avg_daily_g: float
    days_remaining: float | None
    suggested_order_g: float


class ShiftRequest(BaseModel):
    restaurant_id: str
    shift: str          # "mañana" | "tarde" | "noche"
    day_of_week: int    # 0=Monday … 6=Sunday (Python weekday)


class ShiftResponse(BaseModel):
    shift: str
    day_of_week: int
    ingredients: list[dict]


class EodResponse(BaseModel):
    top_sellers: list[dict]
    low_stock: list[dict]
