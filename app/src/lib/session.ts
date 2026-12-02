import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { ssoSessions, users } from "@/db/schema";
import { randomToken, sha256Hex } from "./crypto";

export const SSO_COOKIE_NAME = "cga_sso";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export type SessionUser = typeof users.$inferSelect;

export async function createSsoSession(userId: string): Promise<{
  rawToken: string;
  expiresAt: Date;
}> {
  const rawToken = randomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(ssoSessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export function getSsoCookieOptions(expiresAt: Date) {
  return {
    name: SSO_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export async function getCurrentSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SSO_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const now = new Date();

  const rows = await db
    .select({ user: users })
    .from(ssoSessions)
    .innerJoin(users, eq(ssoSessions.userId, users.id))
    .where(and(eq(ssoSessions.tokenHash, tokenHash), gt(ssoSessions.expiresAt, now)))
    .limit(1);

  return rows[0]?.user ?? null;
}

export async function revokeCurrentSsoSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SSO_COOKIE_NAME)?.value;
  if (!rawToken) return;

  await db.delete(ssoSessions).where(eq(ssoSessions.tokenHash, sha256Hex(rawToken)));
}

export async function requireAdminUser(): Promise<SessionUser | null> {
  const user = await getCurrentSessionUser();
  if (!user || user.isBanned || !user.isAdmin) {
    return null;
  }
  return user;
}
