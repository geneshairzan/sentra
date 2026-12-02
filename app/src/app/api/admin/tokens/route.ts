import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { apiTokens } from "@/db/schema";
import { withAuthenticatedUser } from "@/lib/admin-api";
import { randomToken, sha256Hex } from "@/lib/crypto";

const createTokenSchema = z.object({
  name: z.string().trim().min(1, "Token name is required").max(80),
  expiresInDays: z.number().int().min(1).max(3650).nullable().optional(),
});

export async function GET() {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const list = await db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      tokenPrefix: apiTokens.tokenPrefix,
      lastUsedAt: apiTokens.lastUsedAt,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.userId, auth.user.id))
    .orderBy(desc(apiTokens.createdAt));

  return NextResponse.json({ tokens: list });
}

export async function POST(request: NextRequest) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = createTokenSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const rawToken = `snt_${randomToken(32)}`;
  const tokenPrefix = rawToken.slice(0, 14);
  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const [created] = await db
    .insert(apiTokens)
    .values({
      userId: auth.user.id,
      name: parsed.data.name,
      tokenPrefix,
      tokenHash: sha256Hex(rawToken),
      expiresAt,
    })
    .returning({
      id: apiTokens.id,
      name: apiTokens.name,
      tokenPrefix: apiTokens.tokenPrefix,
      lastUsedAt: apiTokens.lastUsedAt,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    });

  return NextResponse.json({ token: rawToken, record: created }, { status: 201 });
}
