# Team Contributions & Module Ownership

This document defines the module boundaries across the **MIT Manipal Student Life Cycle Management (SLCM)** team and records what has been implemented in this frontend repository (`slcm_frontend`) versus modules owned by other team members.

---

## Module Ownership Overview

| Team Member | Module | Scope & Responsibilities | Repository Status |
| --- | --- | --- | --- |
| **Subhangi** | `slcm_frontend` | React + TypeScript SPA, design tokens, accessible UI primitives, student portal (`/login`, `/dashboard`, `/chat`, `/chat/:id`), admin document workspace (`/admin/documents`), client-side validation, sanitized Markdown rendering, API client layer, and unit/E2E tests. | Implemented in this repository (running in standalone mock mode until backend integration). |
| **Kavana** | `slcm_data` | Document ingestion pipeline: PDF/DOCX/TXT extraction, page/character enforcement (100-page / 1M-character limits), chunking, indexing, and storage. | Developed independently outside this repository; pending integration. |
| **Yashasvi** | `slcm_rag` | Policy retrieval engine, citation grounding, conflict detection, and `answered` / `conflicting_evidence` / `insufficient_evidence` classification. | Developed independently outside this repository; pending integration. |
| **Peeyush** | `slcm_backend` | FastAPI HTTP API (`/api/v1/*`), HttpOnly cookie authentication, CSRF token issuance/validation, role-based authorization, job queue orchestration, and final end-to-end integration. | Developed independently outside this repository; pending integration. |

---

## Architectural Boundary Rules

1. **HTTP JSON / Multipart Boundary:** `slcm_frontend` communicates exclusively over HTTP (`application/json` and `multipart/form-data`) via `src/services/apiClient.ts`. It never imports Python modules from `slcm_data`, `slcm_rag`, or `slcm_backend`.
2. **No Direct Model or Database Access:** All LLM retrieval, vector search, and document persistence remain strictly server-side behind `slcm_backend`.
3. **Authoritative Server Security:** Frontend role guards (`AdminRouteGuard`) and file validation checks improve UX; `slcm_backend` remains the authoritative enforcement point for authentication, CSRF verification, authorization, and upload limits.

---

## Frontend Milestones Completed (`slcm_frontend`)

- **Foundation & Design System:** Vite + React 19 + TypeScript 7 + Tailwind CSS v4 setup, editorial typography (`Newsreader`, `IBM Plex Sans`, `JetBrains Mono`), accessible color tokens, responsive shell (`AppShell`, `Sidebar`, `TopBar`, `MobileNavDrawer`), and reusable primitives (`src/components/ui/*`).
- **Student Experience:** Login flow (`/login`), editorial student dashboard (`/dashboard`), policy assistant (`/chat`, `/chat/:id`) with sanitized Markdown, source citations, Book Flip folio reader, `clientMessageId` retry deduplication, and cursor-paginated history.
- **Admin Document Management:** Role-guarded `/admin/documents` registry, multipart upload drawer (PDF/DOCX/TXT, `10 MB` limit, metadata validation), 2-second job polling while visible, retry/retire actions, and HTTP error normalization (`401`, `403`, `409`, `413`, `415`, `422`, offline/network).
- **Automated Verification:** TypeScript (`tsc -b`), `oxlint`, Vitest + React Testing Library unit/integration suites (`src/test/*`), and Playwright Chrome E2E verification (`e2e/portal.spec.ts`) against local mock fixtures.
