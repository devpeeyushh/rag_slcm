from datetime import timedelta
from uuid import uuid4

from sqlalchemy import select

from app.db import now
from app.errors import IntegrationError
from app.models import ChatRequest, Document, Message
from app.worker import Worker
from tests.conftest import ADMIN_PASSWORD, conversation, login, send, upload


def ready_document(client, app, **metadata):
    login(client, "admin@example.test", ADMIN_PASSWORD)
    item = upload(client, **metadata)
    Worker(app.state.sessions, app.state.settings, app.state.bridge).run_once()
    login(client)
    return item


def test_empty_corpus_abstains_without_calling_model(client, app):
    login(client)
    conv = conversation(client)
    result = send(client, conv)
    assert result.status_code == 200, result.text
    assert result.json()["status"] == "insufficient_evidence"
    assert result.json()["sources"] == [] and app.state.bridge.requests == []
    assert len(client.get(f"/api/v1/conversations/{conv}/messages").json()["items"]) == 2


def test_citations_and_idempotency(client, app):
    item = ready_document(client, app)
    conv = conversation(client)
    message_id = str(uuid4())
    first = send(client, conv, client_message_id=message_id)
    assert first.status_code == 200, first.text
    source = first.json()["sources"][0]
    assert source["title"] == "Official rules" and source["document_id"] == item["document_id"]
    assert client.get(source["url"]).status_code == 200
    second = send(client, conv, client_message_id=message_id)
    assert second.json() == first.json()
    assert len(app.state.bridge.requests) == 1
    assert (
        send(client, conv, client_message_id=message_id, question="Different question").status_code
        == 409
    )
    with app.state.sessions() as db:
        assert len(list(db.scalars(select(Message)))) == 2


def test_cross_student_access_and_scoped_pagination(client, app):
    login(client)
    conv = conversation(client)
    conversation(client)
    first = client.get("/api/v1/conversations?limit=1").json()
    assert len(first["items"]) == 1 and first["next_cursor"]
    second = client.get(
        "/api/v1/conversations", params={"limit": 1, "cursor": first["next_cursor"]}
    ).json()
    assert first["items"][0]["id"] != second["items"][0]["id"]
    login(client, "student2@example.test")
    assert client.get("/api/v1/conversations").json()["items"] == []
    assert client.get(f"/api/v1/conversations/{conv}/messages").status_code == 404
    assert send(client, conv).status_code == 404
    assert (
        client.get("/api/v1/conversations", params={"cursor": first["next_cursor"]}).status_code
        == 422
    )


def test_provider_failure_retry_has_no_duplicate_user_message(client, app):
    ready_document(client, app)
    conv = conversation(client)
    identifier = str(uuid4())
    app.state.bridge.failure = IntegrationError("integration_timeout", "Provider timed out.")
    response = send(client, conv, client_message_id=identifier)
    assert response.status_code == 504
    app.state.bridge.failure = None
    assert send(client, conv, client_message_id=identifier).status_code == 200
    with app.state.sessions() as db:
        assert len(list(db.scalars(select(Message)))) == 2


def test_unauthorized_source_and_bad_citation_rejected(client, app):
    ready_document(client, app)
    conv = conversation(client)
    app.state.bridge.response = {
        "status": "answered",
        "answer": "Wrong. [1]",
        "sources": [
            {
                "document_id": str(uuid4()),
                "version": 1,
                "chunk_id": str(uuid4()),
                "title": "bad",
                "locator": {"kind": "txt", "line_start": 1, "line_end": 1},
                "excerpt": "bad",
            }
        ],
    }
    response = send(client, conv)
    assert response.status_code == 503 and response.json()["error"]["code"] == "invalid_citation"
    app.state.bridge.response = {"status": "answered", "answer": "No sources", "sources": []}
    assert send(client, conv).status_code == 503


def test_retirement_during_answer_and_old_citation_visibility(client, app):
    item = ready_document(client, app)
    conv = conversation(client)
    assert send(client, conv).status_code == 200

    def retire():
        with app.state.sessions() as db:
            row = db.get(Document, item["document_id"])
            row.retired_at, row.status = now(), "retiring"
            db.commit()

    app.state.bridge.on_answer = retire
    response = send(client, conv)
    assert response.status_code == 503 and response.json()["error"]["code"] == "source_changed"
    messages = client.get(f"/api/v1/conversations/{conv}/messages").json()["items"]
    source = next(m for m in messages if m["role"] == "assistant")["sources"][0]
    assert source["available"] is False and "no longer" in source["excerpt"]
    assert client.get(source["url"]).status_code == 404


def test_filters_dates_and_unavailable_documents(client, app):
    ready_document(client, app, department="ECE", academic_year="2026-27")
    conv = conversation(client)
    assert (
        send(client, conv, filters={"department": "CSE"}).json()["status"]
        == "insufficient_evidence"
    )
    assert (
        send(client, conv, filters={"academic_year": "2025-26"}).json()["status"]
        == "insufficient_evidence"
    )
    with app.state.sessions() as db:
        doc = db.scalar(select(Document))
        doc.metadata_json = {**doc.metadata_json, "effective_date": "2099-01-01"}
        db.commit()
    assert send(client, conv).json()["status"] == "insufficient_evidence"
    assert app.state.bridge.requests == []


def test_concurrent_send_blocked_and_stale_request_recovered(client, app):
    ready_document(client, app)
    conv = conversation(client)

    def another_send():
        app.state.bridge.on_answer = None
        assert send(client, conv).status_code == 409

    app.state.bridge.on_answer = another_send
    assert send(client, conv).status_code == 200
    with app.state.sessions() as db:
        previous = db.scalar(select(ChatRequest))
        previous.state = "pending"
        previous.lease_until = now() - timedelta(seconds=1)
        db.commit()
    assert send(client, conv).status_code == 200


def test_history_bounded_and_isolated(client, app):
    ready_document(client, app)
    conv = conversation(client)
    for i in range(5):
        assert send(client, conv, question=f"Question {i}").status_code == 200
    history = app.state.bridge.requests[-1].history
    assert len(history) == 6 and history[0].content == "Question 1"
    login(client, "student2@example.test")
    other = conversation(client)
    assert send(client, other).status_code == 200
    assert app.state.bridge.requests[-1].history == []
