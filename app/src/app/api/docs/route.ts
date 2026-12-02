import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SENTRA API Docs (Swagger)</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #fafafa; font-family: system-ui, sans-serif; }
    .topbar-note {
      background: #18181b;
      color: #e4e4e7;
      padding: 10px 20px;
      font-size: 13px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid #27272a;
    }
    .topbar-note a { color: #a5b4fc; text-decoration: none; font-weight: 600; }
    .topbar-note a:hover { text-decoration: underline; }
    .topbar-links { display: flex; gap: 16px; }
  </style>
</head>
<body>
  <div class="topbar-note">
    <div>
      <strong>SENTRA Swagger UI</strong> — To call <code>/api/admin/*</code> endpoints, sign in and generate an API token at
      <a href="/admin/tokens">/admin/tokens</a>, then click <strong>Authorize</strong> below.
    </div>
    <div class="topbar-links">
      <a href="/admin">Admin Console</a>
      <a href="/docs">Guides (/docs)</a>
    </div>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: "/api/openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        persistAuthorization: true,
      });
    };
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
