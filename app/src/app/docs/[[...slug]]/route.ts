import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DOCS_ROOT = path.resolve(process.cwd(), "docs-site");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

async function statIfExists(targetPath: string) {
  try {
    return await fs.stat(targetPath);
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug?: string[] }> },
) {
  const { slug = [] } = await context.params;
  const rel = slug.join("/");
  const resolved = path.resolve(DOCS_ROOT, rel);

  if (resolved !== DOCS_ROOT && !resolved.startsWith(`${DOCS_ROOT}${path.sep}`)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let filePath = resolved;
  const stat = await statIfExists(resolved);

  if (stat?.isDirectory()) {
    filePath = path.join(resolved, "index.html");
  } else if (!stat) {
    const htmlCandidate = `${resolved}.html`;
    if (await statIfExists(htmlCandidate)) {
      filePath = htmlCandidate;
    } else {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  const fileStat = await statIfExists(filePath);
  if (!fileStat?.isFile()) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";

  if (ext === ".html" && !request.nextUrl.pathname.endsWith(".html") && !request.nextUrl.pathname.endsWith("/")) {
    let html = await fs.readFile(filePath, "utf8");
    const baseHref = rel ? `/docs/${rel.replace(/\/+$/, "")}/` : "/docs/";
    if (!html.includes("<base ")) {
      html = html.replace("<head>", `<head>\n  <base href="${baseHref}" />`);
    }
    if (!rel) {
      html = html.replace('"base": "."', '"base": "/docs/"').replace('"base":"."', '"base":"/docs/"');
    }
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-cache",
      },
    });
  }

  const body = await fs.readFile(filePath);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
    },
  });
}
