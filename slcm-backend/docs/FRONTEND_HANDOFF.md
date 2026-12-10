# Frontend handoff — Subhangi

Use contracts/openapi.json for types and contracts/examples/ for mocks.
The backend uses cookie sessions, not bearer tokens.

## Local connection

Run Vite on http://localhost:5173. Set backend APP_ORIGIN to that exact origin and
restart the API. Proxy /api to http://127.0.0.1:8000 in Vite:

    server: {
      proxy: {
        "/api": { target: "http://127.0.0.1:8000", changeOrigin: false }
      }
    }

Call relative /api/v1 URLs with credentials enabled. Do not configure wildcard
credentialed CORS or call the API through a separate browser origin.

## Login and CSRF

POST /auth/login with email/password. Store csrf_token from the response in memory;
the HttpOnly cookie is automatic. On refresh, GET /auth/me restores both user state
and the CSRF value. Include X-CSRF-Token on authenticated writes. The browser supplies
Origin automatically. POST /auth/logout revokes the session.

## Screens

All paths below are relative to /api/v1.

| Screen | Requests |
|---|---|
| Login | POST /auth/login, GET /auth/me |
| Dashboard | GET /students/me, GET /conversations |
| Chat | POST /conversations, POST /conversations/{id}/messages |
| History | GET /conversations/{id}/messages |
| Admin documents | POST/GET /documents, GET /jobs/{id} |
| Retry / retire | POST /documents/{id}/retry, DELETE /documents/{id} |

Generate one UUID client_message_id per new question. Reuse it when retrying the
same network request; use a new ID for a new question. Disable simultaneous sends.
A 409 message_in_progress means wait/reload, not automatically send another ID.

List responses contain items and next_cursor. Pass cursor and limit to continue;
maximum limit is 100. Lists and messages are oldest-to-newest.

## Sources

Render answer text or sanitized Markdown. Sources include citation_id, title,
locator, excerpt, authenticated url and available. The PDF page is 1-based.
Current source downloads use attachment disposition.

If available=false, show "Source no longer available", disable download and use
the safe replacement excerpt. Saved answer text remains in history.

## Documents and jobs

Use FormData with file and metadata containing JSON.stringify(metadata). Do not set
multipart Content-Type manually. The default file limit is 10 MB.

Upload returns 202 with document_id, job_id and status. Poll every two seconds;
stop on leaving the page or on ready, failed, retired or cancelled. Failed cleanup
does not restore document access. Retry returns a new job ID to poll.

## Errors

Ordinary API errors have this shape:

    {"error":{"code":"invalid_credentials","message":"Email or password is incorrect.","request_id":"..."}}

Display message and use request_id in bug reports. Health readiness is a special
503 response with named dependency checks; it should not block the login page.

Handle empty/loading states, 401, 403, 409, 413, 422, 429, 503 and 504. An answer
status of insufficient_evidence or conflicting_evidence still uses HTTP 200.

No model keys, raw session tokens, database access or Qdrant calls belong in the UI.
