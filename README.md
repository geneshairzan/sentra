<div align="center">

# SENTRA

**Lightweight centralized authentication & per-service RBAC for games and apps.**

Built with Next.js App Router, PostgreSQL, Drizzle ORM, OAuth 2.0 / OIDC (PKCE + RS256 JWKS), Google SSO, and isolated **Service** realms.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![OIDC](https://img.shields.io/badge/OAuth_2.0_%2F_OIDC-PKCE_%2B_RS256-0EA5E9?style=flat-square)](#oauth-20--oidc-endpoints)
[![Docker](https://img.shields.io/badge/Docker-Standalone-2496ED?style=flat-square&logo=docker&logoColor=white)](./app/Dockerfile)
[![Live Instance](https://img.shields.io/badge/Live_Demo-auth.smartitechnology.com-10B981?style=flat-square)](https://auth.smartitechnology.com)

[Live Instance](#free-hosted-instance) · [Quick Start](#quick-start) · [Client Contract](./docs/sentra-client.md) · [Architecture](./docs/ARCHITECTURE.md) · [Admin Guide](./docs/admin-guide.md) · [Deployment](./docs/DEPLOYMENT.md) · [Glossary](./GLOSSARY.md)

</div>

---

## Why SENTRA?

Game studios and multi-app ecosystems often need **one central player identity**, **isolated per-game roles & permissions**, and **standard OIDC tokens**—without operating Keycloak's JVM/Infinispan stack or paying per-MAU SaaS fees.

SENTRA is a single self-hostable Next.js + PostgreSQL service that gives you:

- **Isolated Service Realms** — Register each game or app as a **Service** (`service_id`) with its own redirect URIs (web, `localhost` loopback, or custom game schemes like `mygame://auth/callback`), **Roles**, **Permissions**, and ban controls.
- **Scoped Subject (`sub`)** — Every token emits `sub = "{auth_id}.{service_id}"`, giving downstream game and storage backends a deterministic, namespace-isolated player ID while preserving one central **User** (`auth_id`).
- **OAuth 2.0 / OIDC + PKCE (`S256`)** — Supports public PKCE clients (desktop, mobile, Unity/Godot, SPAs) and confidential server clients, issuing RS256 JWTs (`access_token` 15m, `id_token` 1h) verifiable via `/.well-known/jwks.json`.
- **Rotating Refresh Tokens** — 30-day opaque refresh tokens that rotate on every use, with automatic reuse detection that revokes the entire token family.
- **Google SSO + Seamless Sign-In** — Configure Google OAuth credentials in the Admin UI (encrypted with AES-256-GCM in PostgreSQL) or env vars. Pass `provider=google` on `/oauth/authorize` to skip SENTRA's login screen and route directly through Google.
- **Local Accounts & Email Verification** — Username/password sign-up and login (`scrypt` password hashing) with optional SMTP email verification.
- **Per-Service RBAC in JWTs** — Auto-enrolls Users on first sign-in with default roles (e.g., `player`) and embeds resolved `roles` and flattened `permissions` directly in JWT claims and `/oauth/userinfo`.
- **Zero-Ceremony Operations** — Auto-generates and persists RS256 signing keys in PostgreSQL on first run, exposes Swagger/OpenAPI docs at `/api/docs` with `snt_...` Admin API Tokens, and ships as a standalone Docker image with automatic startup migrations.

---

## Free Hosted Instance

Want to try SENTRA right away without self-hosting? A public instance is available and **free to use for testing**:

> **Base URL:** [`https://auth.smartitechnology.com`](https://auth.smartitechnology.com)

- **OIDC Discovery:** [`/.well-known/openid-configuration`](https://auth.smartitechnology.com/.well-known/openid-configuration)
- **JWKS Public Keys:** [`/.well-known/jwks.json`](https://auth.smartitechnology.com/.well-known/jwks.json)
- **Interactive API Docs (Swagger):** [`/api/docs`](https://auth.smartitechnology.com/api/docs)
- **Hosted Documentation:** [`/docs`](https://auth.smartitechnology.com/docs)

Both included example apps ([`test_app`](./test_app) and [`test_app_2`](./test_app_2)) target `https://auth.smartitechnology.com` out of the box—just register a test **Service** or ask for a sandbox `client_id` and run them locally.

> [!NOTE]
> Use `https://auth.smartitechnology.com` for evaluation, prototyping, and integration testing. For production workloads with full control over your users and signing keys, self-host SENTRA using the [Quick Start](#quick-start) or [Deployment Guide](./docs/DEPLOYMENT.md).

---

## How It Works

```mermaid
sequenceDiagram
    autonumber
    participant Client as Game / App Client
    participant Sentra as SENTRA (IdP)
    participant Google as Google OAuth (Optional)

    Client->>Sentra: GET /oauth/authorize (client_id, redirect_uri, PKCE S256, optional provider=google)
    alt No active SSO session
        Sentra->>Google: Redirect to Google OAuth (or render /login)
        Google-->>Sentra: Callback with verified identity
    end
    Note over Sentra: Auto-enroll User in Service & resolve Roles / Permissions
    Sentra-->>Client: 302 redirect_uri?code=...&state=...
    Client->>Sentra: POST /oauth/token (code + code_verifier)
    Sentra-->>Client: RS256 access_token, id_token, rotating refresh_token
```

### Scoped Subject & JWT Claims

Every token and `/oauth/userinfo` response scopes the central User (`auth_id`) to the requesting **Service** (`service_id`):

```json
{
  "iss": "https://auth.example.com",
  "sub": "usr_7f9a1c2d3e4f5a6b7c8d9e0f.my-rpg",
  "aud": "my-rpg",
  "service_id": "my-rpg",
  "auth_id": "usr_7f9a1c2d3e4f5a6b7c8d9e0f",
  "email": "player@example.com",
  "name": "Player One",
  "picture": "https://...",
  "roles": ["player", "vip"],
  "permissions": ["match:join", "cosmetics:vip"],
  "token_use": "access",
  "iat": 1764680000,
  "exp": 1764680900
}
```

Game servers and storage backends validate JWTs locally using `/.well-known/jwks.json` (`RS256`) and use `sub`, `roles`, and `permissions` directly—with no per-request callback to SENTRA required.

---

## Domain Model

SENTRA follows a strict canonical vocabulary (see [GLOSSARY.md](./GLOSSARY.md)):

| Term | Meaning |
| :--- | :--- |
| **Service** | An isolated authentication boundary (realm) representing a registered game or app with its own `service_id`, redirect URIs, and RBAC rules. |
| **User** | A person with a central identity (`auth_id`), authenticated via Google SSO or local credentials. |
| **Admin** | A **User** authorized to manage **Service** configurations, **User** access, settings, and API tokens in `/admin`. |
| **Service Access** | Membership linking a **User** to a **Service**, holding per-service ban state and assigned **Role** entries. |
| **Role** | A named authority group scoped to a single **Service** that bundles zero or more **Permission** entries. |
| **Permission** | A fine-grained capability identifier (e.g., `match:join`, `chat:ban`) scoped to a **Service** and granted via a **Role**. |

---

## OAuth 2.0 / OIDC Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/.well-known/openid-configuration` | `GET` | Standard OIDC discovery metadata |
| `/.well-known/jwks.json` | `GET` | RS256 public signing key(s) (`Cache-Control: max-age=300`) |
| `/oauth/authorize` | `GET` | Authorization Code + PKCE (`S256`) flow; supports `provider=google` |
| `/oauth/token` | `POST` | Exchanges `authorization_code` or rotating `refresh_token` for RS256 JWTs |
| `/oauth/userinfo` | `GET` | Returns live profile, ban check, and Service RBAC claims for a Bearer `access_token` |
| `/oauth/revoke` | `POST` | Revokes a refresh token |
| `/oauth/logout` | `GET`, `POST` | Clears central SSO session and optionally redirects to `post_logout_redirect_uri` |
| `/api/docs` | `GET` | Interactive Swagger UI for OIDC & Admin APIs (`/api/openapi.json`) |
| `/api/health` | `GET` | Healthcheck verifying PostgreSQL connectivity |

---

## Quick Start

### Prerequisites

- **Node.js 20+**
- **Docker** (for local PostgreSQL 16)
- *(Optional)* A **Google Cloud OAuth 2.0 Web Client** if enabling Google SSO

### 1. Run Locally

```bash
cd app
cp .env.example .env
```

Set `SESSION_SECRET` in `app/.env` to a random 32+ character string (e.g. `openssl rand -hex 32`), then start PostgreSQL, apply Drizzle migrations, and boot the dev server:

```bash
docker compose up -d postgres
npm install
npm run db:migrate
npm run dev
```

Open **`http://localhost:3000`**:

1. Sign in at `/login` with the bootstrap admin (`admin` / `password`, overridable via `DEFAULT_ADMIN_USERNAME` and `DEFAULT_ADMIN_PASSWORD`).
2. Complete `/admin/setup` to create your permanent **Admin** account (which automatically disables the default `admin` account).
3. *(Optional)* Enable Google SSO in **Admin → Settings** (`/admin/settings`) using `http://localhost:3000/api/auth/google/callback` as the authorized redirect URI.
4. Register your first **Service** in **Admin → Services** (`/admin/services`) and define **Roles** and **Permissions**.

### 2. Try the Example Clients

Two minimal PKCE client apps are included in the repository:

- **[`test_app`](./test_app)** — Standard OAuth 2.0 + PKCE login flow (`http://localhost:3001`)
- **[`test_app_2`](./test_app_2)** — Seamless Google Sign-In (`provider=google`) flow (`http://localhost:3002`)

### 3. Deploy with Docker / Dokploy

[`app/Dockerfile`](./app/Dockerfile) builds a multi-stage standalone Next.js image (`node:22-alpine`) whose entrypoint automatically runs Drizzle migrations before starting `server.js`:

- **Build Context:** `app`
- **Dockerfile:** `app/Dockerfile`
- **Port:** `3000`
- **Healthcheck:** `/api/health`

See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for the full Dokploy setup walkthrough.

---

## Environment Variables

RS256 JWT signing keys are auto-generated and persisted in PostgreSQL by default, and Google OAuth credentials can be managed in `/admin/settings`—keeping deployment configuration minimal:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_ISSUER_URL` | Yes | Public base URL of SENTRA (no trailing slash) |
| `SESSION_SECRET` | Yes | 32+ char secret for cookie signing & AES-256-GCM encryption of DB secrets |
| `PORT` | No | HTTP port (defaults to `3000`) |
| `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` | No | Initial bootstrap admin credentials (defaults to `admin` / `password`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | Optional env fallback for Google SSO (overridden by Admin UI settings) |
| `ADMIN_EMAILS` | No | Comma-separated Google emails granted Admin access on first Google login |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | No | SMTP settings for signup verification emails |
| `REQUIRE_EMAIL_VERIFICATION` | No | Require email verification on local sign-up (`false` by default) |
| `JWT_KEY_ID`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY` | No | Optional override for the auto-generated PostgreSQL RS256 keys |

---

## Repository Structure

```text
.
├── app/                     # Next.js App Router monolith, Drizzle schema/migrations, Dockerfile
│   ├── drizzle/             # PostgreSQL SQL migrations
│   ├── scripts/             # Migration & key helper scripts
│   └── src/
│       ├── app/             # OIDC endpoints, Admin UI, Swagger (/api/docs), healthcheck
│       ├── components/      # Admin & auth UI components
│       ├── db/              # Drizzle schema & database client
│       └── lib/             # JWT/JWKS, PKCE, crypto, RBAC, session, Google OAuth, mailer
├── docs/                    # Guides & Architecture Decision Records (docs/adr/)
├── test_app/                # Minimal PKCE client example
├── test_app_2/              # Seamless Google Sign-In (provider=google) client example
├── GLOSSARY.md              # Canonical domain vocabulary
└── mkdocs.yml               # Documentation site configuration (served at /docs)
```

---

## Documentation

- **[GLOSSARY.md](./GLOSSARY.md)** — Canonical domain terminology (**Service**, **User**, **Admin**, **Service Access**, **Role**, **Permission**)
- **[docs/sentra-client.md](./docs/sentra-client.md)** — OAuth 2.0 / PKCE integration contract, `provider=google` flow, JWT claims, and token endpoints
- **[docs/admin-guide.md](./docs/admin-guide.md)** — Admin bootstrap, Google SSO setup, Service & RBAC management, and API tokens
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — System boundaries, OIDC endpoints, and token design
- **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)** — Local development and Dokploy production deployment
- **[docs/adr/](./docs/adr/)** — Architecture Decision Records ([0001](./docs/adr/0001-minimal-nextjs-oidc-idp.md), [0002](./docs/adr/0002-scoped-service-subject-and-auth-only-boundary.md))
