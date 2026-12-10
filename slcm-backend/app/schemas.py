from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Category = Literal[
    "admissions", "academics", "exams", "fees", "scholarships", "placements", "general"
]
AnswerStatus = Literal["answered", "insufficient_evidence", "conflicting_evidence"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class LoginInput(StrictModel):
    # Passwords are opaque: never trim leading/trailing whitespace.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        if "@" not in value:
            raise ValueError("Email is invalid")
        return value.strip().lower()


class UserView(StrictModel):
    id: UUID
    name: str
    email: str
    role: Literal["student", "admin"]
    department: str | None
    semester: int | None


class AuthView(StrictModel):
    user: UserView
    csrf_token: str


class StudentView(StrictModel):
    id: UUID
    name: str
    email: str
    department: str
    semester: int
    demo_data: bool


class DocumentMetadata(StrictModel):
    title: str = Field(min_length=1, max_length=200)
    category: Category = "general"
    department: str = Field(default="ALL", pattern=r"^[A-Z0-9_-]{1,32}$")
    issuing_department: str | None = Field(default=None, min_length=1, max_length=120)
    academic_year: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}$")
    effective_date: date | None = None
    expires_on: date | None = None
    visibility: Literal["students"] = "students"
    source_url: str | None = Field(default=None, max_length=2048, pattern=r"^https?://")

    @model_validator(mode="after")
    def date_order(self):
        if self.effective_date and self.expires_on and self.expires_on < self.effective_date:
            raise ValueError("Expiry cannot precede the effective date")
        return self


class ParseMetadata(DocumentMetadata):
    schema_version: Literal["1.0"] = "1.0"
    document_id: UUID
    version: int = Field(ge=1)
    sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    file_type: Literal["pdf", "docx", "txt"]


class Locator(StrictModel):
    kind: Literal["pdf", "docx", "txt"]
    page: int | None = Field(default=None, ge=1)
    section: str | None = Field(default=None, max_length=200)
    paragraph: int | None = Field(default=None, ge=1)
    line_start: int | None = Field(default=None, ge=1)
    line_end: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def check_locator(self):
        if self.kind == "pdf" and self.page is None:
            raise ValueError("PDF citations require a physical page")
        if self.kind != "pdf" and self.page is not None:
            raise ValueError("Only PDF citations may have page numbers")
        if self.kind == "docx" and self.section is None and self.paragraph is None:
            raise ValueError("DOCX citations need a section/table label or paragraph")
        if self.kind == "txt":
            if self.line_start is None or self.line_end is None or self.line_end < self.line_start:
                raise ValueError("TXT citations require a valid line range")
        return self


class SourceBlock(StrictModel):
    block_id: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1)
    locator: Locator


class DocumentBundle(ParseMetadata):
    blocks: list[SourceBlock] = Field(min_length=1)


class IndexResult(StrictModel):
    document_id: UUID
    version: int = Field(ge=1)
    chunk_count: int = Field(gt=0)
    collection_name: str
    embedding_model: str


class EligibleDocument(StrictModel):
    document_id: UUID
    version: int = Field(ge=1)


class RagSource(EligibleDocument):
    chunk_id: UUID
    title: str = Field(min_length=1, max_length=200)
    locator: Locator
    excerpt: str = Field(min_length=1, max_length=1200)


class Citation(RagSource):
    citation_id: str
    url: str
    academic_year: str | None = None
    available: bool = True


class Filters(StrictModel):
    category: Category | None = None
    department: str | None = Field(default=None, pattern=r"^[A-Z0-9_-]{1,32}$")
    academic_year: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}$")


class HistoryMessage(StrictModel):
    role: Literal["user", "assistant"]
    content: str


class RagRequest(StrictModel):
    question: str = Field(min_length=1, max_length=2000)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=6)
    eligible_documents: list[EligibleDocument]
    filters: Filters = Field(default_factory=Filters)


class RagResult(StrictModel):
    status: AnswerStatus
    answer: str = Field(min_length=1, max_length=12000)
    sources: list[RagSource] = Field(default_factory=list, max_length=12)
    metrics: dict = Field(default_factory=dict)

    @model_validator(mode="after")
    def evidence_shape(self):
        if self.status == "answered" and not self.sources:
            raise ValueError("An answer needs evidence")
        if self.status == "conflicting_evidence" and len(self.sources) < 2:
            raise ValueError("A conflict needs at least two sources")
        if self.status == "insufficient_evidence" and self.sources:
            raise ValueError("An abstention has no cited sources")
        return self


class ChatInput(StrictModel):
    client_message_id: UUID
    question: str = Field(min_length=1, max_length=2000)
    filters: Filters = Field(default_factory=Filters)


class ConversationInput(StrictModel):
    title: str = Field(default="New conversation", min_length=1, max_length=120)


class ConversationView(StrictModel):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime | None = None
    message_count: int = 0
    last_status: AnswerStatus | None = None
    preview: str | None = None


class MessageView(StrictModel):
    id: UUID
    role: str
    content: str
    created_at: datetime
    status: AnswerStatus | None
    sources: list[Citation]


class ChatView(StrictModel):
    conversation_id: UUID
    message_id: UUID
    status: AnswerStatus
    answer: str
    sources: list[Citation]
    created_at: datetime


class Page[T](StrictModel):
    items: list[T]
    next_cursor: str | None = None


class DocumentView(StrictModel):
    id: UUID
    title: str
    category: Category
    department: str
    issuing_department: str | None = None
    academic_year: str | None
    effective_date: date | None
    expires_on: date | None
    visibility: str
    source_url: str | None
    version: int
    status: str
    original_filename: str
    file_type: str
    uploaded_by: str
    job_id: UUID | None
    chunk_count: int
    retired_at: datetime | None
    created_at: datetime


class JobView(StrictModel):
    id: UUID
    document_id: UUID
    status: str
    error: dict | None
    updated_at: datetime
    chunk_count: int = 0


class QueuedView(StrictModel):
    document_id: UUID
    job_id: UUID
    status: Literal["queued", "retiring"]


class ErrorDetail(StrictModel):
    code: str
    message: str
    request_id: str


class ErrorEnvelope(StrictModel):
    error: ErrorDetail


class HealthReady(StrictModel):
    status: Literal["ready", "not_ready"]
    checks: dict[str, bool]






