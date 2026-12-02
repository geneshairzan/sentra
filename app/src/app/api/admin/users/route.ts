import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { serviceUsers, users } from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";
import { generateAuthId, hashSecret } from "@/lib/crypto";

const createUserSchema = z.object({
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
  isAdmin: z.boolean().optional().default(false),
});

export async function GET(request: NextRequest) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const q = request.nextUrl.searchParams.get("q")?.trim();
  const whereClause = q
    ? or(
        ilike(users.email, `%${q}%`),
        ilike(users.name, `%${q}%`),
        ilike(users.username, `%${q}%`),
        ilike(users.id, `%${q}%`),
      )
    : undefined;

  const list = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      name: users.name,
      avatarUrl: users.avatarUrl,
      isAdmin: users.isAdmin,
      isDefaultBootstrap: users.isDefaultBootstrap,
      isBanned: users.isBanned,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
      serviceCount: sql<number>`count(distinct ${serviceUsers.serviceId})::int`,
    })
    .from(users)
    .leftJoin(serviceUsers, eq(users.id, serviceUsers.userId))
    .where(whereClause)
    .groupBy(users.id)
    .orderBy(desc(users.createdAt));

  return NextResponse.json({ users: list });
}

export async function POST(request: NextRequest) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const username = parsed.data.username;
  const email = (parsed.data.email || `${username}@sentra.local`).toLowerCase();

  const existing = await db
    .select({ id: users.id, username: users.username, email: users.email })
    .from(users)
    .where(or(eq(users.username, username), eq(users.email, email)))
    .limit(1);

  if (existing[0]) {
    const field = existing[0].username === username ? "Username" : "Email";
    return NextResponse.json({ error: `${field} is already in use.` }, { status: 409 });
  }

  const [created] = await db
    .insert(users)
    .values({
      id: generateAuthId(),
      username,
      passwordHash: hashSecret(parsed.data.password),
      email,
      name: parsed.data.name,
      isAdmin: parsed.data.isAdmin,
      isDefaultBootstrap: false,
      isBanned: false,
    })
    .returning();

  const { passwordHash: _pw, ...safeUser } = created;
  return NextResponse.json({ user: safeUser }, { status: 201 });
}
