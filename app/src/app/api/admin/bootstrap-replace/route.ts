import { eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ssoSessions, users } from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";
import { generateAuthId, hashSecret } from "@/lib/crypto";
import { createSsoSession, getSsoCookieOptions } from "@/lib/session";

const replaceSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9][a-z0-9._-]{1,31}$/,
      "Username must be 2-32 lowercase letters, numbers, '.', '_' or '-'",
    ),
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export async function POST(request: NextRequest) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const currentAdmin = auth.admin;
  if (!currentAdmin.isDefaultBootstrap) {
    return NextResponse.json(
      { error: "Default bootstrap admin has already been replaced." },
      { status: 400 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = replaceSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const username = parsed.data.username;
  if (username === currentAdmin.username) {
    return NextResponse.json(
      { error: `Choose a new username other than "${currentAdmin.username}".` },
      { status: 400 },
    );
  }

  const email = (parsed.data.email || `${username}@sentra.local`).toLowerCase();

  const existing = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(or(eq(users.username, username), eq(users.email, email)))
    .limit(1);

  if (existing[0]) {
    const field = existing[0].username === username ? "Username" : "Email";
    return NextResponse.json({ error: `${field} is already in use.` }, { status: 409 });
  }

  const now = new Date();
  const createdAdmin = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(users)
      .values({
        id: generateAuthId(),
        username,
        passwordHash: hashSecret(parsed.data.password),
        email,
        name: parsed.data.name,
        isAdmin: true,
        isDefaultBootstrap: false,
        isBanned: false,
        lastLoginAt: now,
        updatedAt: now,
      })
      .returning();

    await tx
      .update(users)
      .set({
        isBanned: true,
        isDefaultBootstrap: false,
        updatedAt: now,
      })
      .where(eq(users.id, currentAdmin.id));

    await tx.delete(ssoSessions).where(eq(ssoSessions.userId, currentAdmin.id));
    return inserted;
  });

  const session = await createSsoSession(createdAdmin.id);
  const cookieOpts = getSsoCookieOptions(session.expiresAt);
  const { passwordHash: _pw, ...safeUser } = createdAdmin;

  const response = NextResponse.json({
    ok: true,
    user: safeUser,
    redirectTo: "/admin",
  });
  response.cookies.set(cookieOpts.name, session.rawToken, cookieOpts);
  return response;
}
