import json
import re
from datetime import timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db, locked_row, now
from app.documents import eligible
from app.errors import AppError, IntegrationError
from app.models import ChatRequest, Conversation, Document, Message, uid
from app.pagination import paginate
from app.schemas import (
    ChatInput,
    ChatView,
    ConversationInput,
    ConversationView,
    MessageView,
    Page,
    RagRequest,
    RagResult,
)
from app.security import Identity, current_identity, digest, rate_limit, write_identity

router = APIRouter(tags=["Chat"])


def next_message_time(db, conversation_id):
    """Called while holding the conversation lock; retain strict chronological order."""
    latest = db.scalar(
        select(func.max(Message.created_at)).where(Message.conversation_id == conversation_id)
    )
    instant = now()
    return max(instant, latest + timedelta(microseconds=1)) if latest else instant


def owned_conversation(db, conversation_id, user_id, lock=False):
    query = select(Conversation).where(
        Conversation.id == str(conversation_id), Conversation.user_id == user_id
    )
    row = (
        locked_row(
            db,
            Conversation,
            Conversation.id == str(conversation_id),
            Conversation.user_id == user_id,
        )
        if lock
        else db.scalar(query)
    )
    if row is None:
        raise AppError(404, "not_found", "Conversation not found.")
    return row


def visible_sources(db, sources):
    output = []
    for source in sources:
        document = db.get(Document, source["document_id"])
        available = (
            document is not None and document.version == source["version"] and eligible(document)
        )
        output.append(
            {
                **source,
                "available": available,
                "excerpt": source["excerpt"]
                if available
                else "This source is no longer available.",
            }
        )
    return output


def chat_view(db, message):
    return ChatView(
        conversation_id=message.conversation_id,
        message_id=message.id,
        status=message.status,
        answer=message.content,
        sources=visible_sources(db, message.sources),
        created_at=message.created_at,
    )


def conversation_view(db, row):
    message_count = db.scalar(
        select(func.count()).select_from(Message).where(Message.conversation_id == row.id)
    ) or 0
    latest = db.scalar(
        select(Message)
        .where(Message.conversation_id == row.id)
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(1)
    )
    latest_answer = db.scalar(
        select(Message)
        .where(Message.conversation_id == row.id, Message.role == "assistant")
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(1)
    )
    return ConversationView(
        id=row.id,
        title=row.title,
        created_at=row.created_at,
        updated_at=latest.created_at if latest else row.created_at,
        message_count=message_count,
        last_status=latest_answer.status if latest_answer else None,
        preview=latest.content[:140] if latest else None,
    )

@router.post("/conversations", status_code=201, response_model=ConversationView)
def new_conversation(
    payload: ConversationInput,
    identity: Identity = Depends(write_identity),
    db: Session = Depends(get_db),
):
    row = Conversation(user_id=identity.user.id, title=payload.title)
    db.add(row)
    db.commit()
    return conversation_view(db, row)


@router.get("/conversations", response_model=Page[ConversationView])
def list_conversations(
    identity: Identity = Depends(current_identity),
    db: Session = Depends(get_db),
    limit: int = Query(20, ge=1, le=100),
    cursor: str | None = Query(None, max_length=1000),
):
    rows, next_cursor = paginate(
        db,
        select(Conversation).where(Conversation.user_id == identity.user.id),
        Conversation,
        limit,
        cursor,
        f"conversations:{identity.user.id}",
        descending=True,
    )
    return Page(
        items=[conversation_view(db, c) for c in rows],
        next_cursor=next_cursor,
    )


@router.get("/conversations/{conversation_id}/messages", response_model=Page[MessageView])
def list_messages(
    conversation_id: UUID,
    identity: Identity = Depends(current_identity),
    db: Session = Depends(get_db),
    limit: int = Query(20, ge=1, le=100),
    cursor: str | None = Query(None, max_length=1000),
):
    conversation = owned_conversation(db, conversation_id, identity.user.id)
    rows, next_cursor = paginate(
        db,
        select(Message).where(Message.conversation_id == conversation.id),
        Message,
        limit,
        cursor,
        f"messages:{conversation.id}",
    )
    return Page(
        items=[
            MessageView(
                id=m.id,
                role=m.role,
                content=m.content,
                status=m.status,
                sources=visible_sources(db, m.sources),
                created_at=m.created_at,
            )
            for m in rows
        ],
        next_cursor=next_cursor,
    )


def reserve_request(db, conversation_id, user_id, payload, settings):
    conversation = owned_conversation(db, conversation_id, user_id, lock=True)
    content_hash = digest(
        json.dumps(
            {"question": payload.question, "filters": payload.filters.model_dump()}, sort_keys=True
        )
    )
    request = db.scalar(
        select(ChatRequest).where(
            ChatRequest.conversation_id == conversation.id,
            ChatRequest.client_message_id == str(payload.client_message_id),
        )
    )
    if request and request.question_hash != content_hash:
        raise AppError(
            409, "idempotency_conflict", "This message ID was already used for different content."
        )
    if request and request.state == "completed":
        return request, db.get(Message, request.result_message_id)
    pending = list(
        db.scalars(
            select(ChatRequest).where(
                ChatRequest.conversation_id == conversation.id, ChatRequest.state == "pending"
            )
        )
    )
    for item in pending:
        if item.lease_until > now():
            raise AppError(
                409,
                "message_in_progress",
                "A response is already being generated for this conversation.",
            )
        item.state = "failed"
    if not request:
        if conversation.title in {"New conversation", "New Policy Inquiry"}:
            normalized_title = " ".join(payload.question.split())
            conversation.title = normalized_title[:77] + "..." if len(normalized_title) > 80 else normalized_title
        message = Message(
            conversation_id=conversation.id,
            role="user",
            content=payload.question,
            created_at=next_message_time(db, conversation.id),
        )
        db.add(message)
        db.flush()
        request = ChatRequest(
            conversation_id=conversation.id,
            client_message_id=str(payload.client_message_id),
            question_hash=content_hash,
            state="pending",
            user_message_id=message.id,
        )
        db.add(request)
    request.state = "pending"
    request.attempt_token = uid()
    request.lease_until = now() + timedelta(seconds=settings.chat_lease_seconds)
    db.commit()  # Release the row lock while the model works.
    return request, None


def checked_sources(db, result, allowed, filters):
    citations = []
    for number, source in enumerate(result.sources, 1):
        document = db.scalar(
            select(Document)
            .where(Document.id == str(source.document_id))
            .execution_options(populate_existing=True)
        )
        key = (str(source.document_id), source.version)
        if key not in allowed:
            raise IntegrationError(
                "invalid_citation", "The answer contained an unauthorized source."
            )
        if not document or document.version != source.version or not eligible(document, filters):
            raise IntegrationError(
                "source_changed", "A source changed while answering. Please retry."
            )
        if source.locator.kind != document.file_type:
            raise IntegrationError(
                "invalid_citation", "The answer contained an invalid source location."
            )
        citations.append(
            {
                **source.model_dump(mode="json"),
                "title": document.title,
                "citation_id": str(number),
                "available": True,
                "url": f"/api/v1/documents/{document.id}/file?version={document.version}",
                "academic_year": document.metadata_json.get("academic_year"),
            }
        )
    references = set(re.findall(r"\[(\d+)\]", result.answer))
    expected = {str(n) for n in range(1, len(citations) + 1)}
    if references != expected:
        raise IntegrationError(
            "invalid_citation", "Answer references do not match its source list."
        )
    return citations


@router.post("/conversations/{conversation_id}/messages", response_model=ChatView)
def answer(
    conversation_id: UUID,
    payload: ChatInput,
    request: Request,
    identity: Identity = Depends(write_identity),
    db: Session = Depends(get_db),
):
    settings = request.app.state.settings
    owned_conversation(db, conversation_id, identity.user.id)
    rate_limit(db, "chat", identity.user.id, settings.chat_per_minute)
    attempt, cached = reserve_request(db, conversation_id, identity.user.id, payload, settings)
    if cached:
        return chat_view(db, cached)
    attempt_id, attempt_token = attempt.id, attempt.attempt_token
    documents = [
        d
        for d in db.scalars(select(Document).where(Document.status == "ready"))
        if eligible(d, payload.filters)
    ]
    allowed = {(d.id, d.version) for d in documents}
    history = list(
        db.scalars(
            select(Message)
            .where(
                Message.conversation_id == str(conversation_id),
                Message.id != attempt.user_message_id,
            )
            .order_by(Message.created_at.desc(), Message.id.desc())
            .limit(6)
        )
    )
    rag_request = RagRequest(
        question=payload.question,
        history=[{"role": m.role, "content": m.content} for m in reversed(history)],
        eligible_documents=[{"document_id": d.id, "version": d.version} for d in documents],
        filters=payload.filters,
    )
    db.commit()  # Do not hold a read transaction while waiting on a provider.
    try:
        if not allowed:
            result = RagResult(
                status="insufficient_evidence",
                answer="I could not find this information in the available documents.",
            )
        else:
            result = RagResult.model_validate(request.app.state.bridge.answer(rag_request))
        # Serialize final persistence with retries and concurrent messages.
        owned_conversation(db, conversation_id, identity.user.id, lock=True)
        fresh = db.scalar(
            select(ChatRequest)
            .where(ChatRequest.id == attempt_id)
            .execution_options(populate_existing=True)
        )
        if fresh.attempt_token != attempt_token or fresh.state != "pending":
            raise AppError(
                409, "attempt_expired", "This request was superseded. Reload the conversation."
            )
        sources = checked_sources(db, result, allowed, payload.filters)
        message = Message(
            conversation_id=str(conversation_id),
            role="assistant",
            content=result.answer,
            status=result.status,
            sources=sources,
            created_at=next_message_time(db, str(conversation_id)),
        )
        db.add(message)
        db.flush()
        fresh.state = "completed"
        fresh.result_message_id = message.id
        db.commit()
        return chat_view(db, message)
    except Exception as exc:
        db.rollback()
        owned_conversation(db, conversation_id, identity.user.id, lock=True)
        fresh = db.scalar(
            select(ChatRequest)
            .where(ChatRequest.id == attempt_id)
            .execution_options(populate_existing=True)
        )
        if fresh.attempt_token == attempt_token and fresh.state == "pending":
            fresh.state = "failed"
            db.commit()
        if isinstance(exc, IntegrationError):
            raise AppError(
                504 if exc.code == "integration_timeout" else 503, exc.code, exc.message
            ) from exc
        if isinstance(exc, ValidationError):
            raise AppError(
                503, "invalid_integration_output", "The RAG integration returned invalid output."
            ) from exc
        raise






