import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db, now
from app.errors import AppError
from app.models import LoginSession, StudentProfile, User
from app.schemas import AuthView, LoginInput, StudentView
from app.security import (
    Identity,
    check_origin,
    csrf_token,
    current_identity,
    digest,
    password_hasher,
    rate_limit,
    user_view,
    write_identity,
)

router = APIRouter()
# Equal-cost verification for unknown accounts; this is not a usable credential.
DUMMY_HASH = password_hasher.hash(secrets.token_urlsafe(32))


@router.post("/auth/login", response_model=AuthView, tags=["Authentication"])
def login(payload: LoginInput, request: Request, response: Response, db: Session = Depends(get_db)):
    check_origin(request)
    settings = request.app.state.settings
    # Proxy headers are intentionally disabled in the shipped server command.
    address = request.client.host if request.client else "unknown"
    rate_limit(db, "login", address, settings.login_per_minute)
    user = db.scalar(select(User).where(User.email == payload.email))
    correct = password_hasher.verify(payload.password, user.password_hash if user else DUMMY_HASH)
    if not user or not user.is_active or not correct:
        raise AppError(401, "invalid_credentials", "Email or password is incorrect.")
    previous = request.cookies.get("slcm_session")
    if previous:
        old = db.scalar(select(LoginSession).where(LoginSession.token_hash == digest(previous)))
        if old:
            old.revoked_at = now()
    raw = secrets.token_urlsafe(48)
    session = LoginSession(
        user_id=user.id,
        token_hash=digest(raw),
        expires_at=now() + timedelta(hours=settings.session_hours),
    )
    db.add(session)
    db.commit()
    response.set_cookie(
        "slcm_session",
        raw,
        max_age=settings.session_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/api/v1",
    )
    return AuthView(
        user=user_view(user, db),
        csrf_token=csrf_token(session.id, settings.session_server_key.get_secret_value()),
    )


@router.get("/auth/me", response_model=AuthView, tags=["Authentication"])
def me(
    request: Request, identity: Identity = Depends(current_identity), db: Session = Depends(get_db)
):
    return AuthView(
        user=user_view(identity.user, db),
        csrf_token=csrf_token(
            identity.session.id, request.app.state.settings.session_server_key.get_secret_value()
        ),
    )


@router.post("/auth/logout", status_code=204, tags=["Authentication"])
def logout(
    response: Response, identity: Identity = Depends(write_identity), db: Session = Depends(get_db)
):
    identity.session.revoked_at = now()
    db.commit()
    response.delete_cookie("slcm_session", path="/api/v1")


@router.get("/students/me", response_model=StudentView, tags=["Students"])
def profile(identity: Identity = Depends(current_identity), db: Session = Depends(get_db)):
    profile = db.get(StudentProfile, identity.user.id)
    if not profile:
        raise AppError(404, "profile_not_found", "No student profile exists for this account.")
    return StudentView(
        id=identity.user.id,
        name=identity.user.name,
        email=identity.user.email,
        department=profile.department,
        semester=profile.semester,
        demo_data=profile.demo_data,
    )
