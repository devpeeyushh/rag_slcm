from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db, locked_row, now
from app.documents import eligible, safe_path, validate_upload
from app.errors import AppError
from app.models import Document, Job, User, uid
from app.pagination import paginate
from app.schemas import DocumentMetadata, DocumentView, JobView, Page, QueuedView
from app.security import Identity, admin_identity, admin_write, current_identity, rate_limit

router = APIRouter(tags=["Documents"])


def document_or_404(db, document_id, lock=False):
    statement = select(Document).where(Document.id == str(document_id))
    document = (
        locked_row(db, Document, Document.id == str(document_id)) if lock else db.scalar(statement)
    )
    if not document:
        raise AppError(404, "not_found", "Document not found.")
    return document


@router.post("/documents", status_code=202, response_model=QueuedView)
def upload(
    request: Request,
    file: Annotated[UploadFile, File()],
    metadata: Annotated[str, Form(max_length=10000)],
    identity: Identity = Depends(admin_write),
    db: Session = Depends(get_db),
):
    settings = request.app.state.settings
    rate_limit(db, "upload", identity.user.id, settings.upload_per_minute)
    try:
        fields = DocumentMetadata.model_validate_json(metadata)
    except ValidationError as exc:
        raise AppError(422, "validation_error", "Document metadata is invalid.") from exc
    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise AppError(413, "file_too_large", "The upload exceeds the configured size limit.")
    filename, kind, sha = validate_upload(file.filename or "", data, settings)
    existing = db.scalar(select(Document).where(Document.sha256 == sha))
    if existing:
        raise AppError(
            409, "duplicate_document", f"This file already exists as document {existing.id}."
        )
    document_id = uid()
    relative = f"{document_id}.{kind}"
    path = safe_path(settings.upload_dir, relative)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    document = Document(
        id=document_id,
        title=fields.title,
        metadata_json=fields.model_dump(mode="json"),
        storage_path=relative,
        original_filename=filename,
        sha256=sha,
        file_type=kind,
        uploaded_by=identity.user.id,
        status="queued",
    )
    job = Job(document_id=document_id)
    try:
        db.add(document)
        db.flush()
        db.add(job)
        db.commit()
    except Exception as exc:
        db.rollback()
        path.unlink(missing_ok=True)
        if isinstance(exc, IntegrityError):
            raise AppError(
                409, "duplicate_document", "This file was uploaded concurrently."
            ) from exc
        raise
    return QueuedView(document_id=document_id, job_id=job.id, status="queued")


@router.get("/documents", response_model=Page[DocumentView])
def list_documents(
    identity: Identity = Depends(admin_identity),
    db: Session = Depends(get_db),
    limit: int = Query(20, ge=1, le=100),
    cursor: str | None = Query(None, max_length=1000),
):
    rows, next_cursor = paginate(db, select(Document), Document, limit, cursor, "documents")
    items = []
    for document in rows:
        metadata = document.metadata_json
        owner = db.get(User, document.uploaded_by)
        job_id = db.scalar(
            select(Job.id)
            .where(Job.document_id == document.id)
            .order_by(Job.created_at.desc())
            .limit(1)
        )
        items.append(
            DocumentView(
                id=document.id,
                title=document.title,
                category=metadata["category"],
                department=metadata.get("department", "ALL"),
                issuing_department=metadata.get("issuing_department"),
                academic_year=metadata.get("academic_year"),
                effective_date=metadata.get("effective_date"),
                expires_on=metadata.get("expires_on"),
                visibility=metadata.get("visibility", "students"),
                source_url=metadata.get("source_url"),
                version=document.version,
                status=document.status,
                original_filename=document.original_filename,
                file_type=document.file_type,
                uploaded_by=owner.name if owner else "Unknown",
                job_id=job_id,
                chunk_count=(document.index_info or {}).get("chunk_count", 0),
                retired_at=document.retired_at,
                created_at=document.created_at,
            )
        )
    return Page(items=items, next_cursor=next_cursor)

@router.get("/jobs/{job_id}", response_model=JobView)
def job_status(
    job_id: UUID, identity: Identity = Depends(admin_identity), db: Session = Depends(get_db)
):
    job = db.get(Job, str(job_id))
    if not job:
        raise AppError(404, "not_found", "Job not found.")
    document = db.get(Document, job.document_id)
    return JobView(
        id=job.id,
        document_id=job.document_id,
        status=job.status,
        error=job.error,
        updated_at=job.updated_at,
        chunk_count=(document.index_info or {}).get("chunk_count", 0) if document else 0,
    )


@router.post("/documents/{document_id}/retry", status_code=202, response_model=QueuedView)
def retry(
    document_id: UUID, identity: Identity = Depends(admin_write), db: Session = Depends(get_db)
):
    document = document_or_404(db, document_id, lock=True)
    if document.status not in {"failed", "retirement_failed"}:
        raise AppError(409, "job_conflict", "Only a failed operation can be retried.")
    retiring = document.retired_at is not None
    document.status = "retiring" if retiring else "queued"
    job = Job(document_id=document.id, job_type="retire" if retiring else "ingest")
    db.add(job)
    db.commit()
    return QueuedView(
        document_id=document.id, job_id=job.id, status="retiring" if retiring else "queued"
    )


@router.delete("/documents/{document_id}", status_code=202, response_model=QueuedView)
def retire(
    document_id: UUID, identity: Identity = Depends(admin_write), db: Session = Depends(get_db)
):
    document = document_or_404(db, document_id, lock=True)
    if document.retired_at:
        raise AppError(
            409,
            "already_retired",
            "Document has already been retired; retry failed cleanup if needed.",
        )
    document.retired_at = now()
    document.status = "retiring"
    # Cancel queued ingestion; an active ingestion is allowed to finish before cleanup.
    for old in db.scalars(
        select(Job).where(Job.document_id == document.id, Job.status == "queued")
    ):
        old.status = "cancelled"
        old.updated_at = now()
    job = Job(document_id=document.id, job_type="retire")
    db.add(job)
    db.commit()
    return QueuedView(document_id=document.id, job_id=job.id, status="retiring")


@router.get("/documents/{document_id}/file")
def source_file(
    document_id: UUID,
    request: Request,
    version: int = Query(1, ge=1),
    identity: Identity = Depends(current_identity),
    db: Session = Depends(get_db),
):
    document = document_or_404(db, document_id)
    if document.version != version or not eligible(document):
        raise AppError(404, "source_unavailable", "This source is no longer available.")
    path = safe_path(request.app.state.settings.upload_dir, document.storage_path)
    if not path.is_file():
        raise AppError(404, "source_unavailable", "The source file is unavailable.")
    media = {
        "pdf": "application/pdf",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "txt": "text/plain",
    }
    return FileResponse(
        path,
        media_type=media[document.file_type],
        filename=document.original_filename,
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"},
    )




