import hmac
import os
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import APIKeyCookie
from jose import JWTError, jwt
from limits import parse as parse_rate_limit
from limits.storage import storage_from_string
from limits.strategies import MovingWindowRateLimiter
from passlib.context import CryptContext
from passlib.exc import InvalidHashError, UnknownHashError
from slowapi import Limiter
from sqlalchemy.orm import Session

from app.config import (
    IS_PRODUCTION,
    LOGIN_FAILURE_LIMIT,
    MAX_PASSWORD_BYTES,
    RATE_LIMIT_STORAGE_URI,
    TRUSTED_PROXY_HOPS,
)
from app.database import get_db
from app.models import User, UserRole


SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    if IS_PRODUCTION:
        raise RuntimeError("SECRET_KEY must be configured in production.")
    SECRET_KEY = "development-only-secret-key-do-not-use-in-production"
if IS_PRODUCTION and len(SECRET_KEY) < 32:
    raise RuntimeError("SECRET_KEY must contain at least 32 characters in production.")

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours
ACCESS_COOKIE_NAME = "school_access_token"
CSRF_COOKIE_NAME = "school_csrf_token"
CSRF_HEADER_NAME = "X-CSRF-Token"
PASSWORD_CONTEXT = CryptContext(schemes=["bcrypt"], deprecated="auto")

session_cookie = APIKeyCookie(name=ACCESS_COOKIE_NAME, auto_error=False)


def client_ip(request: Request) -> str:
    # Proxies append the address they received the request from, so only the
    # last TRUSTED_PROXY_HOPS entries can be trusted; anything to their left
    # may have been supplied by the client.
    if TRUSTED_PROXY_HOPS > 0:
        forwarded = [
            entry.strip()
            for entry in request.headers.get("x-forwarded-for", "").split(",")
            if entry.strip()
        ]
        if len(forwarded) >= TRUSTED_PROXY_HOPS:
            return forwarded[-TRUSTED_PROXY_HOPS]
    return request.client.host if request.client else "unknown"


limiter = Limiter(key_func=client_ip, storage_uri=RATE_LIMIT_STORAGE_URI)

_failed_login_storage = storage_from_string(RATE_LIMIT_STORAGE_URI)
_failed_login_window = MovingWindowRateLimiter(_failed_login_storage)
_failed_login_limit = parse_rate_limit(LOGIN_FAILURE_LIMIT)


def too_many_failed_logins(username: str) -> bool:
    return not _failed_login_window.test(_failed_login_limit, "login-failures", username.lower())


def record_failed_login(username: str) -> None:
    _failed_login_window.hit(_failed_login_limit, "login-failures", username.lower())


def clear_failed_logins(username: str) -> None:
    _failed_login_window.clear(_failed_login_limit, "login-failures", username.lower())


def reset_rate_limits() -> None:
    limiter.reset()
    _failed_login_storage.reset()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return PASSWORD_CONTEXT.verify(plain_password, hashed_password)
    except (InvalidHashError, UnknownHashError, ValueError):
        return False


def hash_password(password: str) -> str:
    if len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise ValueError(f"Passwords must be no longer than {MAX_PASSWORD_BYTES} UTF-8 bytes.")
    return PASSWORD_CONTEXT.hash(password)


def ensure_password_fits(password: str) -> None:
    if len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password exceeds the supported maximum length.",
        )


def create_access_token(user: User, expires_delta: Optional[timedelta] = None) -> str:
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload = {
        "sub": user.username,
        "user_id": user.id,
        "role": user.role.value,
        "ver": user.token_version,
        "exp": expire,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_session_user(
    request: Request,
    token: Optional[str] = Depends(session_cookie),
    db: Session = Depends(get_db),
) -> User:
    """Authenticated user, even if they still have to replace a temporary password."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
    )
    if not token:
        raise credentials_exception

    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        csrf_cookie = request.cookies.get(CSRF_COOKIE_NAME, "")
        csrf_header = request.headers.get(CSRF_HEADER_NAME, "")
        if not csrf_cookie or not hmac.compare_digest(
            csrf_cookie.encode("utf-8"), csrf_header.encode("utf-8")
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF validation failed.",
            )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise credentials_exception
    user_id = payload.get("user_id")
    if user_id is None:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if user is None or not user.is_active or payload.get("ver") != user.token_version:
        raise credentials_exception
    return user


def get_current_user(user: User = Depends(get_session_user)) -> User:
    if user.must_change_password:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must change your temporary password before continuing.",
        )
    return user


def require_roles(allowed_roles: List[UserRole]):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource.",
            )
        return current_user

    return role_checker
