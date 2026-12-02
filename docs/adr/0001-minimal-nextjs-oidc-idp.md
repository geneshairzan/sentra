# Minimal Next.js OIDC Identity Provider instead of Keycloak

We need centralized Google SSO, per-game realm isolation (**Service**), and RBAC without operating Keycloak's JVM/Infinispan stack or fighting its multi-screen admin theme and configuration surface. We decided to build a minimal TypeScript/Next.js App Router monolith backed by PostgreSQL and Drizzle ORM, exposing standard OAuth 2.0 / OIDC endpoints (Authorization Code + PKCE, RS256 JWTs, JWKS, UserInfo) alongside a focused Admin UI, packaged as a standalone Docker image for Dokploy.

## Considered Options

- **Self-hosted Keycloak**: Full-featured OIDC/SAML IdP out of the box, but heavy operational footprint, slower theme/UI customization, and unnecessary complexity for a single-operator game ecosystem.
- **Managed SaaS (Auth0 / Clerk / Supabase Auth)**: Fast to start, but per-MAU pricing, vendor lock-in, and awkward per-game realm + custom `{auth_id}.{service_id}` subject formatting.
- **Custom minimal Next.js + Drizzle OIDC IdP (chosen)**: Small codebase we own completely, single deployable container with startup migrations on Dokploy, and first-class support for our **Service** + RBAC model.

## Consequences

- We own OIDC protocol compliance, PKCE verification, refresh-token rotation, and RS256 key rotation.
- Protocol surface is intentionally scoped to Authorization Code + PKCE (plus optional `client_secret`) and Refresh Token grants with Google SSO only.
