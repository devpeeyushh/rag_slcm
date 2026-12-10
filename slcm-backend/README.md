# SLCM backend — Peeyush

FastAPI backend for the four-person RAG-based Student Life Cycle Management project.
This repository implements authentication, student profiles, private conversations,
document administration, durable jobs and connections to the team's Python modules.

## Implemented

- Argon2 passwords, revocable HttpOnly sessions, CSRF and origin checks.
- Student/admin permissions and conversation ownership.
- Profile lookup and paginated, chronological chat history.
- Idempotent chat submissions and bounded, isolated RAG calls.
- PDF/DOCX/TXT upload validation, duplicate detection and authenticated downloads.
- Persistent jobs, crash recovery, retry and immediate document retirement.
- SQLite development mode, PostgreSQL migrations, Docker Compose and CI.
- OpenAPI and JSON Schema contracts for the other repositories.

Kavana's parser and Yashasvi's RAG implementation are NOT simulated. Until their
packages are installed, ingestion reports integration_unavailable. Chat with no
eligible documents returns insufficient_evidence. Test doubles exist only in tests/.

## Start on this computer

The local .venv is already installed. From this directory:

    .\.venv\Scripts\python.exe -m scripts.setup_local
    .\.venv\Scripts\python.exe -m uvicorn app.main:create_app --factory --no-proxy-headers --reload

Open http://localhost:8000/docs. In another terminal:

    .\.venv\Scripts\python.exe -m app.worker

Alternatively use scripts/dev.ps1 with setup, api, worker or test as its argument.

Setup generates a local .env, applies migrations and seeds these synthetic accounts:

| Account | Role | Password location |
|---|---|---|
| admin@example.test | admin | .env → SEED_ADMIN_PASSWORD |
| student1@example.test | student | .env → SEED_STUDENT_PASSWORD |
| student2@example.test | student | .env → SEED_STUDENT_PASSWORD |

Passwords are not printed or committed. Setup does not overwrite configuration or
reset existing accounts. Changing a seed password does not reset an existing user.

## Fresh clone

Install Python 3.12 and [uv](https://docs.astral.sh/uv/), then:

    uv sync --frozen
    uv run python -m scripts.setup_local
    uv run uvicorn app.main:create_app --factory --no-proxy-headers --reload

Second terminal: uv run python -m app.worker.

SQLite is for local development; PostgreSQL is the deployment database. Local setup
does not start Qdrant or make paid model calls.

## API use

All endpoints start with /api/v1.

1. POST /auth/login with email/password JSON and Origin: http://localhost:8000.
2. Preserve the returned cookie and read csrf_token from the JSON.
3. On authenticated POST/DELETE, send X-CSRF-Token and the configured Origin.
4. GET /auth/me restores user state and the CSRF value after refresh.
5. POST /conversations, then POST /conversations/{id}/messages.

In Swagger, log in first and put the CSRF value in Authorize → APIKeyHeader.
The browser handles the HttpOnly cookie. API clients must use a cookie jar.
This backend uses sessions, not bearer JWTs or localStorage tokens.

[API reference](contracts/openapi.json) · [Frontend guide](docs/FRONTEND_HANDOFF.md)
· [Package guide](docs/TEAM_INTEGRATION.md)

/health/live reports API liveness. /health/ready returns 503 until the database,
worker heartbeat, Qdrant and both packages are available. Before the other members'
modules arrive this is expected; it does not stop login/profile APIs.

## Configuration

See .env.example. Important fields:

- SESSION_SERVER_KEY: at least 32 random characters; keep server-side.
- DATABASE_URL: SQLite locally, postgresql+psycopg://... for PostgreSQL.
- APP_ORIGIN: exact browser origin. Default http://localhost:8000.
- COOKIE_SECURE: false for local HTTP, true for HTTPS deployment.
- DATA_MODULE / RAG_MODULE: importable packages, default slcm_data / slcm_rag.
- UPLOAD_DIR: persistent source-file directory.
- QDRANT_URL / QDRANT_COLLECTION: shared vector database configuration.
- GEMINI_API_KEY / GEMINI_ANSWER_MODEL: server-side Gemini generation settings. FastEmbed creates local vectors using BAAI/bge-small-en-v1.5.
- DEMO_MODE: labels demo profiles and allows demo seeding; false in production.

Use the generated URL-safe hexadecimal POSTGRES_PASSWORD with Compose. Manually
chosen database passwords must be URL-encoded when constructing a database URL.
Date eligibility uses the UTC calendar date.

## Docker and PostgreSQL

Docker is not installed on the current machine, so this container stack has not
been executed here. It is supplied for integration testing, not as a verified
live deployment.

    docker compose up --build -d
    docker compose run --rm api python -m app.seed
    docker compose logs -f api worker

Compose migrates before API/worker startup, uses persistent named volumes and
binds API/database/Qdrant ports to localhost. Include teammate packages in the final
Docker build context and locked dependencies. Do not copy a host venv into Linux.

For deployment, use ENVIRONMENT=production, DEMO_MODE=false, PostgreSQL, secure
cookies and an HTTPS APP_ORIGIN. Add an HTTPS reverse proxy, provision real users
and rehearse backups. This Compose configuration is for local integration.
Proxy headers are disabled by default; configure trusted proxy addresses and edge
rate limiting deliberately. Pin tested Python/PostgreSQL image digests before release.

## Checks

    uv run pytest
    uv run ruff check .
    uv run ruff format --check .
    uv run python -m scripts.export_contracts

If the OS shared temporary folder is inaccessible, scripts/dev.ps1 test creates a
dedicated data/pytest-... folder. Tests make no paid calls. CI also runs them on
PostgreSQL; that is not locally verified until CI or an equivalent run succeeds.

TEST_DATABASE_URL can point to a disposable PostgreSQL test database.
**Tests drop its tables. Never point this variable at application or production data.**

## Structure and final assembly

    app/                  API, database, security, worker and package bridge
    migrations/           versioned Alembic migrations
    contracts/            generated OpenAPI and JSON Schema
    contracts/examples/   safe teammate fixtures
    docs/                 teammate handoff
    scripts/              setup, schema export and Windows shortcuts
    tests/                API, worker and integration-boundary tests

Put the source in your own Git repository. Keep .env, .venv, data/, real documents
and databases out of Git. At final assembly, import this project under apps/backend
and install the reviewed parser/RAG packages alongside it.

## Current boundaries

No frontend, live attendance/marks/fees, OCR or actual semantic retrieval is
implemented here. Source location accuracy and semantic grounding belong to the
parser/RAG owners; this backend validates schema, identity and eligibility.
Retirement disables downloads and excerpts but does not erase previously saved
answer text from a student's own chat history.

