<div align="center">

<img src="./app/src/app/icon.svg" width="76" height="76" alt="SENTRA Logo" />

# SENTRA

**One central player identity. Isolated per-game realms. Zero bloat.**

Lightweight OAuth 2.0 / OIDC Identity Provider & RBAC engine for games and apps.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![OIDC](https://img.shields.io/badge/OIDC-PKCE_%2B_RS256-0EA5E9?style=flat-square)](./docs/sentra-client.md)
[![Docker](https://img.shields.io/badge/Docker-Standalone-2496ED?style=flat-square&logo=docker&logoColor=white)](./app/Dockerfile)
[![Live Sandbox](https://img.shields.io/badge/Live_Sandbox-auth.smartitechnology.com-10B981?style=flat-square)](https://auth.smartitechnology.com)

[**Live Sandbox**](https://auth.smartitechnology.com) · [**Docs Site**](https://auth.smartitechnology.com/docs) · [**Swagger API**](https://auth.smartitechnology.com/api/docs) · [**Quick Start**](#-30-second-setup) · [**Documentation**](#-documentation)

</div>

---

<table>
  <tr>
    <td width="50%">
      <strong>🏰 Isolated Service Realms</strong><br/>
      Separate redirect URIs (web, loopback, <code>game://</code>), roles, permissions, and bans per app.
    </td>
    <td width="50%">
      <strong>🪪 Scoped Player Subject</strong><br/>
      Emits <code>sub = "{auth_id}.{service_id}"</code> while keeping one central <strong>User</strong> identity.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>🔐 OIDC + Seamless Google SSO</strong><br/>
      PKCE (<code>S256</code>), local accounts, encrypted Google creds, and direct <code>provider=google</code> routing.
    </td>
    <td width="50%">
      <strong>⚡ Stateless RS256 RBAC</strong><br/>
      <code>roles</code> &amp; <code>permissions</code> inside signed JWTs verified via <code>/.well-known/jwks.json</code>.
    </td>
  </tr>
</table>

```mermaid
flowchart LR
    U["Player (Google SSO / Local)"] --> S["SENTRA IdP (/oauth/authorize)"]
    S --> R1["Service: my-rpg"]
    S --> R2["Service: launcher"]
    R1 --> J1["RS256 JWT — sub: usr.my-rpg | roles & permissions"]
    R2 --> J2["RS256 JWT — sub: usr.launcher | roles & permissions"]
```

---

## ⚡ Try Live (No Setup)

Test right now against the free public sandbox at **[`auth.smartitechnology.com`](https://auth.smartitechnology.com)**:

- **Hosted Docs:** [`/docs`](https://auth.smartitechnology.com/docs) · **Swagger UI:** [`/api/docs`](https://auth.smartitechnology.com/api/docs)
- **OIDC Discovery:** [`/.well-known/openid-configuration`](https://auth.smartitechnology.com/.well-known/openid-configuration) · **JWKS:** [`/.well-known/jwks.json`](https://auth.smartitechnology.com/.well-known/jwks.json)
- **Example Clients:** [`_test/test_app`](./_test/test_app) (PKCE) & [`_test/test_app_2`](./_test/test_app_2) (Seamless Google Sign-In)

> [!TIP]
> Self-host in production for full control over your users and signing keys.

---

## 🚀 30-Second Setup

```bash
cd app && cp .env.example .env   # set SESSION_SECRET (32+ chars)
docker compose up -d postgres
npm install && npm run db:migrate && npm run dev
```

Sign in at `http://localhost:3000/login` (`admin` / `password`) to create your permanent **Admin**, enable Google SSO, and register a **Service**.  
Full env vars, Dokploy Docker deployment, and walkthroughs live in the docs below.

---

## 📚 Documentation

| Guide | What's Inside |
| :--- | :--- |
| [**Overview**](./docs/index.md) | Core concepts and typical setup flow |
| [**Client API Contract**](./docs/sentra-client.md) | OAuth 2.0 / PKCE (`S256`), `provider=google`, JWT claims, token rotation |
| [**Email Proxy**](./docs/email-proxy.md) | Send OTP and email verification emails via SENTRA SMTP with fixed templates |
| [**Admin Guide**](./docs/admin-guide.md) | Bootstrap admin, Google SSO setup, Service RBAC, `snt_...` API tokens |
| [**Architecture**](./docs/ARCHITECTURE.md) | System boundaries, OIDC endpoints, token design |
| [**Deployment**](./docs/DEPLOYMENT.md) | Local dev, environment variables, Docker & Dokploy setup |
| [**Glossary**](./GLOSSARY.md) | Canonical vocabulary (**Service**, **User**, **Admin**, **Role**, **Permission**) |
| [**ADRs**](./docs/adr/) | Architecture decisions ([0001](./docs/adr/0001-minimal-nextjs-oidc-idp.md), [0002](./docs/adr/0002-scoped-service-subject-and-auth-only-boundary.md)) |
