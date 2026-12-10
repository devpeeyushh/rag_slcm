# MIT Manipal SLCM — Frontend (`slcm_frontend`)

React + TypeScript single-page application (SPA) for the **Student Life Cycle Management (SLCM)** Portal targeting **Manipal Institute of Technology (MIT Manipal)**.

This repository contains the standalone frontend module (`slcm_frontend`). It implements the student and administrator user interfaces, client-side validation, typed HTTP service layer, and in-memory mock fixtures while integrating strictly over HTTP JSON and `multipart/form-data` boundaries with external backend, RAG, and document-processing modules developed separately.

> **Integration Note:** By default (`VITE_API_BASE_URL` unset), the frontend runs in **standalone mock mode** using synthetic fixtures in `src/mock/` and static sample excerpts in `public/policies/`. Sample student records, conversations, and policy entries are illustrative UI fixtures—not live MIT Manipal records or official institute policies.

---

## 1. Project Overview

The SLCM frontend provides a unified web interface for two roles:

- **Students** access their academic snapshot, review prior policy inquiries, and query college policies through an evidence-grounded conversational UI.
- **Administrators** manage the policy document registry—uploading source files, monitoring processing jobs, retrying failed jobs, and retiring outdated documents.

The frontend is built to decouple presentation and client workflows from backend execution: every screen communicates through typed service modules (`src/services/`) prepared for HTTP integration once live endpoints are connected.

---

## 2. Frontend Features

### Student Workflows
- **Authentication (`/login`):** Institutional email and password form with client-side validation, password visibility toggle, loading/error states, and redirect to `/dashboard` on sign-in.
- **Student Dashboard (`/dashboard`):** Displays the signed-in student's profile details (name, email, department, semester, academic standing), recent conversation threads with timestamps, quick-start inquiry prompts, and portal notices.
- **AI Policy Chat (`/chat`, `/chat/:id`):**
  - New conversation creation, auto-scrolling thread view, Enter-to-send composer (`Shift+Enter` for newline), thinking state, and failed-request retry.
  - Sanitized Markdown rendering (`src/utils/sanitizeMarkdown.ts` + `MarkdownContent.tsx`) without `dangerouslySetInnerHTML`.
  - Distinct visual treatments for three backend response states: `answered`, `conflicting_evidence`, and `insufficient_evidence`.
- **Conversation History:** Cursor-paginated conversation list supporting navigation across threads and graceful empty/offline states.
- **Source Citations:** Expandable citation cards displaying document title, document code/version, page or section locator, excerpt, download link, and an interactive book-style excerpt reader (`PolicyBookViewer`).

### Administrator Workflows
- **Document Management (`/admin/documents`):**
  - Role-gated via `AdminRouteGuard` (renders a `403` access view for student sessions) with admin links hidden in student navigation.
  - Summary counters (`Total`, `Ready`, `Processing`, `Failed`), search input, category/status filters, and cursor pagination.
  - Slide-over upload drawer supporting drag-and-drop `PDF`, `DOCX`, and `TXT` selection, client-side validation (`10 MB` file size limit, `.txt` character-count guard against the `1,000,000`-character limit, and metadata fields for title, category, department, academic year, effective/expiry dates, visibility, and source URL).
  - Visibility-aware **2-second polling** on active `queued`/`processing` jobs that stops when jobs reach `ready`/`failed` or when the user hides/leaves the page.
  - Detail inspection modal, failed-job retry action, and confirmation dialog for retiring active documents.

### Responsive UI
- Persistent desktop sidebar (`Sidebar.tsx`) collapsing into an accessible slide-over navigation drawer (`MobileNavDrawer.tsx`) on smaller screens, with fluid grids and horizontally responsive tables/cards.

---

## 3. Tech Stack

- **Core:** React (`^19.3.1`), TypeScript (`~7.0.2`), Vite (`^8.4.0`)
- **Routing:** React Router (`react-router-dom` `^7.18.7`)
- **Styling & Icons:** Tailwind CSS v4 (`@tailwindcss/vite`), CSS custom properties (`src/styles/tokens.css`), `lucide-react`
- **Networking:** Native `fetch` API wrapper (`src/services/apiClient.ts`)
- **Testing & Tooling:** Vitest (`^5.1.2`), React Testing Library (`@testing-library/react`, `@testing-library/user-event`, `jsdom`), Playwright (`@playwright/test`), `oxlint`

---

## 4. Project Structure

```text
.
├── e2e/
│   └── portal.spec.ts        # Playwright end-to-end tests across login, chat, admin, and mobile views
├── public/
│   ├── favicon.svg           # Portal icon
│   └── policies/             # Static sample HTML policy excerpts for local preview
├── src/
│   ├── components/
│   │   ├── admin/            # DocumentUploadModal, DocumentDetailDialog, RetireDocumentDialog, DocumentStatusBadge
│   │   ├── chat/             # ChatComposer, ChatMessageItem, CitationCard, EvidenceBanner, MarkdownContent
│   │   ├── effects/          # LiquidGlassDefs, SilkCanvas, PondRippleOverlay, FollowText, PolicyBookViewer
│   │   ├── layout/           # AppShell, AuthLayout, Sidebar, TopBar, MobileNavDrawer, BrandMark
│   │   └── ui/               # Reusable primitives (Button, Badge, Card, Dialog, EmptyState, Input, PageHeader, Select, Table)
│   ├── context/              # SessionContext & useSession (in-memory session state & 401 expiry handling)
│   ├── mock/                 # Synthetic local fixtures (users, student dossier, conversations, documents, folio pages)
│   ├── pages/                # LoginPage, DashboardPage, ChatPage, AdminDocumentsPage, NotFoundPage
│   ├── routes/               # AppRouter & AdminRouteGuard
│   ├── services/             # apiClient, authService, studentService, chatService, documentService
│   ├── styles/               # tokens.css, base.css, index.css
│   ├── test/                 # Vitest + React Testing Library unit/integration suites
│   ├── types/                # Domain & API contract TypeScript definitions
│   └── utils/                # sanitizeMarkdown.ts (Markdown parser & URL/HTML sanitization)
├── .env.example
├── CONTRIBUTIONS.md          # Team module boundaries & handoff overview
├── INTEGRATION_READINESS.md  # Detailed API contract & integration notes
└── package.json
```

---

## 5. Setup and Installation

### Prerequisites
- **Node.js:** `24 LTS` recommended (standard ES modules / Vite 8 / Vitest 5 support)
- **npm:** Included with Node.js

### Local Commands

```bash
# Install exact locked dependencies
npm ci

# Optional: create local environment file (leave VITE_API_BASE_URL empty for mock mode)
cp .env.example .env

# Start local development server with HMR
npm run dev

# Build production bundle (runs tsc -b && vite build -> dist/)
npm run build

# Preview production build locally
npm run preview
```

---

## 6. Environment Configuration

Frontend environment variables are defined in [`.env.example`](./.env.example):

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `""` (empty) | Base origin of the backend API (for example `http://localhost:8000`). When empty, services run in mock mode. |
| `VITE_CSRF_COOKIE_NAME` | `slcm_csrf` | Cookie name inspected for CSRF double-submit tokens on state-changing requests. |
| `VITE_CSRF_HEADER_NAME` | `X-CSRF-Token` | Request header sent alongside `POST`, `PUT`, `PATCH`, and `DELETE` calls when a CSRF token is available. |

---

## 7. API Integration

The frontend isolates all network logic inside `src/services/`:

- **`apiClient.ts`:** Wraps `fetch` with `credentials: 'include'`, JSON or `FormData` serialization, `AbortSignal` support, offline detection (`navigator.onLine === false`), error payload normalization (`ApiError` supporting `{ detail }`, `{ message }`, and `{ error: { code, message } }`), and `401` session-expiry broadcasting (`slcm:unauthorized` custom event).
- **Authentication & CSRF Handling:** Designed for server-managed `HttpOnly` session cookies—session tokens are never stored in `localStorage` or `sessionStorage`. Write requests read the configured CSRF cookie (falling back to common names like `XSRF-TOKEN` / `csrftoken` or response header token state) and attach `VITE_CSRF_HEADER_NAME`.
- **Expected Backend Endpoints:**
  - Auth & Profile: `GET /api/v1/auth/me`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/students/me`
  - Conversations & Chat: `GET /api/v1/conversations`, `POST /api/v1/conversations`, `GET /api/v1/conversations/{id}/messages`, `POST /api/v1/conversations/{id}/messages` (includes client-generated `clientMessageId` UUID reused across manual retries for idempotency)
  - Admin Documents: `GET /api/v1/documents`, `POST /api/v1/documents` (`multipart/form-data`), `GET /api/v1/jobs/{id}`, `POST /api/v1/documents/{id}/retry`, `DELETE /api/v1/documents/{id}`, `GET /api/v1/documents/{id}/download`
- **Mock-Service Mode vs. Live Backend:** When `VITE_API_BASE_URL` is unset, `authService`, `studentService`, `chatService`, and `documentService` execute stateful in-memory workflows against `src/mock/`. Live integration with the separately developed backend (`slcm_backend`), document pipeline (`slcm_data`), and RAG engine (`slcm_rag`) is **pending**.

See [`INTEGRATION_READINESS.md`](./INTEGRATION_READINESS.md) for full request/response contracts and CORS expectations.

---

## 8. Testing

All quality checks match the scripts in [`package.json`](./package.json):

```bash
npm run typecheck   # TypeScript compiler check (tsc -b)
npm run lint        # Static analysis via oxlint
npm test            # Vitest + React Testing Library suite (vitest run)
npm run test:watch  # Vitest in interactive watch mode
npm run test:e2e    # Playwright end-to-end suite against vite preview (Google Chrome)
npm run build       # Typecheck + Vite production build
```

### Coverage Scope
- **Unit & Component Tests (`src/test/`):** Cover Markdown/XSS sanitization (`sanitizeMarkdown.test.tsx`), login validation & error states (`LoginPage.test.tsx`), student dashboard, chat/citation/retry flows (`AppRouter.test.tsx`), admin upload validation, job polling, retry & retirement flows (`AdminDocumentsPage.test.tsx`), API client error/CSRF/UUID compliance (`Compliance.test.ts`), and interactive UI effects (`Phase4Effects.test.tsx`).
- **End-to-End Tests (`e2e/portal.spec.ts`):** Verify login redirect, chat inquiry with source citation opening and failed-send retry, admin document guard/upload/polling/retry/retire journeys, and mobile viewport layout (`390×844`) with no horizontal overflow. Note that tests currently exercise standalone mock-mode behavior.

---

## 9. UI/UX and Accessibility

- **Design System (`src/styles/tokens.css`, `src/styles/base.css`):** Editorial light theme pairing an Alabaster canvas (`#faf9f6`) with Deep Oxford Pine accents (`#164e47`), `Newsreader` display serif headings, `IBM Plex Sans` interface copy, and `JetBrains Mono` technical metadata.
- **Interactive Motion & Restraint:** Includes a reactive `SilkCanvas` backdrop on `/login`, subtle SVG refraction filters (`LiquidGlassDefs`) on navigation surfaces, button/surface `PondRipple` waves, pointer-responsive dashboard heading typography (`FollowText`), 3D page turns in `PolicyBookViewer`, and a `150ms` opacity route transition in `AppShell`.
- **Accessibility & Reduced Motion:** Includes a skip-to-content link, semantic landmarks, `aria-live` status updates, keyboard-accessible dialogs and focus rings, Windows High Contrast (`@media (forced-colors: active)`) rules, and `@media (prefers-reduced-motion: reduce)` / `no-preference` guards that disable animations and canvas/pointer effects when reduced motion is requested.

---

## 10. Current Status and Limitations

### Completed Frontend Scope
- All five routes (`/login`, `/dashboard`, `/chat`, `/chat/:id`, `/admin/documents`) plus fallback `NotFoundPage` and frontend `AdminRouteGuard`.
- Complete student and admin UI flows wired through typed services, `HttpOnly`-cookie/CSRF-ready `apiClient`, error state handling (`401`, `403`, `409`, `413`, `415`, `422`, `503`, offline/network errors), unit tests, and Playwright E2E coverage in mock mode.

### Pending Integration & Known Limitations
- **Awaiting Backend / RAG / Document-Pipeline Integration:** `slcm_backend` (auth cookies, CSRF endpoints, API persistence), `slcm_data` (PDF/DOCX parsing up to 100 pages / 1,000,000 characters, storage), and `slcm_rag` (retrieval, answer generation, citation extraction) live outside this frontend codebase and have not yet been integrated end-to-end.
- **Mock-Mode Role Switcher:** The `Student | Admin` quick-switch control in `TopBar` only renders in mock mode (`VITE_API_BASE_URL` unset) for local previewing; in remote mode, user role comes solely from `/api/v1/auth/me`.
- **Upload Progress Granularity:** Standard `fetch` does not emit upload byte progress; remote uploads report stage-level progress unless switched to `XMLHttpRequest`.
- **Illustrative Local Data:** No verified live MIT Manipal student records or official university policies are bundled in `src/mock/`.
