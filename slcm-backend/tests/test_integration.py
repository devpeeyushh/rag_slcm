import json
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from types import SimpleNamespace
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect

from app.db import now
from app.integration_runner import execute
from app.models import WorkerHeartbeat
from app.schemas import DocumentBundle, Locator, RagResult
from app.worker import Worker
from scripts.make_examples import write_examples
from tests.conftest import ADMIN_PASSWORD, conversation, login, send, upload


def test_simultaneous_requests_have_one_winner(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    upload(client)
    Worker(app.state.sessions, app.state.settings, app.state.bridge).run_once()
    login(client)
    conv = conversation(client)
    second = TestClient(app)
    second.cookies.update(client.cookies)
    second.headers.update(client.headers)
    entered, release = Event(), Event()

    def wait_for_release():
        entered.set()
        assert release.wait(10)

    app.state.bridge.on_answer = wait_for_release
    with ThreadPoolExecutor(max_workers=1) as executor:
        pending = executor.submit(send, second, conv)
        assert entered.wait(10)
        try:
            assert send(client, conv).status_code == 409
        finally:
            release.set()
        assert pending.result(timeout=10).status_code == 200
    second.close()


def test_two_workers_cannot_claim_one_job(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    upload(client)
    workers = [Worker(app.state.sessions, app.state.settings, app.state.bridge) for _ in range(2)]
    with ThreadPoolExecutor(max_workers=2) as executor:
        claimed = list(executor.map(lambda worker: worker.claim(), workers))
    assert sum(item is not None for item in claimed) == 1


def test_readiness_names_missing_dependencies(client, app, monkeypatch):
    monkeypatch.setattr(
        "app.main.httpx.get", lambda *args, **kwargs: SimpleNamespace(is_success=True)
    )
    monkeypatch.setattr("app.main.importlib.util.find_spec", lambda name: object())
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 503 and response.json()["checks"]["worker"] is False
    with app.state.sessions() as db:
        db.add(WorkerHeartbeat(id=str(uuid4()), updated_at=now()))
        db.commit()
    assert client.get("/api/v1/health/ready").status_code == 200
    assert client.get("/api/v1/health/live").json()["status"] == "ok"


def test_migrations_match_models_and_downgrade(app):
    config = Config("alembic.ini")
    config.set_main_option("sqlalchemy.url", app.state.settings.database_url.replace("%", "%%"))
    command.check(config)
    command.downgrade(config, "base")
    assert set(inspect(app.state.engine).get_table_names()) <= {"alembic_version"}
    command.upgrade(config, "head")
    assert "users" in inspect(app.state.engine).get_table_names()


def test_package_boundary_checks_metadata_and_model_configuration(app, tmp_path, monkeypatch):
    write_examples(tmp_path)
    bundle = json.loads((tmp_path / "document_bundle.json").read_text())
    metadata = json.loads((tmp_path / "parse_metadata.json").read_text())
    fake = SimpleNamespace(
        parse_document=lambda path, meta: bundle,
        index_document=lambda value: {
            "document_id": value["document_id"],
            "version": 1,
            "chunk_count": 1,
            "collection_name": "slcm_docs_v1",
            "embedding_model": "text-embedding-3-small",
        },
    )
    monkeypatch.setattr("app.integration_runner.module", lambda name: fake)
    payload = {"metadata": metadata, "file_path": str(tmp_path / "synthetic_rules.txt")}
    result = execute("ingest", payload, app.state.settings)
    assert result["chunk_count"] == 1
    bundle["title"] = "Changed trusted title"
    with pytest.raises(ValueError, match="trusted metadata"):
        execute("ingest", payload, app.state.settings)


def test_schemas_reject_bad_locators_and_unsupported_answers(tmp_path):
    write_examples(tmp_path)
    DocumentBundle.model_validate_json((tmp_path / "document_bundle.json").read_text())
    RagResult.model_validate_json((tmp_path / "rag_result.json").read_text())
    for locator in [
        {"kind": "pdf"},
        {"kind": "docx", "page": 3},
        {"kind": "txt", "line_start": 4, "line_end": 2},
    ]:
        with pytest.raises(ValueError):
            Locator.model_validate(locator)
    with pytest.raises(ValueError):
        RagResult(status="answered", answer="Unsupported", sources=[])


def test_multipart_body_limit_without_content_length(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    # Exceed the ASGI limit, not only the per-file endpoint limit.
    size = app.state.settings.max_upload_bytes + 70000
    response = client.post(
        "/api/v1/documents",
        content=iter(
            [
                b'--slcm\r\nContent-Disposition: form-data; name="file"; filename="large.txt"\r\n\r\n',
                b"x" * size,
                b"\r\n--slcm--\r\n",
            ]
        ),
        headers={"Content-Type": "multipart/form-data; boundary=slcm"},
    )
    assert response.status_code == 413


def test_clock_ticks_do_not_reorder_messages(client, app, monkeypatch):
    login(client)
    conv = conversation(client)
    instant = now()
    monkeypatch.setattr("app.routes_chat.now", lambda: instant)
    for i in range(3):
        assert send(client, conv, question=f"Question {i}").status_code == 200
    items = client.get(f"/api/v1/conversations/{conv}/messages").json()["items"]
    assert [m["role"] for m in items] == ["user", "assistant"] * 3
    assert [m["content"] for m in items if m["role"] == "user"] == [
        "Question 0",
        "Question 1",
        "Question 2",
    ]
    assert all(a["created_at"] < b["created_at"] for a, b in zip(items, items[1:], strict=False))


def test_openapi_matches_runtime_auth_and_error_envelope(app):
    schema = app.openapi()
    operation = schema["paths"]["/api/v1/conversations"]["post"]
    assert operation["security"] == [{"APIKeyCookie": [], "APIKeyHeader": []}]
    assert operation["responses"]["422"]["content"]["application/json"]["schema"]["$ref"].endswith(
        "ErrorEnvelope"
    )
    assert schema["paths"]["/api/v1/health/ready"]["get"]["responses"]["503"]["content"][
        "application/json"
    ]["schema"]["$ref"].endswith("HealthReady")
