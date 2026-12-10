# Integration Readiness Guide (`slcm_frontend` ↔ `slcm_backend`)

This document details the HTTP contracts, security expectations, mock mode behavior, and pending integration steps required to connect `slcm_frontend` (Manipal Institute of Technology SLCM Portal) to `slcm_backend`, `slcm_rag`, and `slcm_data`.

---

## 1. Switching from Mock Mode to Live Backend

- **Mock Mode (Default):** When `VITE_API_BASE_URL` is empty/unset, `src/services/*` routes calls to stateful in-memory mock stores seeded from `src/mock/*`.
- **Live Backend Mode:** Set `VITE_API_BASE_URL` in `.env` (for example, `VITE_API_BASE_URL=http://localhost:8000`) and restart the Vite dev server or rebuild.
- **CORS Requirements on `slcm_backend`:** Because `apiClient.ts` sends `credentials: 'include'`, the backend must return:
  - `Access-Control-Allow-Credentials: true`
  - Explicit `Access-Control-Allow-Origin: <frontend-origin>` (never `*`)
  - Allowed header matching `VITE_CSRF_HEADER_NAME` (default `X-CSRF-Token`).

---

## 2. Authentication, Session & CSRF Contract

- **No Browser Token Storage:** The frontend never reads or writes JWTs/session IDs in `localStorage` or `sessionStorage`.
- **Cookie + CSRF Flow:**
  - `POST /api/v1/auth/login` sets an `HttpOnly` session cookie (and optionally returns `csrfToken` in JSON or `X-CSRF-Token` response header, or sets a readable `slcm_csrf` cookie).
  - `GET /api/v1/auth/me` returns `{ user: UserProfile, csrfToken?: string }` or HTTP `401` when unauthenticated.
  - All state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) attach `X-CSRF-Token` read from `slcm_csrf` / `XSRF-TOKEN` / `csrftoken` cookies or in-memory token storage.
  - Any `401` response dispatches `slcm:unauthorized`, clearing client session state and displaying a sign-in prompt.

---

## 3. Endpoint Contracts

### Authentication & Student Profile
| Method & Path | Request | Expected Response |
| --- | --- | --- |
| `GET /api/v1/auth/me` | Cookie session | `{ user: UserProfile, csrfToken?: string }` (`401` if unauthenticated) |
| `POST /api/v1/auth/login` | `{ email: string, password: string }` | `{ user: UserProfile, csrfToken?: string }` |
| `POST /api/v1/auth/logout` | CSRF header + cookie | `204 No Content` (or `200`) |
| `GET /api/v1/students/me` | Cookie session | `UserProfile` |

### Conversations & Policy Chat
| Method & Path | Request | Expected Response |
| --- | --- | --- |
| `GET /api/v1/conversations` | Query `?cursor=<id>&limit=<n>` | `PaginatedResponse<ConversationSummary>` (`{ items, nextCursor, hasMore, totalCount? }`) |
| `POST /api/v1/conversations` | `{ title?, topic?, initialMessage? }` | `ConversationThread` |
| `GET /api/v1/conversations/{id}/messages` | Cookie session | `ChatMessage[]` |
| `POST /api/v1/conversations/{id}/messages` | `{ content: string, clientMessageId: string }` | `{ userMessage, assistantMessage, conversation }` |

- **Idempotent Retry (`clientMessageId`):** The frontend generates a UUID via `crypto.randomUUID()` per user prompt and reuses that exact `clientMessageId` when the user clicks **Retry**, allowing `slcm_backend` to deduplicate retries safely.
- **Evidence States (`evidenceStatus`):** `answered` | `conflicting_evidence` | `insufficient_evidence`.

### Admin Document Management
| Method & Path | Request | Expected Response |
| --- | --- | --- |
| `GET /api/v1/documents` | Query `?cursor=<id>&limit=<n>` | `PaginatedResponse<PolicyDocument>` |
| `POST /api/v1/documents` | `multipart/form-data` with `file` (`File`) + `metadata` (JSON string of `DocumentUploadMetadata`) | `{ document: PolicyDocument, job: IngestionJob }` |
| `GET /api/v1/jobs/{id}` | Cookie session | `IngestionJob` (`status`: `queued` \| `processing` \| `ready` \| `failed`) |
| `POST /api/v1/documents/{id}/retry` | CSRF header + cookie | `{ document: PolicyDocument, job: IngestionJob }` |
| `DELETE /api/v1/documents/{id}` | CSRF header + cookie | Updated retired `PolicyDocument` (`isRetired: true`) |
| `GET /api/v1/documents/{id}/download` | Query `?version=<v>` + cookie | Binary file stream (`application/pdf`, etc.) |

---

## 4. Upload & Parsing Limits

| Limit | Frontend Behavior | Backend Responsibility (`slcm_backend` / `slcm_data`) |
| --- | --- | --- |
| **10 MB file size** | `validatePolicyFile()` blocks files `> 10 * 1024 * 1024` bytes before upload; maps server `413`. | Enforce `10 MB` max payload (`413 Payload Too Large`). |
| **PDF / DOCX / TXT** | `validatePolicyFile()` checks extension & MIME; maps server `415`. | Verify file magic bytes/MIME (`415 Unsupported Media Type`). |
| **100 pages** | Documented in upload UI; maps server `422` diagnostic. | Enforce max `100` pages during PDF/DOCX parsing (`422`). |
| **1,000,000 chars** | `validateDocumentExtractionLimits()` checks `.txt` length client-side before upload; maps server `422`. | Enforce max `1,000,000` extracted characters (`422`). |

---

## 5. Error Normalization Contract

`src/services/apiClient.ts` normalizes non-2xx responses from any of these JSON structures into `ApiError`:
- `{ "detail": "..." }` (standard FastAPI)
- `{ "message": "..." }`
- `{ "error": { "code": "...", "message": "..." } }`

Handled HTTP status codes across UI flows: `401`, `403`, `409`, `413`, `415`, `422`, `503`, plus offline (`navigator.onLine === false`) and `TypeError` network failures.

---

## 6. Pending Backend Integration & Known Limitations

1. **Live Backend & RAG Not Connected:** All current tests and local runs exercise in-memory mock fixtures (`src/mock/*`) and static HTML excerpts (`public/policies/*`).
2. **Demo Role Switcher:** The `Student | Admin` toggle in `TopBar.tsx` is automatically hidden when `VITE_API_BASE_URL` is configured (`authService.isRemoteMode()` is `true`), so live deployments derive user roles strictly from `/api/v1/auth/me`.
3. **Upload Progress Granularity:** `fetch` does not expose upload byte-stream progress events; when `VITE_API_BASE_URL` is enabled, progress reports coarse stages (`40%` → `100%`) unless swapped to `XMLHttpRequest` for byte-level progress.
4. **Pagination Query Matching:** `listConversationsPage` and `listDocumentsPage` currently pass `cursor` and `limit` query params (`{ items, nextCursor, hasMore }`); confirm exact query parameter names with `slcm_backend` during integration.
5. **E2E Against Real Backend:** `e2e/portal.spec.ts` currently verifies standalone frontend flows in mock mode; end-to-end integration tests with live `slcm_backend`, `slcm_rag`, and `slcm_data` will be needed after assembly.
