import hashlib
import hmac
from dataclasses import dataclass
from datetime import timedelta

from fastapi import Depends, Request
from fastapi.security import APIKeyCookie, APIKeyHeader
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.db import get_db, now
from app.errors import AppError
from app.models import LoginSession, RateCounter, StudentProfile, User
from app.schemas import UserView

password_hasher = PasswordHash.recommended()
cookie = APIKeyCookie(name="slcm_session", auto_error=False)
csrf_header = APIKeyHeader(name="X-CSRF-Token", auto_error=False)


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def csrf_token(session_id: str, key: str) -> str:
    return hmac.new(key.encode(), session_id.encode(), hashlib.sha256).hexdigest()


def check_origin(request: Request):
    if request.headers.get("origin") != request.app.state.settings.app_origin:
        raise AppError(
            403, "invalid_origin", "Request must come from the configured frontend origin."
        )


@dataclass
class Identity:
    user: User
    session: LoginSession


def current_identity(
    request: Request, token: str | None = Depends(cookie), db: Session = Depends(get_db)
) -> Identity:
    if not token:
        raise AppError(401, "unauthenticated", "Please log in.")
    session = db.scalar(select(LoginSession).where(LoginSession.token_hash == digest(token)))
    if session is None or session.revoked_at or session.expires_at <= now():
        raise AppError(401, "session_expired", "Please log in again.")
    user = db.get(User, session.user_id)
    if user is None or not user.is_active:
        raise AppError(401, "unauthenticated", "Please log in.")
    return Identity(user, session)


def write_identity(
    request: Request,
    identity: Identity = Depends(current_identity),
    token: str | None = Depends(csrf_header),
) -> Identity:
    check_origin(request)
    expected = csrf_token(
        identity.session.id, request.app.state.settings.session_server_key.get_secret_value()
    )
    if not token or not hmac.compare_digest(expected, token):
        raise AppError(403, "invalid_csrf", "A valid CSRF token is required.")
    return identity


def admin_identity(identity: Identity = Depends(current_identity)):
    if identity.user.role != "admin":
        raise AppError(403, "forbidden", "Administrator access is required.")
    return identity


def admin_write(identity: Identity = Depends(write_identity)):
    if identity.user.role != "admin":
        raise AppError(403, "forbidden", "Administrator access is required.")
    return identity


def user_view(user: User, db: Session) -> UserView:
    profile = db.get(StudentProfile, user.id)
    return UserView(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        department=profile.department if profile else None,
        semester=profile.semester if profile else None,
    )


def rate_limit(db: Session, namespace: str, subject: str, limit: int):
    """Atomic, shared fixed-window limiter. Call before unrelated writes."""
    instant = now()
    window = int(instant.timestamp()) // 60
    key = f"{namespace}:{digest(subject)}:{window}"
    insert = pg_insert if db.bind.dialect.name == "postgresql" else sqlite_insert
    statement = (
        insert(RateCounter)
        .values(key=key, count=1, expires_at=instant + timedelta(minutes=2))
        .on_conflict_do_update(
            index_elements=[RateCounter.key], set_={"count": RateCounter.count + 1}
        )
        .returning(RateCounter.count)
    )
    count = db.execute(statement).scalar_one()
    db.commit()
    if count > limit:
        raise AppError(429, "rate_limited", "Too many requests. Try again in one minute.")
