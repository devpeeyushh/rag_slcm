import os
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import StudentProfile, User
from app.security import password_hasher

ORIGIN = "http://localhost:8000"
PASSWORD = "a-long-test-password"
ADMIN_PASSWORD = "a-different-admin-password"


class FakeBridge:
    """Controlled test double only; never loaded by the running application."""

    def __init__(self):
        self.requests = []
        self.processed = []
        self.response = None
        self.failure = None
        self.on_answer = None

    def answer(self, request):
        self.requests.append(request)
        if self.on_answer:
            self.on_answer()
        if self.failure:
            raise self.failure
        if self.response is not None:
            return self.response
        doc = request.eligible_documents[0]
        return {
            "status": "answered",
            "answer": "Use the student portal. [1]",
            "sources": [
                {
                    "document_id": str(doc.document_id),
                    "version": doc.version,
                    "chunk_id": str(uuid4()),
                    "title": "A title the backend must replace",
                    "locator": {"kind": "txt", "line_start": 1, "line_end": 1},
                    "excerpt": "Submit applications through the student portal.",
                }
            ],
        }

    def process(self, payload):
        self.processed.append(payload)
        if self.failure:
            raise self.failure
        return {
            "document_id": payload["document_id"],
            "version": 1,
            "chunk_count": 1,
            "collection_name": "slcm_docs_v1",
            "embedding_model": "text-embedding-3-small",
        }


@pytest.fixture
def app(tmp_path):
    # CI can exercise the exact same suite on an isolated PostgreSQL test database.
    url = os.environ.get("TEST_DATABASE_URL", f"sqlite:///{tmp_path / 'test.db'}")
    settings = Settings(
        _env_file=None,
        environment="test",
        session_server_key="test-key-" * 8,
        database_url=url,
        upload_dir=tmp_path / "uploads",
        app_origin=ORIGIN,
        cookie_secure=False,
        login_per_minute=100,
        upload_per_minute=100,
        chat_per_minute=100,
    )
    application = create_app(settings)
    # TEST_DATABASE_URL is destructive and MUST name a disposable test database.
    if not url.startswith("sqlite") and "test" not in url.rsplit("/", 1)[-1].lower():
        raise RuntimeError("TEST_DATABASE_URL must name a dedicated test database")
    if not url.startswith("sqlite"):
        Base.metadata.drop_all(application.state.engine)
        with application.state.engine.begin() as connection:
            connection.exec_driver_sql("DROP TABLE IF EXISTS alembic_version")
    config = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    config.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    command.upgrade(config, "head")
    with application.state.sessions() as db:
        for index, (email, role, password) in enumerate(
            [
                ("admin@example.test", "admin", ADMIN_PASSWORD),
                ("student1@example.test", "student", PASSWORD),
                ("student2@example.test", "student", PASSWORD),
            ]
        ):
            user = User(
                name=f"Test {index}",
                email=email,
                role=role,
                password_hash=password_hasher.hash(password),
            )
            db.add(user)
            db.flush()
            if role == "student":
                db.add(
                    StudentProfile(user_id=user.id, department="CSE", semester=5, demo_data=True)
                )
        db.commit()
    application.state.bridge = FakeBridge()
    yield application
    application.state.engine.dispose()


@pytest.fixture
def client(app):
    with TestClient(app) as client:
        yield client


def login(client, email="student1@example.test", password=PASSWORD):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
        headers={"Origin": ORIGIN},
    )
    assert response.status_code == 200, response.text
    client.headers.update({"Origin": ORIGIN, "X-CSRF-Token": response.json()["csrf_token"]})
    return response.json()


def upload(client, text="Submit applications through the student portal.", **metadata):
    import json

    response = client.post(
        "/api/v1/documents",
        files={"file": ("rules.txt", text.encode(), "text/plain")},
        data={"metadata": json.dumps({"title": "Official rules", **metadata})},
    )
    assert response.status_code == 202, response.text
    return response.json()


def conversation(client):
    response = client.post("/api/v1/conversations", json={"title": "Scholarships"})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def send(client, conversation_id, **values):
    return client.post(
        f"/api/v1/conversations/{conversation_id}/messages",
        json={"client_message_id": str(uuid4()), "question": "Where do I apply?", **values},
    )


def user_id(app, email):
    with app.state.sessions() as db:
        return db.scalar(select(User.id).where(User.email == email))
