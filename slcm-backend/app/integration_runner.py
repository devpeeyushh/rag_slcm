"""JSON-only integration entry point for the SLCM data and RAG packages."""

import contextlib
import importlib
import io
import json
import sys
from contextlib import contextmanager
from pathlib import Path
from uuid import UUID

from app.config import Settings
from app.errors import IntegrationError
from app.schemas import DocumentBundle, IndexResult, ParseMetadata, RagRequest, RagResult

SAFE_ERRORS = {
    "needs_ocr": "This document needs OCR before it can be indexed.",
    "empty_document": "No readable text was extracted.",
    "corrupt_file": "The document could not be parsed.",
    "encrypted_file": "Encrypted documents are unsupported.",
    "unsupported_type": "This document type is unsupported.",
    "rate_limited": "The model provider is temporarily rate limited.",
    "provider_timeout": "The model provider timed out. Please retry.",
    "provider_error": "The model provider could not complete the request.",
    "invalid_model_output": "The model returned an invalid response.",
}


def module(name):
    try:
        return importlib.import_module(name)
    except ImportError as exc:
        raise IntegrationError(
            "integration_unavailable",
            "The document or RAG package is not installed correctly. Contact the project administrator.",
        ) from exc


def parse_document(path: Path, metadata: ParseMetadata, settings: Settings) -> DocumentBundle:
    """Extract policy text. The student-data package handles CSVs, not policy files."""
    blocks = []
    try:
        if metadata.file_type == "txt":
            lines = path.read_text(encoding="utf-8-sig").splitlines()
            for number, line in enumerate(lines, 1):
                if line.strip():
                    blocks.append({
                        "block_id": f"line-{number}", "text": line.strip(),
                        "locator": {"kind": "txt", "line_start": number, "line_end": number},
                    })
        elif metadata.file_type == "pdf":
            from pypdf import PdfReader
            reader = PdfReader(path, strict=True)
            if reader.is_encrypted:
                raise IntegrationError("encrypted_file", SAFE_ERRORS["encrypted_file"])
            if len(reader.pages) > settings.max_pdf_pages:
                raise IntegrationError("document_too_large", "PDF exceeds the supported page limit.")
            for number, page in enumerate(reader.pages, 1):
                text = (page.extract_text() or "").strip()
                if text:
                    blocks.append({
                        "block_id": f"page-{number}", "text": text,
                        "locator": {"kind": "pdf", "page": number},
                    })
            if not blocks:
                raise IntegrationError("needs_ocr", SAFE_ERRORS["needs_ocr"])
        else:
            from docx import Document as WordDocument
            doc = WordDocument(path)
            section = "Document"
            for number, paragraph in enumerate(doc.paragraphs, 1):
                text = paragraph.text.strip()
                if not text:
                    continue
                if paragraph.style and paragraph.style.name.lower().startswith("heading"):
                    section = text[:200]
                blocks.append({
                    "block_id": f"paragraph-{number}", "text": text,
                    "locator": {"kind": "docx", "section": section, "paragraph": number},
                })
            for table_number, table in enumerate(doc.tables, 1):
                for row_number, row in enumerate(table.rows, 1):
                    text = " | ".join(cell.text.strip() for cell in row.cells).strip(" |")
                    if text:
                        blocks.append({
                            "block_id": f"table-{table_number}-row-{row_number}", "text": text,
                            "locator": {"kind": "docx", "section": f"Table {table_number}",
                                        "paragraph": len(doc.paragraphs) + row_number},
                        })
    except IntegrationError:
        raise
    except Exception as exc:
        raise IntegrationError("corrupt_file", SAFE_ERRORS["corrupt_file"]) from exc
    if not blocks:
        raise IntegrationError("empty_document", SAFE_ERRORS["empty_document"])
    if sum(len(block["text"]) for block in blocks) > settings.max_extracted_chars:
        raise IntegrationError("document_too_large", "Extracted text exceeds the configured limit.")
    return DocumentBundle.model_validate({**metadata.model_dump(mode="json"), "blocks": blocks})


@contextmanager
def open_rag_service(settings):
    gemini = module(f"{settings.rag_module}.gemini")
    with gemini.open_gemini_service(settings.qdrant_collection) as service:
        yield service

def verify_bundle(bundle: DocumentBundle, metadata: ParseMetadata, settings: Settings):
    trusted = metadata.model_dump(mode="json")
    actual = bundle.model_dump(mode="json")
    if any(actual[key] != value for key, value in trusted.items()):
        raise ValueError("Parser changed trusted metadata")
    if len({block.block_id for block in bundle.blocks}) != len(bundle.blocks):
        raise ValueError("Duplicate block IDs")
    if sum(len(block.text) for block in bundle.blocks) > settings.max_extracted_chars:
        raise IntegrationError("document_too_large", "Extracted text exceeds the configured limit.")
    for block in bundle.blocks:
        if block.locator.kind != metadata.file_type:
            raise ValueError("Source locator type differs from the file type")
        if block.locator.page and block.locator.page > settings.max_pdf_pages:
            raise IntegrationError("document_too_large", "PDF exceeds the supported page limit.")


def execute(operation, payload, settings):
    package = module(settings.rag_module)
    if operation == "answer":
        request = RagRequest.model_validate(payload)
        if hasattr(package, "answer_question"):
            result = package.answer_question(request.model_dump(mode="json"))
        else:
            rag_models = module(f"{settings.rag_module}.models")
            with open_rag_service(settings) as service:
                result = service.answer_question(
                    rag_models.RagRequest.model_validate(request.model_dump(mode="json"))
                )
        data = result.model_dump(mode="json") if hasattr(result, "model_dump") else result
        for source in data["sources"]:
            source["title"] = source["title"][:200]
            source["excerpt"] = source["excerpt"][:1200]
        return RagResult.model_validate(data).model_dump(mode="json")

    if operation == "retire":
        if hasattr(package, "delete_document"):
            result = package.delete_document(payload["document_id"], payload["version"])
        else:
            with open_rag_service(settings) as service:
                result = service.delete_document(UUID(payload["document_id"]), payload["version"])
        return result.model_dump(mode="json") if hasattr(result, "model_dump") else result

    if operation != "ingest":
        raise ValueError("Unknown operation")

    metadata = ParseMetadata.model_validate(payload["metadata"])
    data_package = module(settings.data_module)
    if hasattr(data_package, "parse_document"):
        parsed = data_package.parse_document(Path(payload["file_path"]), metadata.model_dump(mode="json"))
        bundle = DocumentBundle.model_validate(
            parsed.model_dump(mode="json") if hasattr(parsed, "model_dump") else parsed
        )
    else:
        bundle = parse_document(Path(payload["file_path"]), metadata, settings)
    verify_bundle(bundle, metadata, settings)

    if hasattr(package, "index_document"):
        result = package.index_document(bundle.model_dump(mode="json"))
    else:
        rag_models = module(f"{settings.rag_module}.models")
        rag_bundle = rag_models.DocumentBundle.model_validate(bundle.model_dump(mode="json"))
        with open_rag_service(settings) as service:
            result = service.index_document(rag_bundle)
    index_data = result.model_dump(mode="json") if hasattr(result, "model_dump") else result
    index = IndexResult.model_validate(index_data)
    if index.document_id != metadata.document_id or index.version != metadata.version:
        raise ValueError("Indexer returned another document")
    if index.collection_name != settings.qdrant_collection or index.embedding_model != settings.embedding_model:
        raise ValueError("Indexer configuration differs from the backend")
    return index.model_dump(mode="json")


def main():
    try:
        item = json.load(sys.stdin)
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            result = execute(item["operation"], item["payload"], Settings())
        output = {"ok": True, "result": result}
    except Exception as exc:
        if isinstance(exc, IntegrationError):
            code, message = exc.code, exc.message
        else:
            code = getattr(exc, "code", "integration_failed")
            if code not in SAFE_ERRORS:
                code = "integration_failed"
            message = SAFE_ERRORS.get(code, "The integration failed validation or could not complete the operation.")
        output = {"ok": False, "error": {"code": code, "message": message}}
    print(json.dumps(output))


if __name__ == "__main__":
    main()




