import { createHash, randomBytes } from "node:crypto";
import http from "node:http";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional if environment variables are already set
}

const PORT = Number(process.env.PORT || "3002");
const SENTRA_URL = (process.env.SENTRA_URL || "https://auth.smartitechnology.com").replace(/\/+$/, "");
const CLIENT_ID = process.env.CLIENT_ID || "test-app-2";
const CLIENT_SECRET = process.env.CLIENT_SECRET || "";
const REDIRECT_URI = process.env.REDIRECT_URI || `http://localhost:${PORT}/callback`;

const SESSION_COOKIE = "test_app_2_sid";
const LOGOUT_COOKIE = "test_app_2_logout";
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
      max-width: 460px;
      background: #18181b;
      border: 1px solid #27272a;
      border-radius: 16px;
      padding: 28px;
      box-sizing: border-box;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    h1 { margin: 0 0 6px; font-size: 20px; }
    p { margin: 0 0 18px; color: #a1a1aa; font-size: 14px; line-height: 1.5; }
    .badge {
      display: inline-block;
      margin-bottom: 10px;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(99, 102, 241, 0.16);
      color: #a5b4fc;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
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
    .btn-google {
      background: #ffffff;
      color: #18181b;
    }
    .btn-google:hover { background: #e4e4e7; }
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
    .profile { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .avatar { width: 44px; height: 44px; border-radius: 999px; object-fit: cover; border: 1px solid #3f3f46; }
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

const GOOGLE_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
</svg>`;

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
          "SENTRA Test 2 — Signed In",
          `
            <span class="badge">Test 2 · Seamless Google</span>
            <div class="profile">
              ${currentUser.picture ? `<img class="avatar" src="${escapeHtml(currentUser.picture)}" alt="" />` : ""}
              <div>
                <h1 style="margin:0;">${escapeHtml(currentUser.name)}</h1>
                <div style="color:#a1a1aa;font-size:13px;">${escapeHtml(currentUser.email)}</div>
              </div>
            </div>
            <div class="box">
              <div class="row">
                <div class="label">Flow Used</div>
                <div class="val"><code>${escapeHtml(currentUser.flow)}</code></div>
              </div>
              <div class="row">
                <div class="label">Scoped Subject (sub)</div>
                <div class="val"><code>${escapeHtml(currentUser.sub)}</code></div>
              </div>
              <div class="row">
                <div class="label">Roles</div>
                <div class="val"><code>${escapeHtml((currentUser.roles || []).join(", ") || "none")}</code></div>
              </div>
              <div class="row">
                <div class="label">Permissions</div>
                <div class="val"><code>${escapeHtml((currentUser.permissions || []).join(", ") || "none")}</code></div>
              </div>
            </div>
            <a class="btn btn-secondary" href="/logout">Sign out (app only)</a>
            <a class="btn btn-secondary" href="/logout?global=1">Sign out everywhere (SENTRA SSO)</a>
          `,
        ),
      );
    }

    return sendHtml(
      res,
      200,
      layout(
        "SENTRA Test 2 — Seamless Google",
        `
          <span class="badge">Test 2 · Seamless Google</span>
          <h1>Seamless Google Sign-In</h1>
          <p>Skips SENTRA's login page using <code>provider=google</code> on <code>/oauth/authorize</code>.</p>
          <div class="box">
            <div class="row">
              <div class="label">SENTRA Issuer</div>
              <div class="val"><code>${escapeHtml(SENTRA_URL)}</code></div>
            </div>
            <div class="row">
              <div class="label">Service ID (client_id)</div>
              <div class="val"><code>${escapeHtml(CLIENT_ID)}</code></div>
            </div>
            <div class="row">
              <div class="label">Redirect URI</div>
              <div class="val"><code>${escapeHtml(REDIRECT_URI)}</code></div>
            </div>
          </div>
          <a class="btn btn-google" href="/login">${GOOGLE_ICON} Continue with Google</a>
          <a class="btn btn-secondary" href="/login?standard=1">Fallback: Sign in with SENTRA</a>
        `,
      ),
    );
  }

  if (reqUrl.pathname === "/login") {
    const state = randomToken(24);
    const codeVerifier = randomToken(32);
    const codeChallenge = sha256Base64Url(codeVerifier);
    const isStandard = reqUrl.searchParams.get("standard") === "1";

    pendingStates.set(state, {
      codeVerifier,
      flow: isStandard ? "/oauth/authorize (standard)" : "/oauth/authorize?provider=google",
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const authUrl = new URL(`${SENTRA_URL}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
    authUrl.searchParams.set("scope", "openid profile email");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    if (!isStandard) {
      authUrl.searchParams.set("provider", "google");
    }

    res.writeHead(302, { Location: authUrl.toString() });
    res.end();
    return;
  }

  if (reqUrl.pathname === "/callback") {
    if (cookies[LOGOUT_COOKIE] === "1" && !reqUrl.searchParams.get("code") && !reqUrl.searchParams.get("error")) {
      res.writeHead(302, {
        Location: "/",
        "Set-Cookie": `${LOGOUT_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`,
      });
      res.end();
      return;
    }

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
      picture: userInfo.picture || null,
      sub: userInfo.sub,
      roles: userInfo.roles || [],
      permissions: userInfo.permissions || [],
      flow: pending.flow,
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
    const isGlobal = reqUrl.searchParams.get("global") === "1";

    if (isGlobal) {
      const logoutUrl = new URL(`${SENTRA_URL}/oauth/logout`);
      logoutUrl.searchParams.set("client_id", CLIENT_ID);
      logoutUrl.searchParams.set("post_logout_redirect_uri", REDIRECT_URI);
      res.writeHead(302, {
        Location: logoutUrl.toString(),
        "Set-Cookie": [
          `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`,
          `${LOGOUT_COOKIE}=1; HttpOnly; Path=/; Max-Age=120; SameSite=Lax`,
        ],
      });
      res.end();
      return;
    }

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
  console.log(`[test_app_2] Listening on http://localhost:${PORT}`);
  console.log(`[test_app_2] SENTRA URL: ${SENTRA_URL} | client_id: ${CLIENT_ID}`);
});
