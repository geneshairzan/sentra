# SENTRA Test App 2 — Seamless Google Sign-In

Minimal OAuth 2.0 / OIDC (PKCE) client demonstrating SENTRA's **Seamless Google Sign-In** (`provider=google`) flow, where clicking **Continue with Google** skips SENTRA's `/login` screen and routes directly through Google OAuth back to this app.

## Setup in SENTRA

1. Ensure Google SSO is enabled in `https://auth.smartitechnology.com/admin/settings`.
2. Open `https://auth.smartitechnology.com/admin/services` and click **New Service**:
   - **Service ID:** `test-app-2` (or update `CLIENT_ID` in `_test/test_app_2/.env` to match)
   - **Display Name:** `Test App 2 (Seamless)`
   - **Redirect URI:** `http://localhost:3002/callback`
   - Leave **Generate a client_secret** unchecked (Public PKCE client).
3. Run this app:
   ```bash
   cd _test/test_app_2
   npm start
   ```
4. Open `http://localhost:3002` and click **Continue with Google**.
