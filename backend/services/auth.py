from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
import bcrypt
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from main import settings

ALGORITHM = "HS256"


class TokenData(BaseModel):
    username: str
    role: str
    restaurant_id: str


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def authenticate(username: str, password: str, db: Session) -> dict | None:
    row = db.execute(
        text("SELECT * FROM users WHERE username = :u AND active = true"),
        {"u": username.lower()},
    ).mappings().first()
    if not row or not bcrypt.checkpw(password.encode(), row["password_hash"].encode()):
        return None
    return {
        "username": row["username"],
        "role": row["role"],
        "restaurant_id": str(row["restaurant_id"]),
        "display_name": row["display_name"],
    }


def create_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    return jwt.encode(payload, settings.jwt_secret, algorithm=ALGORITHM)


def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]) -> TokenData:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])
        return TokenData(
            username=payload["username"],
            role=payload["role"],
            restaurant_id=payload["restaurant_id"],
        )
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")


CurrentUser = Annotated[TokenData, Depends(get_current_user)]


def require_roles(*allowed: str):
    def _dep(user: TokenData = Depends(get_current_user)) -> TokenData:
        if user.role not in allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No autorizado")
        return user
    return _dep


ManagerUser = Annotated[TokenData, Depends(require_roles("manager"))]
WaiterOrManager = Annotated[TokenData, Depends(require_roles("waiter", "manager"))]
ChefOrManager = Annotated[TokenData, Depends(require_roles("chef", "manager"))]
