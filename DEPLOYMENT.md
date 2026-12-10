# Deployment options

## Recommended first deployment: one Linux VPS

Use a small Ubuntu VPS and run the included Docker Compose stack. This matches the current project layout: Nginx serves the frontend and proxies `/api` to FastAPI on the same origin, while PostgreSQL, Qdrant, and the worker run as separate private services. The named Compose volumes keep database, vector, and uploaded-file data across container restarts.

Before exposing it publicly:

1. Point a domain to the VPS and terminate HTTPS with Caddy or another maintained reverse proxy.
2. Set `ENVIRONMENT=production`, `DEMO_MODE=false`, `COOKIE_SECURE=true`, and `APP_ORIGIN` to the HTTPS origin.
3. Store `GEMINI_API_KEY`, `SESSION_SERVER_KEY`, and the database password in the host's secret store or a protected environment file; never commit `.env`.
4. Replace demo accounts with an approved administrator and institutional sign-in flow. Do not run the demo seeder in production.
5. Set up encrypted off-host backups for PostgreSQL, Qdrant, and uploaded policy files, then test a restore.

## Small managed preview: Vercel + Render + Qdrant Cloud

For a preview with a handful of reviewers, run one Render web service containing both the API and worker. `app.render_entrypoint` runs migrations, then starts both processes. Attach one Render persistent disk at `/workspace/slcm-backend/data/uploads` and set `UPLOAD_DIR` to that path. This preserves the current shared-file workflow without adding object storage. Keep the Render service at one instance; its disk is not shared between instances or services, and disk-backed services do not have zero-downtime deploys. Render disks require a paid service plan.

Create a Render PostgreSQL database in the same region as the service and a Qdrant Cloud cluster. Set `DATABASE_URL`, `QDRANT_URL`, `QDRANT_API_KEY`, `GEMINI_API_KEY`, `SESSION_SERVER_KEY`, `APP_ORIGIN`, `COOKIE_SECURE=true`, `UPLOAD_DIR`, `ENVIRONMENT`, and `DEMO_MODE` in Render. Use the database's internal URL and change its scheme to `postgresql+psycopg://` for this app. `ENVIRONMENT=production` requires `DEMO_MODE=false`; the current demo seeder is intentionally blocked in production, so add an approved administrator through a secure provisioning process before using production mode.

For a controlled demo with seeded demo users, keep `DEMO_MODE=true` and use strong, private demo passwords. Do not upload real student records or confidential policies. Treat the preview as a prototype until institutional account provisioning and data-handling review are complete.

Deploy the API/worker as a Docker web service from the repository root with Dockerfile `slcm-backend/Dockerfile`, Docker command `python -m app.render_entrypoint`, and `PORT=8000`. The Docker build context must remain the repository root because the Dockerfile copies `slcm-data` and `slcm-rag`. Attach the persistent disk at `/var/data`, set `UPLOAD_DIR=/var/data/uploads`, and use health check path `/api/v1/health/live`. For the private preview only, set `SEED_DEMO_ON_START=true` and provide separate strong `SEED_ADMIN_PASSWORD` and `SEED_STUDENT_PASSWORD` values of at least 12 characters. The entrypoint runs migrations at start and the seeder is idempotent; never enable demo seeding in production.

Deploy the frontend on Vercel with project root `slcm-frontend`, install command `npm ci`, build command `npm run build`, and output directory `dist`. Configure a Vercel rewrite from `/api/:path*` to the Render service's `/api/:path*` URL, leaving `VITE_API_BASE_URL` empty so requests remain on the frontend origin. Set Render `APP_ORIGIN` to that exact Vercel or custom domain. Verify login, cookies, upload, ingestion, and chat on a preview URL before sharing it.

Keep Gemini and Qdrant credentials in Render only, never in Vercel or any `VITE_*` variable. For a larger or production deployment, move uploads to shared object storage, split API and worker, add approved identity provisioning, and set up backups and retrieval evaluation.

## Provider references

- [Vercel project configuration and rewrites](https://vercel.com/docs/project-configuration)
- [Render Docker web services](https://render.com/docs/web-services)
- [Render background workers](https://render.com/docs/background-workers)
- [Render persistent disk limits](https://render.com/docs/disks)
- [Qdrant Managed Cloud](https://qdrant.tech/documentation/cloud/)
