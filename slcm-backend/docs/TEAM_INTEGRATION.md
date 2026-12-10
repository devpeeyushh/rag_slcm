# Team package integration — current project

The deployed backend accepts JSON contracts in slcm-backend/contracts and uses the actual interfaces from the teammate packages.

## Kavana — slcm-data

Kavana's package provides CSV loading, cleaning, validation and metadata generation for student/academic records. It does not implement the policy-document parser used by admin uploads. The backend owns PDF, DOCX and TXT text extraction and source locators.

Keep student profile, marks and attendance records in the relational database. Do not send private academic records through the policy RAG index.

## Yashasvi — slcm-rag

The backend imports slcm_rag.models and opens slcm_rag.gemini.open_gemini_service for each isolated operation. It calls RagService.index_document(DocumentBundle), answer_question(RagRequest) and delete_document(UUID, version).

Configuration:

- GEMINI_API_KEY and GEMINI_ANSWER_MODEL select Gemini answer generation.
- FastEmbed uses BAAI/bge-small-en-v1.5 locally, with 384-dimensional vectors.
- QDRANT_URL and QDRANT_COLLECTION select persistent vector storage.
- Initial collection: slcm_docs_bge_small_en_v1_5.

The backend supplies an explicit eligible-document allow-list for every question, validates returned citations against current relational records, and keeps source-file access authenticated. The process boundary enforces answer and ingestion timeouts. The first indexing operation downloads the FastEmbed model; later operations use the local cache.

The module has no root-level index_document/answer_question wrappers. Do not add duplicate wrappers solely for the backend: the bridge uses the package's Pydantic models and RagService API directly.

## Uploads and integration check

Policy uploads accept PDF, DOCX and TXT. Scanned PDFs currently fail with a clear OCR-required message. After local Compose startup and demo seeding:

1. Sign in as the demo administrator and upload an approved, synthetic TXT fixture.
2. Poll its ingestion job until ready and verify its chunk count.
3. Sign in as a demo student, create a conversation, and ask about an exact rule in that fixture.
4. Check that the answer cites the uploaded document and that the source download requires the authenticated session.
5. Retire the document, then confirm it can no longer be retrieved for a new answer.

Do not use real student records or unapproved college policies as fixtures. The backend's OpenAPI contract is regenerated from the API code at slcm-backend/contracts/openapi.json.
