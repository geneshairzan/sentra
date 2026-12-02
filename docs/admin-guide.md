# Admin Console Guide

## 1. Initial Admin Bootstrap

On first deployment, SENTRA seeds a bootstrap administrator (`admin` / `password`, configurable via `DEFAULT_ADMIN_USERNAME` and `DEFAULT_ADMIN_PASSWORD`).

1. Visit `/login` and sign in with `admin` / `password`.
2. SENTRA redirects to `/admin/setup` prompting you to create your permanent Admin account.
3. Submitting that form creates your permanent Admin, **disables the default `admin` account**, and switches your active session.

## 2. Configure Google SSO

1. Open **Admin → Settings** (`/admin/settings`).
2. Copy the displayed **Authorized Redirect URI** (e.g. `https://auth.smartitechnology.com/api/auth/google/callback`) into Google Cloud Console.
3. Paste your **Google Client ID** and **Google Client Secret**, check **Enabled**, and click **Save Google SSO**.
4. Credentials are encrypted with AES-256-GCM at rest in PostgreSQL.

## 3. Register Services (Realms) & RBAC

1. Go to **Admin → Services** (`/admin/services`) and click **New Service**.
2. Set:
   - **Service ID**: immutable slug used as OAuth `client_id` (e.g. `my-rpg`)
   - **Redirect URIs**: `https://...`, `http://localhost/...`, or custom game schemes like `mygame://auth/callback`
   - **Confidential vs Public PKCE**: leave `client_secret` unchecked for games/clients; check it only for server backends
3. Open the Service detail page to:
   - Create **Permissions** (e.g. `match:join`, `chat:ban`)
   - Create **Roles** (e.g. `player` default, `moderator`, `gm`) and toggle which Permissions each Role grants
   - View enrolled members, their `{auth_id}.{service_id}` subject IDs, and ban/unban per Service

## 4. Manage Users

In **Admin → Users** (`/admin/users`), you can:

- Search Users by name, username, email, or `auth_id`
- Create local accounts with **New User**
- Promote/revoke global **Admin** privileges or apply a global ban
- Open any User to set/reset their password, toggle per-Service bans, or assign/unassign per-Service Roles

## 5. Admin API Tokens & Swagger (`/api/docs`)

1. Sign in as an Admin and open **Admin → API Tokens** (`/admin/tokens`).
2. Enter a label (e.g. `swagger-dev` or `ci-bot`) and click **Generate Token**.
3. Copy the `snt_...` token (shown only once).
4. Open [`/api/docs`](/api/docs), click **Authorize**, paste the token into **AdminApiToken**, and call any `/api/admin/*` endpoint.
