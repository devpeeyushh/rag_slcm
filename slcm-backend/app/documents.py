import hashlib
import io
import zipfile
from datetime import UTC, datetime
from pathlib import Path

from app.errors import AppError
from app.models import Document
from app.schemas import Filters


def eligible(document: Document, filters: Filters | None = None) -> bool:
    if document.status != "ready" or document.retired_at:
        return False
    m = document.metadata_json
    today = datetime.now(UTC).date().isoformat()
    if m["visibility"] != "students":
        return False
    if m.get("effective_date") and m["effective_date"] > today:
        return False
    if m.get("expires_on") and m["expires_on"] < today:
        return False
    if filters:
        if filters.category and m["category"] != filters.category:
            return False
        if filters.department and m["department"] not in ("ALL", filters.department):
            return False
        if filters.academic_year and m.get("academic_year") not in (None, filters.academic_year):
            return False
    return True


def safe_path(root: Path, relative: str) -> Path:
    root = root.resolve()
    target = (root / relative).resolve()
    if not target.is_relative_to(root):
        raise AppError(500, "storage_error", "Stored file path is invalid.")
    return target


def validate_upload(filename: str, data: bytes, settings):
    name = filename.replace("\\", "/").rsplit("/", 1)[-1][:255]
    suffix = Path(name).suffix.lower().removeprefix(".")
    if suffix not in {"pdf", "docx", "txt"}:
        raise AppError(415, "unsupported_type", "Only PDF, DOCX and TXT files are supported.")
    if not data:
        raise AppError(422, "empty_document", "The file is empty.")
    if suffix == "pdf" and not data.startswith(b"%PDF-"):
        raise AppError(422, "corrupt_file", "The file is not a valid PDF.")
    if suffix == "txt":
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise AppError(422, "corrupt_file", "TXT files must use UTF-8 encoding.") from exc
        if not text.strip() or "\x00" in text:
            raise AppError(422, "empty_document", "TXT files must contain readable text.")
    if suffix == "docx":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                entries = archive.infolist()
                if (
                    len(entries) > 2000
                    or sum(i.file_size for i in entries) > settings.max_expanded_bytes
                ):
                    raise AppError(
                        413, "expanded_file_too_large", "Expanded DOCX exceeds the limit."
                    )
                if "word/document.xml" not in archive.namelist():
                    raise ValueError("not DOCX")
                if any(i.flag_bits & 1 for i in entries):
                    raise AppError(422, "encrypted_file", "Encrypted DOCX files are unsupported.")
        except (zipfile.BadZipFile, ValueError) as exc:
            raise AppError(422, "corrupt_file", "The file is not a valid DOCX.") from exc
    return name, suffix, hashlib.sha256(data).hexdigest()
