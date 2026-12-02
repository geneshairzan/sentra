# SENTRA Architecture

SENTRA is a single Next.js (App Router) application backed by PostgreSQL (via Drizzle ORM) that acts as a lightweight OAuth 2.0 / OIDC Identity Provider and Admin Console.

## Domain Boundaries

Canonical vocabulary lives in [GLOSSARY.md](../GLOSSARY.md).

- **Authentication**: Single Google SSO upstream login establishes a central HTTP-only SSO session cookie (`cga_sso`).
- **Realm Isolation (`Service`)**: Each game/app registers as a **Service** with a unique `service_id`, `redirect_uris`, and optional `client_secret` (public PKCE clients omit the secret).
- **Scoped Subject**: Tokens issued for a **Service** set `sub = "{auth_id}.{service_id}"`, while `users.id` (`auth_id`) remains the single central identity.
- **Per-Service RBAC**: Each **Service** owns its own **Role** and **Permission** definitions. On first sign-in to a **Service**, a **User** is auto-enrolled in `service_users` and assigned any default roles (e.g., `player`). Assigned roles and flattened permissions are embedded in JWTs (`roles`, `permissions`) and `/oauth/userinfo`.

## OAuth 2.0 / OIDC Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/.well-known/openid-configuration` | `GET` | OIDC discovery document |
| `/.well-known/jwks.json` | `GET` | RS256 public signing key(s) |
| `/oauth/authorize` | `GET` | Starts Authorization Code + PKCE (`S256`) flow |
| `/oauth/token` | `POST` | Exchanges `authorization_code` or `refresh_token` for RS256 JWTs + rotating refresh token |
| `/oauth/userinfo` | `GET` | Returns `{ sub, service_id, email, name, picture, roles, permissions }` for Bearer access token |
| `/oauth/revoke` | `POST` | Revokes a refresh token |
| `/oauth/logout` | `GET`, `POST` | Clears central SSO session and optionally redirects to `post_logout_redirect_uri` |
| `/api/health` | `GET` | Healthcheck verifying PostgreSQL connectivity |

## JWT Claims (`access_token` & `id_token`)

```json
{
  "iss": "https://auth.example.com",
  "sub": "usr_01J... .my-game",
  "aud": "my-game",
  "service_id": "my-game",
  "auth_id": "usr_01J...",
  "email": "player@example.com",
  "name": "Player Name",
  "picture": "https://...",
  "roles": ["player", "vip"],
  "permissions": ["match:join", "cosmetics:vip"]
}
```

## Integrating a Game / Service

1. Create a **Service** in `/admin/services` (e.g., `service_id = "my-game"`, add callback URI such as `mygame://auth/callback`, `http://127.0.0.1:41234/callback`, or `https://game.example.com/callback`).
2. Direct the player's browser/webview to `/oauth/authorize` with `response_type=code`, `client_id=my-game`, `redirect_uri=...`, `scope=openid profile email`, `state=...`, `code_challenge=...`, and `code_challenge_method=S256`.
3. Exchange the returned `code` + `code_verifier` (and `client_secret` if configured) at `POST /oauth/token`.
4. Validate JWTs in your game backend using `/.well-known/jwks.json` and read `sub` (`{auth_id}.{service_id}`), `roles`, and `permissions`.
