import { eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { generateAuthId, hashSecret, randomToken, sha256Hex } from "@/lib/crypto";
import { getIssuerUrl } from "@/lib/env";
import { getSmtpStatus, sendVerificationEmail } from "@/lib/mailer";
import { createSsoSession, getSsoCookieOptions } from "@/lib/session";

const signupSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9][a-z0-9._-]{1,31}$/,
      "Username must be 2-32 lowercase letters, numbers, '.', '_' or '-'",
    ),
  name: z.string().trim().min(1, "Display name is required").max(80),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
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
  const parsed = signupSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid signup details" },
      { status: 400 },
    );
  }

  const { username, name, email, password } = parsed.data;
  const existing = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(or(eq(users.username, username), eq(users.email, email)))
    .limit(1);

  if (existing[0]) {
    const field = existing[0].username === username ? "Username" : "Email";
    return NextResponse.json({ error: `${field} is already registered.` }, { status: 409 });
  }

  const smtp = getSmtpStatus();
  const now = new Date();
  const [created] = await db
    .insert(users)
    .values({
      id: generateAuthId(),
      username,
      passwordHash: hashSecret(password),
      email,
      name,
      isAdmin: false,
      isDefaultBootstrap: false,
      isBanned: false,
      emailVerifiedAt: smtp.requireEmailVerification ? null : now,
      lastLoginAt: smtp.requireEmailVerification ? null : now,
    })
    .returning();

  if (smtp.requireEmailVerification) {
    const rawToken = randomToken(32);
    await db.insert(emailVerificationTokens).values({
      userId: created.id,
      tokenHash: sha256Hex(rawToken),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    });

    const issuer = getIssuerUrl(request.nextUrl.origin);
    const verifyUrl = `${issuer}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}`;

    try {
      await sendVerificationEmail({ to: email, name, verifyUrl, issuerUrl: issuer });
    } catch (error) {
      console.error("[signup] Failed to send verification email:", error);
      return NextResponse.json(
        { error: "Account created, but sending verification email failed. Check SMTP settings." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        requiresVerification: true,
        message: "Account created! Check your email to verify your address before signing in.",
      },
      { status: 201 },
    );
  }

  const session = await createSsoSession(created.id);
  const cookieOpts = getSsoCookieOptions(session.expiresAt);
  const redirectTo = sanitizeReturnTo(parsed.data.returnTo);

  const response = NextResponse.json({
    ok: true,
    requiresVerification: false,
    redirectTo,
  });
  response.cookies.set(cookieOpts.name, session.rawToken, cookieOpts);
  return response;
}
