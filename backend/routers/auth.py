from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from services.auth import authenticate, create_token, revoke_token, CurrentUser
from services.db import get_db
from services.rate_limiter import limiter

router = APIRouter()


class LoginRequest(BaseModel):
    # max_length on password matters: bcrypt is intentionally slow,
    # a huge password string is a CPU DoS vector.
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)


class LoginResponse(BaseModel):
    token: str
    username: str
    role: str
    restaurant_id: str
    display_name: str


@router.post("/login", response_model=LoginResponse)
@limiter.limit("5/minute")  # max 5 login attempts per IP per minute
def login(request: Request, req: LoginRequest, db: Session = Depends(get_db)):
    user = authenticate(req.username, req.password, db)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales incorrectas")
    token = create_token(user)
    return LoginResponse(token=token, **user)


@router.post("/logout", status_code=204)
def logout(user: CurrentUser):
    revoke_token(user.jti)
    return None
