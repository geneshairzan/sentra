import { and, eq, gt, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { sha256Hex } from "@/lib/crypto";
import { getIssuerUrl } from "@/lib/env";

export async function GET(request: NextRequest) {
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const rawToken = request.nextUrl.searchParams.get("token")?.trim();

  if (!rawToken) {
    return NextResponse.redirect(new URL("/login?error=invalid_verification_token", issuer));
  }

  const now = new Date();
  const consumed = await db
    .update(emailVerificationTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(emailVerificationTokens.tokenHash, sha256Hex(rawToken)),
        isNull(emailVerificationTokens.consumedAt),
        gt(emailVerificationTokens.expiresAt, now),
      ),
    )
    .returning();

  const record = consumed[0];
  if (!record) {
    return NextResponse.redirect(new URL("/login?error=invalid_verification_token", issuer));
  }

  await db
    .update(users)
    .set({ emailVerifiedAt: now, updatedAt: now })
    .where(eq(users.id, record.userId));

  return NextResponse.redirect(new URL("/login?verified=1", issuer));
}
