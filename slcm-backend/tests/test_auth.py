from datetime import timedelta

from sqlalchemy import select

from app.db import now
from app.models import LoginSession, User
from app.security import digest, password_hasher
from tests.conftest import ADMIN_PASSWORD, ORIGIN, PASSWORD, login


def test_login_cookie_profile_and_logout(client, app):
    response = login(client)
    assert response["user"]["role"] == "student"
    token = client.cookies.get("slcm_session")
    with app.state.sessions() as db:
        row = db.scalar(select(LoginSession))
        assert row.token_hash == digest(token)
        assert token not in row.token_hash
    assert client.get("/api/v1/auth/me").json()["csrf_token"] == response["csrf_token"]
    assert client.get("/api/v1/students/me").json()["demo_data"] is True
    assert client.post("/api/v1/auth/logout").status_code == 204
    client.cookies.set("slcm_session", token)
    assert client.get("/api/v1/auth/me").status_code == 401


def test_invalid_password_unknown_user_and_missing_origin(client):
    for email in ("student1@example.test", "unknown@example.test"):
        response = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "wrong"},
            headers={"Origin": ORIGIN},
        )
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "invalid_credentials"
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "student1@example.test", "password": PASSWORD}
        ).status_code
        == 403
    )


def test_csrf_origin_and_admin_authorization(client):
    login(client)
    assert (
        client.post("/api/v1/conversations", json={}, headers={"X-CSRF-Token": "bad"}).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/conversations", json={}, headers={"Origin": "https://evil.example"}
        ).status_code
        == 403
    )
    assert client.get("/api/v1/documents").status_code == 403
    assert (
        client.post(
            "/api/v1/documents", files={"file": ("a.txt", b"text")}, data={"metadata": "{}"}
        ).status_code
        == 403
    )


def test_expired_inactive_and_rotated_sessions(client, app):
    login(client)
    old = client.cookies.get("slcm_session")
    login(client)
    with app.state.sessions() as db:
        assert db.scalar(
            select(LoginSession).where(LoginSession.token_hash == digest(old))
        ).revoked_at
        current = db.scalar(select(LoginSession).where(LoginSession.revoked_at.is_(None)))
        current.expires_at = now() - timedelta(seconds=1)
        db.commit()
    assert client.get("/api/v1/auth/me").status_code == 401
    login(client)
    with app.state.sessions() as db:
        user = db.scalar(select(User).where(User.email == "student1@example.test"))
        user.is_active = False
        db.commit()
    assert client.get("/api/v1/auth/me").status_code == 401


def test_password_whitespace_is_significant(client, app):
    with app.state.sessions() as db:
        user = db.scalar(select(User).where(User.email == "student1@example.test"))
        user.password_hash = password_hasher.hash("  preserve this password  ")
        db.commit()
    login(client, password="  preserve this password  ")


def test_rate_limit_is_persistent_and_cookie_flags(client, app):
    app.state.settings.login_per_minute = 1
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.test", "password": ADMIN_PASSWORD},
        headers={"Origin": ORIGIN},
    )
    assert response.status_code == 200
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "path=/api/v1" in cookie
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.test", "password": ADMIN_PASSWORD},
        headers={"Origin": ORIGIN},
    )
    assert response.status_code == 429 and response.headers["retry-after"] == "60"


def test_validation_and_no_sensitive_errors(client):
    response = client.post("/api/v1/auth/login", json={"email": "x", "password": "secret"})
    assert response.status_code == 422
    assert "secret" not in response.text
    assert response.json()["error"]["request_id"] == response.headers["x-request-id"]
