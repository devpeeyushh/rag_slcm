# Deployment options

## Recommended first deployment: one Linux VPS

Use a small Ubuntu VPS and run the included Docker Compose stack. This matches the current project layout: Nginx serves the frontend and proxies `/api` to FastAPI on the same origin, while PostgreSQL, Qdrant, and the worker run as separate private services. The named Compose volumes keep database, vector, and uploaded-file data across container restarts.

Before exposing it publicly:

1. Point a domain to the VPS and terminate HTTPS with Caddy or another maintained reverse proxy.
2. Set `ENVIRONMENT=production`, `DEMO_MODE=false`, `COOKIE_SECURE=true`, and `APP_ORIGIN` to the HTTPS origin.
3. Store `GEMINI_API_KEY`, `SESSION_SERVER_KEY`, and the database password in the host's secret store or a protected environment file; never commit `.env`.
4. Replace demo accounts with an approved administrator and institutional sign-in flow. Do not run the demo seeder in production.
5. Set up encrypted off-host backups for PostgreSQL, Qdrant, and uploaded policy files, then test a restore.

## Split hosting: Vercel + Render + Qdrant Cloud

This is a reasonable later setup if the team wants managed services. Vercel can host the Vite build as a static site. Render can host the FastAPI API as a Docker web service and the indexing process as a separate background worker; Render also offers managed PostgreSQL and private service networking. Qdrant Cloud can host the vector database and accepts its cluster URL plus an API key. The RAG package now reads optional `QDRANT_API_KEY` for authenticated Qdrant endpoints.

The current project needs a storage change before splitting API and worker across separate hosts. Today, the API writes uploaded policy files to a local Docker volume and the worker reads those same files. Render disks belong to one service instance and are not shared with other services. Move policy files to shared object storage such as S3 or Cloudflare R2, and update upload, download, and worker code before using this architecture.

For separate frontend and API hostnames, use a custom domain pair under the same site (for example, `app.example.edu` and `api.example.edu`). Set the frontend API base URL to the API hostname, allow the exact frontend origin in backend CORS/CSRF settings, and verify cookie and HTTPS behavior in a real browser. Keep Gemini and Qdrant credentials in backend/worker secrets only; never expose them as `VITE_*` variables.

Vercel settings for the frontend are: project root `slcm-frontend`, install command `npm ci`, build command `npm run build`, output directory `dist`. Render's API and worker Docker services must use the repository root as the build context because the backend Dockerfile copies the sibling `slcm-data` and `slcm-rag` packages. Use the backend Dockerfile for both services; override the worker command to `python -m app.worker`.

## Provider references

- [Vercel project configuration and rewrites](https://vercel.com/docs/project-configuration)
- [Render Docker web services](https://render.com/docs/web-services)
- [Render background workers](https://render.com/docs/background-workers)
- [Render persistent disk limits](https://render.com/docs/disks)
- [Qdrant Managed Cloud](https://qdrant.tech/documentation/cloud/)
