# SENTRA Test App

Minimal OAuth 2.0 / OIDC (PKCE) client app that signs in via `https://auth.smartitechnology.com` and renders the authenticated user's **name** and **email**.

## Setup in SENTRA

1. Open `https://auth.smartitechnology.com/admin/services` and click **New Service**:
   - **Service ID:** `test-app` (or update `CLIENT_ID` in `_test/test_app/.env` to match)
   - **Display Name:** `Test App`
   - **Redirect URI:** `http://localhost:3001/callback`
   - Leave **Generate a client_secret** unchecked (Public PKCE client).
2. Run this app:
   ```bash
   cd _test/test_app
   npm start
   ```
3. Open `http://localhost:3001` and click **Sign in with SENTRA**.
