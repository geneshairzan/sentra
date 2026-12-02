# SENTRA

Lightweight centralized authentication & authorization service for games — built with Next.js, PostgreSQL, Drizzle ORM, Google SSO, OAuth 2.0 / OIDC (PKCE + RS256 JWKS), per-**Service** realms, and per-Service RBAC.

## Repository Layout

- `./app` — Next.js application, Drizzle schema/migrations, scripts, and Docker config
- `./docs` — Architecture, deployment guides, and ADRs (`docs/adr/`)
- [GLOSSARY.md](./GLOSSARY.md) — Canonical domain vocabulary

## Documentation

- [GLOSSARY.md](./GLOSSARY.md) — Canonical domain vocabulary
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — OIDC endpoints, JWT claims, and game integration
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Local setup and Dokploy deployment guide
- [docs/adr/](./docs/adr/) — Architecture Decision Records

## Quick Start

```bash
cd app
cp .env.example .env
npm run keys:generate
docker compose up -d postgres
npm run db:migrate
npm run dev
```
