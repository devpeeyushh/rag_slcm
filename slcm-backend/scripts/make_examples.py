import hashlib
import json
from pathlib import Path

from app.schemas import ChatView, DocumentBundle, ParseMetadata, RagRequest, RagResult


def write_examples(root: Path):
    root.mkdir(parents=True, exist_ok=True)
    text = "SYNTHETIC TEST FIXTURE - not a college policy.\nSubmit scholarship applications through the student portal.\n"
    (root / "synthetic_rules.txt").write_bytes(text.encode("utf-8"))
    identifier = "55555555-5555-4555-8555-555555555555"
    metadata = ParseMetadata(
        title="Synthetic Scholarship Guide",
        category="scholarships",
        document_id=identifier,
        version=1,
        sha256=hashlib.sha256(text.encode()).hexdigest(),
        file_type="txt",
    )
    bundle = DocumentBundle(
        **metadata.model_dump(),
        blocks=[
            {
                "block_id": "line-2",
                "text": text.splitlines()[1],
                "locator": {"kind": "txt", "line_start": 2, "line_end": 2},
            }
        ],
    )
    rag_request = RagRequest(
        question="Where do I submit a scholarship application?",
        eligible_documents=[{"document_id": identifier, "version": 1}],
    )
    rag_result = RagResult(
        status="answered",
        answer="Use the student portal. [1]",
        sources=[
            {
                "document_id": identifier,
                "version": 1,
                "chunk_id": "44444444-4444-4444-8444-444444444444",
                "title": metadata.title,
                "locator": bundle.blocks[0].locator,
                "excerpt": bundle.blocks[0].text,
            }
        ],
    )
    response = ChatView(
        conversation_id="22222222-2222-4222-8222-222222222222",
        message_id="33333333-3333-4333-8333-333333333333",
        status=rag_result.status,
        answer=rag_result.answer,
        sources=[
            {
                **rag_result.sources[0].model_dump(),
                "citation_id": "1",
                "url": f"/api/v1/documents/{identifier}/file?version=1",
            }
        ],
        created_at="2026-12-10T10:00:00Z",
    )
    examples = {
        "parse_metadata.json": metadata.model_dump(mode="json"),
        "document_bundle.json": bundle.model_dump(mode="json"),
        "rag_request.json": rag_request.model_dump(mode="json"),
        "rag_result.json": rag_result.model_dump(mode="json"),
        "chat_answered.json": response.model_dump(mode="json"),
        "chat_request.json": {
            "client_message_id": "11111111-1111-4111-8111-111111111111",
            "question": rag_request.question,
            "filters": {"category": "scholarships"},
        },
        "auth_response.json": {
            "user": {
                "id": "66666666-6666-4666-8666-666666666666",
                "name": "Synthetic Student",
                "email": "student1@example.test",
                "role": "student",
                "department": "CSE",
                "semester": 5,
            },
            "csrf_token": "fixture-only-not-a-real-token",
        },
        "empty_history.json": {"items": [], "next_cursor": None},
    }
    abstention = response.model_dump(mode="json")
    abstention.update(
        status="insufficient_evidence",
        answer="I could not find this information in the available documents.",
        sources=[],
    )
    examples["chat_insufficient_evidence.json"] = abstention
    conflict = response.model_dump(mode="json")
    second = {
        **conflict["sources"][0],
        "document_id": "77777777-7777-4777-8777-777777777777",
        "chunk_id": "88888888-8888-4888-8888-888888888888",
        "title": "Synthetic Alternative Guide",
        "citation_id": "2",
        "excerpt": "Submit scholarship applications to the office.",
        "url": "/api/v1/documents/77777777-7777-4777-8777-777777777777/file?version=1",
    }
    conflict.update(
        status="conflicting_evidence",
        answer="One guide says to use the portal [1], while another says to use the office [2]. Please clarify with the college.",
    )
    conflict["sources"].append(second)
    examples["chat_conflicting_evidence.json"] = conflict
    for status in ("queued", "processing", "ready", "failed", "retired", "cancelled"):
        examples[f"job_{status}.json"] = {
            "id": "99999999-9999-4999-8999-999999999999",
            "document_id": identifier,
            "status": status,
            "updated_at": "2026-12-10T10:00:00Z",
            "error": {"code": "needs_ocr", "message": "This document needs OCR."}
            if status == "failed"
            else None,
        }
    for code, message in [
        ("unauthenticated", "Please log in."),
        ("forbidden", "Administrator access is required."),
        ("rate_limited", "Too many requests. Try again in one minute."),
        ("integration_unavailable", "The RAG package is not installed correctly."),
        ("unsupported_type", "Only PDF, DOCX and TXT files are supported."),
        ("source_unavailable", "This source is no longer available."),
    ]:
        examples[f"error_{code}.json"] = {
            "error": {"code": code, "message": message, "request_id": "fixture-request-id"},
        }
    for filename, content in examples.items():
        (root / filename).write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")
