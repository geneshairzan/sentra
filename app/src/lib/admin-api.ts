import { and, eq, gt, isNull, or } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { apiTokens, users } from "@/db/schema";
import { sha256Hex } from "./crypto";
import { getCurrentSessionUser, type SessionUser } from "./session";

export async function withAdminAuth(): Promise<
  { admin: SessionUser; errorResponse?: never } | { admin?: never; errorResponse: NextResponse }
> {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    const rawToken = authHeader.slice(7).trim();
    if (!rawToken) {
      return { errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    }

    const now = new Date();
    const rows = await db
      .select({
        tokenId: apiTokens.id,
        user: users,
      })
      .from(apiTokens)
      .innerJoin(users, eq(apiTokens.userId, users.id))
      .where(
        and(
          eq(apiTokens.tokenHash, sha256Hex(rawToken)),
          isNull(apiTokens.revokedAt),
          or(isNull(apiTokens.expiresAt), gt(apiTokens.expiresAt, now)),
        ),
      )
      .limit(1);

    const match = rows[0];
    if (!match) {
      return { errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    }
    if (match.user.isBanned || !match.user.isAdmin) {
      return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
    }

    await db
      .update(apiTokens)
      .set({ lastUsedAt: now })
      .where(eq(apiTokens.id, match.tokenId));

    return { admin: match.user };
  }

  const user = await getCurrentSessionUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.isBanned || !user.isAdmin) {
    return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { admin: user };
}
