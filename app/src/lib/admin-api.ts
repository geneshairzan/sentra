import { and, eq, gt, isNull, or } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { apiTokens, services, users } from "@/db/schema";
import { sha256Hex } from "./crypto";
import { getCurrentSessionUser, type SessionUser } from "./session";

export type ServiceRecord = typeof services.$inferSelect;

const uuidSchema = z.string().uuid();

/**
 * Resolves a raw personal API token (`snt_...`) to its owner.
 * Rejects unknown, revoked, expired, or globally banned tokens and updates `lastUsedAt`.
 */
export async function authenticateApiToken(
  rawTokenInput: string,
): Promise<
  | { user: SessionUser; tokenId: string; errorResponse?: never }
  | { user?: never; tokenId?: never; errorResponse: NextResponse }
> {
  const rawToken = rawTokenInput.trim();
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
  if (match.user.isBanned) {
    return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  await db.update(apiTokens).set({ lastUsedAt: now }).where(eq(apiTokens.id, match.tokenId));

  return { user: match.user, tokenId: match.tokenId };
}

/**
 * Authenticates a request carrying ONLY a personal API token (`Bearer snt_...`).
 * Session cookies are not accepted.
 */
export async function withApiToken(): Promise<
  | { user: SessionUser; tokenId: string; errorResponse?: never }
  | { user?: never; tokenId?: never; errorResponse: NextResponse }
> {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return {
      errorResponse: NextResponse.json(
        { error: "Missing API token. Send Authorization: Bearer snt_..." },
        { status: 401 },
      ),
    };
  }
  return authenticateApiToken(authHeader.slice(7));
}

/**
 * Authenticates a console user or personal API token (`Bearer snt_...`).
 * Rejects unauthenticated or globally banned accounts.
 */
export async function withAuthenticatedUser(): Promise<
  { user: SessionUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    const result = await authenticateApiToken(authHeader.slice(7));
    if (result.errorResponse) return result;
    return { user: result.user };
  }

  const user = await getCurrentSessionUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.isBanned) {
    return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user };
}

/**
 * Authenticates an Admin user (either via `Bearer snt_...` or SSO session cookie).
 */
export async function withAdminAuth(): Promise<
  { admin: SessionUser; errorResponse?: never } | { admin?: never; errorResponse: NextResponse }
> {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth;

  if (!auth.user.isAdmin) {
    return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { admin: auth.user };
}

/**
 * Returns true if the user is an Admin or owns the given Service.
 */
export function canManageService(user: SessionUser, service: { ownerId: string | null }): boolean {
  return user.isAdmin || service.ownerId === user.id;
}

/**
 * Loads a Service by UUID and verifies the caller is either an Admin or its owner.
 */
export async function requireServiceAccess(
  user: SessionUser,
  serviceUuid: string,
): Promise<
  { service: ServiceRecord; errorResponse?: never } | { service?: never; errorResponse: NextResponse }
> {
  if (!uuidSchema.safeParse(serviceUuid).success) {
    return { errorResponse: NextResponse.json({ error: "Service not found" }, { status: 404 }) };
  }

  const rows = await db.select().from(services).where(eq(services.id, serviceUuid)).limit(1);
  const service = rows[0];
  if (!service) {
    return { errorResponse: NextResponse.json({ error: "Service not found" }, { status: 404 }) };
  }

  if (!canManageService(user, service)) {
    return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  return { service };
}
