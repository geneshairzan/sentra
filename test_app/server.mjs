import { createHash, randomBytes } from "node:crypto";
import http from "node:http";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional if environment variables are already set
}

const PORT = Number(process.env.PORT || "3001");
const SENTRA_URL = (process.env.SENTRA_URL || "https://auth.smartitechnology.com").replace(/\/+$/, "");
const CLIENT_ID = process.env.CLIENT_ID || "test-app";
const CLIENT_SECRET = process.env.CLIENT_SECRET || "";
const REDIRECT_URI = process.env.REDIRECT_URI || `http://localhost:${PORT}/callback`;

const SESSION_COOKIE = "test_app_sid";
const pendingStates = new Map();
const sessions = new Map();

function randomToken(bytes = 24) {
  return randomBytes(bytes).toString("base64url");
}

function sha256Base64Url(value) {
  return createHash("sha256").update(value).digest("base64url");
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function layout(title, bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #09090b;
      color: #f4f4f5;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #18181b;
      border: 1px solid #27272a;
      border-radius: 16px;
      padding: 28px;
      box-sizing: border-box;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    h1 { margin: 0 0 6px; font-size: 20px; }
    p { margin: 0 0 18px; color: #a1a1aa; font-size: 14px; line-height: 1.5; }
    .btn {
      display: inline-block;
      width: 100%;
      box-sizing: border-box;
      text-align: center;
      padding: 11px 16px;
      border-radius: 10px;
      background: #4f46e5;
      color: #fff;
      font-weight: 600;
      font-size: 14px;
      text-decoration: none;
      border: 0;
      cursor: pointer;
    }
    .btn:hover { background: #6366f1; }
    .btn-secondary {
      background: #27272a;
      color: #e4e4e7;
      margin-top: 10px;
    }
    .btn-secondary:hover { background: #3f3f46; }
    .box {
      background: #09090b;
      border: 1px solid #27272a;
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 18px;
      font-size: 13px;
    }
    .row { margin-bottom: 8px; }
    .row:last-child { margin-bottom: 0; }
    .label { color: #71717a; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
    .val { color: #f4f4f5; margin-top: 2px; word-break: break-all; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #c7d2fe; }
    .error {
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.35);
      color: #fecaca;
      padding: 12px;
      border-radius: 10px;
      font-size: 13px;
      margin-bottom: 16px;
    }
  </style>
</head>
<body>
  <div class="card">${bodyHtml}</div>
</body>
</html>`;
}

function sendHtml(res, status, html, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    ...extraHeaders,
  });
  res.end(html);
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
  const cookies = parseCookies(req);
  const sid = cookies[SESSION_COOKIE];
  const currentUser = sid ? sessions.get(sid) : null;

  if (reqUrl.pathname === "/") {
    if (currentUser) {
      return sendHtml(
        res,
        200,
        layout(
          "SENTRA Test App — Signed In",
          `
            <h1>Logged In</h1>
            <p>Authenticated via <code>${escapeHtml(SENTRA_URL)}</code></p>
            <div class="box">
              <div class="row">
                <div class="label">Name</div>
                <div class="val">${escapeHtml(currentUser.name)}</div>
              </div>
              <div class="row">
                <div class="label">Email</div>
                <div class="val">${escapeHtml(currentUser.email)}</div>
              </div>
              <div class="row">
                <div class="label">Scoped Subject (sub)</div>
                <div class="val"><code>${escapeHtml(currentUser.sub)}</code></div>
              </div>
              <div class="row">
                <div class="label">Roles</div>
                <div class="val"><code>${escapeHtml((currentUser.roles || []).join(", ") || "none")}</code></div>
              </div>
            </div>
            <a class="btn btn-secondary" href="/logout">Sign out</a>
          `,
        ),
      );
    }

    return sendHtml(
      res,
      200,
      layout(
        "SENTRA Test App",
        `
          <h1>SENTRA Test App</h1>
          <p>Sign in via <code>${escapeHtml(SENTRA_URL)}</code> to view your name and email.</p>
          <div class="box">
            <div class="row">
              <div class="label">Service ID (client_id)</div>
              <div class="val"><code>${escapeHtml(CLIENT_ID)}</code></div>
            </div>
            <div class="row">
              <div class="label">Redirect URI</div>
              <div class="val"><code>${escapeHtml(REDIRECT_URI)}</code></div>
            </div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a class="btn" href="/login">Sign in with SENTRA</a>
            <a class="btn btn-secondary" href="/login?provider=google">Continue with Google</a>
          </div>
        `,
      ),
    );
  }

  if (reqUrl.pathname === "/login") {
    const state = randomToken(24);
    const codeVerifier = randomToken(32);
    const codeChallenge = sha256Base64Url(codeVerifier);
    const provider = reqUrl.searchParams.get("provider");

    pendingStates.set(state, { codeVerifier, expiresAt: Date.now() + 10 * 60 * 1000 });

    const authUrl = new URL(`${SENTRA_URL}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
    authUrl.searchParams.set("scope", "openid profile email");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    if (provider) {
      authUrl.searchParams.set("provider", provider);
    }

    res.writeHead(302, { Location: authUrl.toString() });
    res.end();
    return;
  }

  if (reqUrl.pathname === "/callback") {
    const oauthError = reqUrl.searchParams.get("error");
    const oauthDesc = reqUrl.searchParams.get("error_description");
    if (oauthError) {
      return sendHtml(
        res,
        400,
        layout(
          "Auth Error",
          `
            <h1>Authentication Error</h1>
            <div class="error"><strong>${escapeHtml(oauthError)}</strong>${oauthDesc ? `: ${escapeHtml(oauthDesc)}` : ""}</div>
            <a class="btn btn-secondary" href="/">Back</a>
          `,
        ),
      );
    }

    const code = reqUrl.searchParams.get("code");
    const state = reqUrl.searchParams.get("state");
    const pending = state ? pendingStates.get(state) : null;
    if (state) pendingStates.delete(state);

    if (!code || !pending || pending.expiresAt < Date.now()) {
      return sendHtml(
        res,
        400,
        layout(
          "Invalid State",
          `
            <h1>Invalid or Expired Login State</h1>
            <div class="error">Missing authorization code or expired OAuth state.</div>
            <a class="btn btn-secondary" href="/">Try again</a>
          `,
        ),
      );
    }

    const tokenBody = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      client_id: CLIENT_ID,
      code_verifier: pending.codeVerifier,
    });
    if (CLIENT_SECRET) {
      tokenBody.set("client_secret", CLIENT_SECRET);
    }

    const tokenRes = await fetch(`${SENTRA_URL}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenBody,
    });

    const tokenJson = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      return sendHtml(
        res,
        502,
        layout(
          "Token Exchange Failed",
          `
            <h1>Token Exchange Failed</h1>
            <div class="error">${escapeHtml(tokenJson.error_description || tokenJson.error || `HTTP ${tokenRes.status}`)}</div>
            <a class="btn btn-secondary" href="/">Back</a>
          `,
        ),
      );
    }

    const userInfoRes = await fetch(`${SENTRA_URL}/oauth/userinfo`, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userInfo = await userInfoRes.json().catch(() => ({}));

    if (!userInfoRes.ok || !userInfo.email) {
      return sendHtml(
        res,
        502,
        layout(
          "UserInfo Failed",
          `
            <h1>UserInfo Request Failed</h1>
            <div class="error">${escapeHtml(userInfo.error || `HTTP ${userInfoRes.status}`)}</div>
            <a class="btn btn-secondary" href="/">Back</a>
          `,
        ),
      );
    }

    const newSid = randomToken(24);
    sessions.set(newSid, {
      name: userInfo.name || userInfo.email,
      email: userInfo.email,
      sub: userInfo.sub,
      roles: userInfo.roles || [],
    });

    res.writeHead(302, {
      Location: "/",
      "Set-Cookie": `${SESSION_COOKIE}=${encodeURIComponent(newSid)}; HttpOnly; Path=/; SameSite=Lax`,
    });
    res.end();
    return;
  }

  if (reqUrl.pathname === "/logout") {
    if (sid) sessions.delete(sid);
    res.writeHead(302, {
      Location: "/",
      "Set-Cookie": `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`,
    });
    res.end();
    return;
  }

  sendHtml(res, 404, layout("Not Found", `<h1>404</h1><p>Page not found.</p><a class="btn" href="/">Home</a>`));
});

server.listen(PORT, () => {
  console.log(`[test_app] Listening on http://localhost:${PORT}`);
  console.log(`[test_app] SENTRA URL: ${SENTRA_URL} | client_id: ${CLIENT_ID}`);
});
