# Local Development & Dokploy Deployment

## 1. Local Development

### Prerequisites
- Node.js 20+
- Docker (for local PostgreSQL)
- A Google Cloud OAuth 2.0 Client ID (Web application)

### Setup

1. Enter the `./app` directory and copy `.env.example` to `.env`:
   ```bash
   cd app
   cp .env.example .env
   ```
2. Configure `SESSION_SECRET` (any 32+ char random string). RS256 JWT signing keys are **auto-generated and persisted in PostgreSQL** on first use (no manual key generation or init container required).
3. Configure Google OAuth (either in **Admin → Settings** once running, or via `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `app/.env`):
   - Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
4. Start PostgreSQL and run migrations:
   ```bash
   docker compose up -d postgres
   npm run db:migrate
   npm run dev
   ```

## 2. Deploying on Dokploy

`app/Dockerfile` is a production multi-stage image (`output: "standalone"`) with an entrypoint that automatically runs Drizzle migrations (`node scripts/migrate.mjs`) before starting `node server.js`.

### Dokploy Setup Steps

1. **Create PostgreSQL Database** in your Dokploy project and copy its internal `DATABASE_URL` (e.g., `postgres://postgres:...@postgres:5432/auth`).
2. **Create Application** connected to this GitHub repository:
   - **Build Type**: `Dockerfile`
   - **Docker Context / Build Path**: `app`
   - **Docker File**: `app/Dockerfile` (or `Dockerfile` relative to `app`)
   - **Port**: `3000`
   - **Healthcheck Path**: `/api/health`
   - **Auto Deploy**: Enable GitHub webhook / auto-deploy on push to `main`.
3. **Set Environment Variables** in Dokploy:
   - `PORT` — HTTP port the app listens on (defaults to `3000`)
   - `DATABASE_URL` — internal Dokploy Postgres connection string
   - `AUTH_ISSUER_URL` — public HTTPS URL of this auth service (e.g., `https://auth.yourdomain.com`)
   - `SESSION_SECRET` — random 32+ byte hex/base64 secret (`openssl rand -hex 32`) — also used to encrypt DB-stored Google OAuth secrets
   - `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` — optional override for initial bootstrap Admin (defaults to `admin` / `password`; replaced on first login)
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` — optional env fallback (can instead be configured and encrypted in PostgreSQL via **Admin → Settings**)
   - `ADMIN_EMAILS` — comma-separated admin email(s) bootstrapped on first Google sign-in
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `REQUIRE_EMAIL_VERIFICATION` — SMTP settings for signup email verification and the Email Proxy
   - `EMAIL_PROXY_RECIPIENT_LIMIT` (default `5` per 15 min), `EMAIL_PROXY_SERVICE_LIMIT` (default `200` per hour) — Email Proxy rate limits
   - *(RS256 JWT signing keys are auto-generated and stored encrypted in PostgreSQL — no `JWT_*` env vars or init container needed unless you want to supply your own.)*
4. **Domain & TLS**: Attach your domain in Dokploy with HTTPS enabled.
