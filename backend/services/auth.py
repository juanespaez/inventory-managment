from datetime import datetime, timedelta, timezone
from typing import Annotated
import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
import bcrypt
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from main import settings
from services.logger import get_logger

logger = get_logger(__name__)

ALGORITHM = "HS256"

# In-memory denylist — resets on restart but prevents revocation gap within a session.
_revoked_jtis: set[str] = set()


class TokenData(BaseModel):
    username: str
    role: str
    restaurant_id: str
    jti: str


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


_DUMMY_HASH = bcrypt.hashpw(b"dummy", bcrypt.gensalt())


def authenticate(username: str, password: str, db: Session) -> dict | None:
    logger.info(f"Login attempt for user: {username!r}")
    try:
        row = db.execute(
            text("SELECT * FROM users WHERE username = :u AND active = true"),
            {"u": username.lower()},
        ).mappings().first()
    except Exception as e:
        logger.exception(f"DB error during authentication for user {username!r}: {e}")
        # Don't leak DB errors — equalize to generic auth failure
        bcrypt.checkpw(password.encode(), _DUMMY_HASH)
        return None

    if not row:
        logger.warning(f"Login failed — user not found or inactive: {username!r}")
        # Run dummy compare to equalize timing and prevent username enumeration
        bcrypt.checkpw(password.encode(), _DUMMY_HASH)
        return None

    if not bcrypt.checkpw(password.encode(), row["password_hash"].encode()):
        logger.warning(f"Login failed — wrong password for user: {username!r}")
        return None

    logger.info(f"Login successful: {username!r} (role={row['role']})")
    return {
        "username": row["username"],
        "role": row["role"],
        "restaurant_id": str(row["restaurant_id"]),
        "display_name": row["display_name"],
    }


def create_token(data: dict) -> str:
    payload = data.copy()
    payload["jti"] = uuid.uuid4().hex
    payload["exp"] = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    token = jwt.encode(payload, settings.jwt_secret, algorithm=ALGORITHM)
    logger.debug(f"JWT created for user: {data.get('username')!r}")
    return token


def revoke_token(jti: str) -> None:
    _revoked_jtis.add(jti)


def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]) -> TokenData:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])
        jti = payload.get("jti", "")
        if jti in _revoked_jtis:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token revocado")
        user = TokenData(
            username=payload["username"],
            role=payload["role"],
            restaurant_id=payload["restaurant_id"],
            jti=jti,
        )
        logger.debug(f"Token valid for user: {user.username!r} (role={user.role})")
        return user
    except HTTPException:
        raise
    except JWTError as e:
        logger.warning(f"Invalid JWT token: {e}")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")


CurrentUser = Annotated[TokenData, Depends(get_current_user)]


def require_roles(*allowed: str):
    def _dep(user: TokenData = Depends(get_current_user)) -> TokenData:
        if user.role not in allowed:
            logger.warning(
                f"Access denied for user {user.username!r} (role={user.role}) — required: {allowed}"
            )
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No autorizado")
        return user
    return _dep


ManagerUser = Annotated[TokenData, Depends(require_roles("manager"))]
WaiterOrManager = Annotated[TokenData, Depends(require_roles("waiter", "manager"))]
ChefOrManager = Annotated[TokenData, Depends(require_roles("chef", "manager"))]
