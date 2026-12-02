# SENTRA Client API Contract

This document defines the authentication and token contract for **Services** (games and applications) integrating with SENTRA.

Base URL (Production): `https://auth.smartitechnology.com`

---

## 1. Prerequisites in SENTRA Admin

Before a client can authenticate players:

1. Register a **Service** in `/admin/services` (e.g., `service_id = "my-rpg"`).
2. Add one or more **Redirect URIs**:
   - Web apps: `https://game.example.com/callback`
   - Localhost / desktop loopback: `http://127.0.0.1:41234/callback` or `http://localhost/callback` (ephemeral loopback ports are accepted)
   - Native / mobile / custom game schemes: `mygame://auth/callback`
3. Choose client mode:
   - **Public PKCE Client** (no `client_secret`, recommended for desktop, mobile, Unity/Godot, and SPAs)
   - **Confidential Client** (issues a `client_secret` for server-to-server backends; PKCE is still supported)

---

## 2. OIDC Discovery & JWKS

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/.well-known/openid-configuration` | `GET` | Standard OIDC discovery metadata |
| `/.well-known/jwks.json` | `GET` | RS256 public signing key(s) (`Cache-Control: max-age=300`) |

Clients and game backends should verify JWT signatures using the public key(s) from `/.well-known/jwks.json` (`alg: RS256`).

---

## 3. Authorization Request (`GET /oauth/authorize`)

Redirect the player's browser or system webview to:

```http
GET /oauth/authorize
  ?response_type=code
  &client_id=<service_id>
  &redirect_uri=<registered_redirect_uri>
  &scope=openid%20profile%20email
  &state=<random_csrf_state>
  &code_challenge=<base64url(sha256(code_verifier))>
  &code_challenge_method=S256
  &nonce=<optional_nonce>
```

### Query Parameters

| Parameter | Required | Notes |
| :--- | :--- | :--- |
| `response_type` | Yes | Must be `code` |
| `client_id` | Yes | The **Service** `service_id` slug |
| `redirect_uri` | Yes | Must match a registered URI on the Service |
| `code_challenge` | Yes (Public) | PKCE `S256` challenge (`BASE64URL(SHA256(code_verifier))`) |
| `code_challenge_method` | Yes (with PKCE) | Must be `S256` |
| `scope` | No | Defaults to `openid profile email` |
| `state` | Recommended | Echoed back unchanged on redirect |
| `nonce` | No | Echoed into `id_token` if supplied |
| `provider` | No | Optional IdP hint (`google`). When unauthenticated and Google SSO is enabled, skips SENTRA's `/login` screen and redirects directly to Google sign-in before returning to your `redirect_uri`. |

### Callback Response

On success, SENTRA auto-enrolls the **User** into the **Service** (assigning default roles such as `player` on first login) and redirects to:

```http
<redirect_uri>?code=<one_time_code>&state=<state>
```

- Authorization codes expire in **5 minutes** and are single-use.
- If the User is globally banned or banned on this Service, login is denied on SENTRA's login screen.

---

## Seamless Google Sign-In

If your app has its own **"Continue with Google"** button and you want to skip SENTRA's `/login` screen, pass `provider=google` to `GET /oauth/authorize`.

### Flow Diagram

```text
Your App                  SENTRA                         Google
   |                         |                             |
   | 1. GET /oauth/authorize |                             |
   |    ?...&provider=google |                             |
   |------------------------>|                             |
   |                         | (already has SSO session?)  |
   |                         |-- Yes --> 302 redirect_uri  |
   |                         |           ?code=...&state=  |
   |                         |                             |
   |                         | 2. No session:              |
   |                         |    302 /api/auth/google     |
   |                         |    -> Google OAuth          |
   |                         |---------------------------->|
   |                         |                             |
   |                         | 3. Google callback          |
   |                         |    /api/auth/google/callback|
   |                         |<----------------------------|
   |                         |                             |
   | 4. 302 redirect_uri     | (sets SSO cookie, enrolls   |
   |    ?code=...&state=...  |  user, issues auth code)    |
   |<------------------------|                             |
   |                         |                             |
   | 5. POST /oauth/token    |                             |
   |------------------------>|                             |
   | 6. JWTs + refresh_token |                             |
   |<------------------------|                             |
```

### Example Authorization URL

```http
GET https://auth.smartitechnology.com/oauth/authorize
  ?response_type=code
  &client_id=my-app
  &redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback
  &scope=openid%20profile%20email
  &state=random_csrf_state
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256
  &provider=google
```

### Behavior Notes

- **Prerequisites:** Google SSO must be enabled in **Admin → Settings** (`/admin/settings`). Only SENTRA's callback (`/api/auth/google/callback`) needs to be registered in Google Cloud Console; your custom apps only register their `redirect_uri` in SENTRA.
- **Existing session:** If the user already holds a valid SENTRA SSO cookie, `provider=google` skips the Google prompt and redirects immediately back to your `redirect_uri` with `code`.
- **Upfront validation:** SENTRA validates `client_id`, `redirect_uri`, `response_type`, and PKCE before redirecting to Google.
- **Fallback:** If Google SSO is disabled, SENTRA redirects to `/login?error=google_not_configured` while preserving the authorization request.

---

## 4. Token Exchange (`POST /oauth/token`)

Accepts `application/x-www-form-urlencoded` or `application/json`. CORS is enabled (`*`).

### 4A. Exchange Authorization Code

```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code=<one_time_code>
&redirect_uri=<same_redirect_uri>
&client_id=<service_id>
&code_verifier=<raw_pkce_verifier>
```

For confidential clients, also pass `client_secret` in the body or via `Authorization: Basic base64(client_id:client_secret)`.

### 4B. Refresh Tokens (Rotating)

```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=refresh_token
&refresh_token=<refresh_token>
&client_id=<service_id>
```

Refresh tokens live for **30 days** and rotate on every use. Reusing an already-rotated refresh token revokes the entire token family (`400 invalid_grant`).

### Token Response (`200 OK`)

```json
{
  "token_type": "Bearer",
  "access_token": "<RS256 JWT (15m)>",
  "id_token": "<RS256 JWT (1h)>",
  "refresh_token": "<opaque rotating token (30d)>",
  "expires_in": 900,
  "scope": "openid profile email"
}
```

### Error Response (`400` / `401` / `403`)

```json
{
  "error": "invalid_grant",
  "error_description": "Authorization code is invalid, expired, or used."
}
```

---

## 5. JWT Claims Contract (`access_token` & `id_token`)

```json
{
  "iss": "https://auth.smartitechnology.com",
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

- **`sub`**: Composite subject **`{auth_id}.{service_id}`**. Use `sub` directly as your game's player ID or external save-storage key.
- **`roles`**: Array of **Role** names assigned to this **User** inside this **Service**.
- **`permissions`**: Flattened array of **Permission** identifiers granted by those roles.

---

## 6. UserInfo (`GET /oauth/userinfo`)

Fetches live **User** profile, bans, and current **Service** RBAC claims using the `access_token`:

```http
GET /oauth/userinfo
Authorization: Bearer <access_token>
```

Returns `200 OK`:

```json
{
  "sub": "usr_7f9a1c2d3e4f5a6b7c8d9e0f.my-rpg",
  "auth_id": "usr_7f9a1c2d3e4f5a6b7c8d9e0f",
  "service_id": "my-rpg",
  "email": "player@example.com",
  "email_verified": true,
  "name": "Player One",
  "picture": "https://...",
  "roles": ["player"],
  "permissions": ["match:join"]
}
```

Returns `401 invalid_token` if the token is invalid/expired, or `403 access_denied` if the User is banned or the Service is disabled.

---

## 7. Revoke & Logout

- **Revoke refresh token:**
  ```http
  POST /oauth/revoke
  Content-Type: application/x-www-form-urlencoded

  token=<refresh_token>
  ```
- **End central SSO session:**
  ```http
  GET /oauth/logout?client_id=<service_id>&post_logout_redirect_uri=<registered_uri>
  ```
