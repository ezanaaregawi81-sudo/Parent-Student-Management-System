import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth_utils import (
    ACCESS_COOKIE_NAME,
    CSRF_COOKIE_NAME,
    clear_failed_logins,
    create_access_token,
    ensure_password_fits,
    get_session_user,
    hash_password,
    limiter,
    record_failed_login,
    too_many_failed_logins,
    verify_password,
)
from app.config import ALLOWED_ORIGINS, IS_PRODUCTION, LOGIN_RATE_LIMIT
from app.database import get_db
from app.models import User
from app.schemas import CurrentPassword, NewPassword

router = APIRouter(tags=["Authentication"])

COOKIE_MAX_AGE = 60 * 60 * 24


class TokenResponse(BaseModel):
    session_type: str
    user_id: int
    role: str
    full_name: str
    must_change_password: bool
    csrf_token: str


class CurrentUserResponse(BaseModel):
    user_id: int
    username: str
    role: str
    full_name: str
    email: str
    must_change_password: bool


class CsrfTokenResponse(BaseModel):
    csrf_token: str


class ChangePasswordRequest(BaseModel):
    current_password: CurrentPassword
    new_password: NewPassword


def _cookie_options() -> dict:
    return {
        "httponly": True,
        "secure": IS_PRODUCTION,
        "samesite": "none" if IS_PRODUCTION else "lax",
        "path": "/",
    }


def start_session(response: Response, user: User) -> str:
    csrf_token = secrets.token_urlsafe(32)
    options = {**_cookie_options(), "max_age": COOKIE_MAX_AGE}
    response.set_cookie(ACCESS_COOKIE_NAME, create_access_token(user), **options)
    response.set_cookie(CSRF_COOKIE_NAME, csrf_token, **options)
    return csrf_token


def session_payload(user: User, csrf_token: str) -> dict:
    return {
        "session_type": "cookie",
        "user_id": user.id,
        "role": user.role.value,
        "full_name": user.full_name,
        "must_change_password": user.must_change_password,
        "csrf_token": csrf_token,
    }


@router.post("/token", response_model=TokenResponse)
@limiter.limit(LOGIN_RATE_LIMIT)
async def login_for_access_token(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") not in ALLOWED_ORIGINS:
        raise HTTPException(status_code=403, detail="This browser origin is not allowed to sign in.")

    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        try:
            body = await request.json()
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON request.") from exc
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="Credentials must be a JSON object.")
        username = body.get("username")
        password = body.get("password")
    else:
        form_data = await request.form()
        username = form_data.get("username")
        password = form_data.get("password")

    if not isinstance(username, str) or not isinstance(password, str) or not username or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username and password must be provided.",
        )
    username = username.strip()
    if len(username) > 50:
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    ensure_password_fits(password)

    if too_many_failed_logins(username):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed sign-in attempts for this account. Try again later.",
        )

    user = db.query(User).filter(User.username == username).first()
    if not user or not user.is_active or not verify_password(password, user.password_hash):
        record_failed_login(username)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )

    clear_failed_logins(username)
    return session_payload(user, start_session(response, user))


@router.get("/api/auth/csrf", response_model=CsrfTokenResponse)
def get_csrf_token(request: Request, response: Response):
    csrf_token = request.cookies.get(CSRF_COOKIE_NAME) or secrets.token_urlsafe(32)
    response.set_cookie(CSRF_COOKIE_NAME, csrf_token, max_age=COOKIE_MAX_AGE, **_cookie_options())
    return {"csrf_token": csrf_token}


@router.get("/api/auth/me", response_model=CurrentUserResponse)
def get_my_account(current_user: User = Depends(get_session_user)):
    return {
        "user_id": current_user.id,
        "username": current_user.username,
        "role": current_user.role.value,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "must_change_password": current_user.must_change_password,
    }


@router.post("/api/auth/change-password", response_model=TokenResponse)
def change_password(
    data: ChangePasswordRequest,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_session_user),
):
    ensure_password_fits(data.new_password)
    if not verify_password(data.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Your current password is incorrect.")
    if data.new_password == data.current_password:
        raise HTTPException(status_code=400, detail="The new password must be different from your current one.")

    current_user.password_hash = hash_password(data.new_password)
    current_user.must_change_password = False
    current_user.token_version += 1
    db.commit()
    db.refresh(current_user)

    return session_payload(current_user, start_session(response, current_user))


@router.post("/api/auth/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_session_user),
):
    # Bumping the version invalidates every token issued to this account,
    # including copies of the cookie held anywhere else.
    current_user.token_version += 1
    db.commit()
    response.delete_cookie(ACCESS_COOKIE_NAME, **_cookie_options())
    response.delete_cookie(CSRF_COOKIE_NAME, **_cookie_options())
    return {"message": "Logged out successfully."}
