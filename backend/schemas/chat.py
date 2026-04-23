from pydantic import BaseModel


class ChatRequest(BaseModel):
    restaurant_id: str
    message: str


class ChatResponse(BaseModel):
    reply: str
