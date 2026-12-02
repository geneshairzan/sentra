import { eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifySecret } from "@/lib/crypto";
import { getSmtpStatus } from "@/lib/mailer";
import { createSsoSession, getSsoCookieOptions } from "@/lib/session";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Username or email is required"),
  password: z.string().min(1, "Password is required"),
  returnTo: z.string().optional(),
});

function sanitizeReturnTo(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/admin";
  }
  return raw;
}

export async function POST(request: NextRequest) {
  const json = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
      { status: 400 },
    );
  }

  const identifier = parsed.data.identifier.toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(or(eq(users.username, identifier), eq(users.email, identifier)))
    .limit(1);

  const user = rows[0];
  if (!user || !user.passwordHash || !verifySecret(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  if (user.isBanned) {
    return NextResponse.json(
      { error: "Your account has been disabled by an administrator." },
      { status: 403 },
    );
  }

  if (getSmtpStatus().requireEmailVerification && !user.emailVerifiedAt && !user.isAdmin) {
    return NextResponse.json(
      { error: "Please verify your email address before signing in." },
      { status: 403 },
    );
  }

  const now = new Date();
  await db
    .update(users)
    .set({ lastLoginAt: now, updatedAt: now })
    .where(eq(users.id, user.id));

  const session = await createSsoSession(user.id);
  const redirectTo = sanitizeReturnTo(parsed.data.returnTo);
  const cookieOpts = getSsoCookieOptions(session.expiresAt);

  const response = NextResponse.json({ ok: true, redirectTo });
  response.cookies.set(cookieOpts.name, session.rawToken, cookieOpts);
  return response;
}
