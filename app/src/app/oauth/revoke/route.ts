import { isNull, eq, and } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { refreshTokens } from "@/db/schema";
import { corsOptionsResponse, jsonWithCors } from "@/lib/cors";
import { sha256Hex } from "@/lib/crypto";

export function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  let token = "";

  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as { token?: string };
    token = body.token ?? "";
  } else {
    const form = new URLSearchParams(await request.text());
    token = form.get("token") ?? "";
  }

  if (token) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.tokenHash, sha256Hex(token)), isNull(refreshTokens.revokedAt)));
  }

  return jsonWithCors({ revoked: true }, { status: 200 });
}
