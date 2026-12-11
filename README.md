# SLCM RAG application

This integration workspace contains the team’s four repositories:

- slcm-frontend/ — React/Vite UI
- slcm-backend/ — FastAPI auth, student profile, chat, document and job APIs
- slcm-data/ — Kavana’s CSV parsing, cleaning, validation and metadata tools
- slcm-rag/ — Yashasvi’s document chunking, Qdrant retrieval, grounded answers and evaluation

The frontend now runs in remote mode in the combined Docker deployment. Nginx serves the UI and proxies /api/ to FastAPI on the same origin, so the session cookie and CSRF protections work without cross-origin cookies. The backend extracts policy text from PDF, DOCX and TXT uploads. Kavana’s CSV package is kept for academic records and is not used to index private student data into Qdrant.

## Local Docker startup

1. Keep the existing root .env file. For a fresh checkout, copy .env.example to .env and generate separate values for POSTGRES_PASSWORD, SESSION_SERVER_KEY, SEED_ADMIN_PASSWORD, and SEED_STUDENT_PASSWORD. Add a newly rotated GEMINI_API_KEY to .env before using RAG. Keep .env private. The first RAG operation downloads the local FastEmbed model.
2. Start the app from this directory:

   docker compose up --build -d

3. Create the local demo accounts after the migration finishes:

   docker compose run --rm api python -m app.seed

4. Open http://localhost:8080. The demo account email addresses are admin@example.test and student1@example.test; their generated passwords are stored in your ignored .env.
5. Open http://localhost:8080/docs to view the API.

Qdrant and PostgreSQL stay on the private Compose network. Uploaded source files and database/vector data persist in Docker volumes. The Gemini key is sent only to the backend containers; document embeddings are generated locally by FastEmbed. Without a valid key, sign-in and non-RAG pages can still work, but policy indexing and answers will fail.

## Demo 

- [Drive Link](https://drive.google.com/file/d/1KVvI0_4PWfO3oFasaOaQcdAvzxTbv23p/view?usp=drivesdk) — Google Drive link to the screen recording demonstrating the application's document ingestion, student dashboard and RAG chatbot workflows.

## Local frontend development

For Vite hot reload, copy slcm-frontend/.env.example to slcm-frontend/.env, start the backend on port 8000, and run npm ci then npm run dev from slcm-frontend. Set APP_ORIGIN=http://localhost:5173 in the backend environment while using the Vite UI; restore APP_ORIGIN=http://localhost:8080 for the Compose UI. The Vite proxy keeps API requests same-origin to the browser.

## API contracts and source repositories

The backend contract is in slcm-backend/contracts/openapi.json. This unified repository includes the frontend, backend, data module, and RAG module as ordinary folders for one-command deployment. The upstream teammate repositories remain untouched in the original project folder. This combined repository starts with an integration baseline; import upstream history with Git subtree later only if you need the earlier per-repository commits.

For hosting choices and the storage change needed before splitting API and worker, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Remaining steps that need your input or institutional access

- Replace the generic demo login and profiles with institution-approved account creation and identity data. The backend currently has no institutional SSO or admin provisioning workflow.
- Confirm whether the app may send approved policy excerpts to Google Gemini; review the institution’s data handling requirements and the provider controls before using real or sensitive policy content.
- Supply the real, approved public policy corpus and validate the document metadata, effective dates and source locators with the Registrar.
- Decide which student groups can see each policy. The backend currently supports student-visible documents only; the frontend blocks narrower visibility choices instead of silently treating them as public.
- For internet deployment, provide a domain, TLS termination, and a secret manager. Set ENVIRONMENT=production, DEMO_MODE=false, COOKIE_SECURE=true, and APP_ORIGIN=https://your-domain. Do not use the demo seeder in production; provision the first administrator through an approved secure process.
- Add OCR for scanned PDFs and institution-specific academic activity endpoints before presenting those dashboard sections as live data.
- Before launch, run retrieval evaluation with approved policies and verify abstentions, conflicting versions, citations, response time and model cost.

## Checks completed and remaining

Backend and RAG Ruff checks, the frontend production build, and Compose configuration validation pass. The local Docker images built, the database migration and demo seed completed, and the API health endpoint, frontend, and API docs returned successfully. The synthetic demo policy indexed locally into seven chunks. A Gemini-grounded chat answer and citation still need to be verified. Verify retrieval and citations with an approved sample policy before a public launch; rotate any key that was shared in chat before using real institutional content.
