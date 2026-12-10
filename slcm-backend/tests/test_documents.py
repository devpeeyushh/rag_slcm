import io
import json
import zipfile
from datetime import timedelta
from uuid import uuid4

from app.db import now
from app.errors import IntegrationError
from app.integrations import PackageBridge
from app.models import Document, Job
from app.worker import Worker
from tests.conftest import ADMIN_PASSWORD, login, upload


def test_upload_process_download_retire(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client)
    assert client.get(f"/api/v1/jobs/{item['job_id']}").json()["status"] == "queued"
    worker = Worker(app.state.sessions, app.state.settings, app.state.bridge)
    assert worker.run_once()
    assert client.get(f"/api/v1/jobs/{item['job_id']}").json()["status"] == "ready"
    login(client)
    file = client.get(f"/api/v1/documents/{item['document_id']}/file")
    assert file.status_code == 200 and b"student portal" in file.content
    assert "attachment" in file.headers["content-disposition"]
    login(client, "admin@example.test", ADMIN_PASSWORD)
    result = client.delete(f"/api/v1/documents/{item['document_id']}")
    assert result.status_code == 202
    assert client.get(f"/api/v1/documents/{item['document_id']}/file").status_code == 404
    assert worker.run_once()
    assert client.get(f"/api/v1/jobs/{result.json()['job_id']}").json()["status"] == "retired"
    assert worker.run_once() is False


def test_duplicate_limits_bad_metadata_and_types(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    upload(client)
    common = {"data": {"metadata": json.dumps({"title": "Rules"})}}
    response = client.post(
        "/api/v1/documents",
        files={"file": ("x.txt", b"Submit applications through the student portal.")},
        **common,
    )
    assert response.status_code == 409
    for filename, data, expected in [
        ("x.exe", b"exe", 415),
        ("x.pdf", b"bad pdf", 422),
        ("x.docx", b"bad zip", 422),
        ("x.txt", b"", 422),
        ("x.txt", b"\xff", 422),
        ("x.txt", b"\x00", 422),
    ]:
        assert (
            client.post("/api/v1/documents", files={"file": (filename, data)}, **common).status_code
            == expected
        )
    assert (
        client.post(
            "/api/v1/documents",
            files={"file": ("x.txt", b"text")},
            data={"metadata": '{"title":"Rules","visibility":"admin"}'},
        ).status_code
        == 422
    )
    app.state.settings.max_upload_bytes = 4
    assert (
        client.post("/api/v1/documents", files={"file": ("x.txt", b"12345")}, **common).status_code
        == 413
    )


def test_docx_expansion_limit(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    contents = io.BytesIO()
    with zipfile.ZipFile(contents, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", "a" * 200)
    app.state.settings.max_expanded_bytes = 100
    response = client.post(
        "/api/v1/documents",
        files={"file": ("x.docx", contents.getvalue())},
        data={"metadata": '{"title":"Rules"}'},
    )
    assert response.status_code == 413


def test_failed_ingestion_retry_and_double_retry(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client)
    app.state.bridge.failure = IntegrationError("needs_ocr", "Needs OCR.")
    worker = Worker(app.state.sessions, app.state.settings, app.state.bridge)
    worker.run_once()
    assert client.get(f"/api/v1/jobs/{item['job_id']}").json()["error"]["code"] == "needs_ocr"
    response = client.post(f"/api/v1/documents/{item['document_id']}/retry")
    assert response.status_code == 202
    assert client.post(f"/api/v1/documents/{item['document_id']}/retry").status_code == 409
    app.state.bridge.failure = None
    worker.run_once()
    assert client.get(f"/api/v1/jobs/{response.json()['job_id']}").json()["status"] == "ready"


def test_recover_expired_lease_and_exhaustion(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client)
    worker = Worker(app.state.sessions, app.state.settings, app.state.bridge)
    claimed = worker.claim()
    assert claimed is not None
    assert Worker(app.state.sessions, app.state.settings, app.state.bridge).claim() is None
    with app.state.sessions() as db:
        job = db.get(Job, item["job_id"])
        job.lease_until = now() - timedelta(seconds=1)
        db.commit()
    worker.run_once()
    with app.state.sessions() as db:
        job = db.get(Job, item["job_id"])
        assert job.status == "ready" and job.attempts == 2
    second = upload(client, text="Another document")
    with app.state.sessions() as db:
        job = db.get(Job, second["job_id"])
        job.status = "processing"
        job.attempts = 3
        job.lease_until = now() - timedelta(seconds=1)
        db.commit()
    worker.run_once()
    with app.state.sessions() as db:
        job = db.get(Job, second["job_id"])
        assert job.status == "failed" and job.error["code"] == "attempts_exhausted"


def test_retire_during_ingestion_and_retry_failed_cleanup(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client)
    worker = Worker(app.state.sessions, app.state.settings, app.state.bridge)
    old_process = app.state.bridge.process

    def process(payload):
        assert client.delete(f"/api/v1/documents/{item['document_id']}").status_code == 202
        # Cleanup must wait while the ingestion lease is active.
        assert worker.claim() is None
        return old_process(payload)

    app.state.bridge.process = process
    worker.run_once()
    with app.state.sessions() as db:
        assert db.get(Document, item["document_id"]).status == "retiring"
    app.state.bridge.process = old_process
    app.state.bridge.failure = IntegrationError("integration_failed", "Cleanup unavailable.")
    worker.run_once()
    with app.state.sessions() as db:
        assert db.get(Document, item["document_id"]).status == "retirement_failed"
    assert client.post(f"/api/v1/documents/{item['document_id']}/retry").status_code == 202
    app.state.bridge.failure = None
    worker.run_once()
    with app.state.sessions() as db:
        assert db.get(Document, item["document_id"]).status == "retired"


def test_queued_ingestion_is_cancelled_by_retirement(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client)
    client.delete(f"/api/v1/documents/{item['document_id']}")
    with app.state.sessions() as db:
        assert db.get(Job, item["job_id"]).status == "cancelled"
    Worker(app.state.sessions, app.state.settings, app.state.bridge).run_once()
    assert app.state.bridge.processed[0]["operation"] == "retire"


def test_real_bridge_reports_missing_package(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client)
    app.state.settings.data_module = "nonexistent_slcm_parser_test"
    worker = Worker(app.state.sessions, app.state.settings, PackageBridge(app.state.settings))
    worker.run_once()
    result = client.get(f"/api/v1/jobs/{item['job_id']}").json()
    assert result["status"] == "failed"
    assert result["error"]["code"] == "integration_unavailable"


def test_paths_and_metadata_do_not_allow_escape(client, app):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    response = client.post(
        "/api/v1/documents",
        files={"file": ("../../escape.txt", b"safe text")},
        data={"metadata": '{"title":"Rules"}'},
    )
    assert response.status_code == 202
    with app.state.sessions() as db:
        document = db.get(Document, response.json()["document_id"])
        assert ".." not in document.storage_path
        assert document.original_filename == "escape.txt"
    assert client.get(f"/api/v1/jobs/{uuid4()}").status_code == 404
    assert client.get("/api/v1/documents?cursor=invalid").status_code == 422
