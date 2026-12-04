# How to Use SENTRA

**SENTRA** is a lightweight centralized authentication and authorization service (Keycloak-style realms, simplified) for games and apps.

It provides:

- **Google SSO + Username/Password** authentication (with optional SMTP email verification on signup)
- **Email Proxy** — Services send OTP and email verification emails through SENTRA SMTP using fixed SENTRA templates ([guide](email-proxy.md))
- **Service Realms** — each registered game/app is an isolated **Service** (`service_id`)
- **Scoped Player Subject** — every token emits `sub = "{auth_id}.{service_id}"` mapped back to one central **User**
- **Per-Service RBAC** — define **Roles** and **Permissions** per Service and receive them in signed RS256 JWTs (`/.well-known/jwks.json`)

## Quick Links

- **Client Integration Contract:** [SENTRA Client Contract](./sentra-client.md)
- **Seamless Google Sign-In:** [Direct Google IdP Flow (`provider=google`)](./sentra-client.md#seamless-google-sign-in)
- **Operator Guide:** [Admin Console Guide](./admin-guide.md)
- **Interactive API Reference (Swagger):** [`/api/docs`](/api/docs)
- **System Architecture:** [Architecture](./ARCHITECTURE.md)
- **Deployment Guide:** [Dokploy & Local Deployment](./DEPLOYMENT.md)

## Typical Flow

1. **Bootstrap Admin:** Sign in at `/login` with the initial admin credentials, create your permanent Admin account, and disable the default `admin` account.
2. **Optional Google SSO:** Open **Admin → Settings** (`/admin/settings`) to enable Google SSO and store your Google Client ID & encrypted Client Secret.
3. **Register a Service:** Open **Admin → Services** (`/admin/services`), create a **Service** (e.g. `my-game`), add callback URIs, and define **Roles** / **Permissions**.
4. **Integrate Your Game:** Follow the [Client API Contract](./sentra-client.md) using OAuth 2.0 Authorization Code + PKCE (`S256`).
5. **Automate via Admin API:** Generate a personal Admin API Token in **Admin → API Tokens** (`/admin/tokens`) and test endpoints in [`/api/docs`](/api/docs).
