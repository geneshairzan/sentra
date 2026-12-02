import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  roles,
  services,
  serviceUsers,
  ssoSessions,
  users,
  userServiceRoles,
} from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";
import { hashSecret } from "@/lib/crypto";
import { formatScopedSubject } from "@/lib/rbac";

const patchUserSchema = z.object({
  isAdmin: z.boolean().optional(),
  isBanned: z.boolean().optional(),
  password: z.string().min(6, "Password must be at least 6 characters").max(128).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: userId } = await context.params;
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const [allServices, allRoles, memberships, assignedRoles] = await Promise.all([
    db.select().from(services).orderBy(asc(services.name)),
    db.select().from(roles).orderBy(asc(roles.name)),
    db.select().from(serviceUsers).where(eq(serviceUsers.userId, userId)),
    db.select().from(userServiceRoles).where(eq(userServiceRoles.userId, userId)),
  ]);

  const membershipMap = new Map(memberships.map((m) => [m.serviceId, m]));
  const rolesByService = new Map<string, typeof allRoles>();
  for (const r of allRoles) {
    const list = rolesByService.get(r.serviceId) ?? [];
    list.push(r);
    rolesByService.set(r.serviceId, list);
  }

  const assignedByService = new Map<string, string[]>();
  for (const ur of assignedRoles) {
    const list = assignedByService.get(ur.serviceId) ?? [];
    list.push(ur.roleId);
    assignedByService.set(ur.serviceId, list);
  }

  const { passwordHash: _passwordHash, ...safeUser } = user;
  return NextResponse.json({
    user: safeUser,
    services: allServices.map((svc) => {
      const membership = membershipMap.get(svc.id);
      return {
        serviceUuid: svc.id,
        serviceId: svc.serviceId,
        name: svc.name,
        isActive: svc.isActive,
        enrolled: Boolean(membership),
        isBanned: membership?.isBanned ?? false,
        lastLoginAt: membership?.lastLoginAt ?? null,
        scopedSub: formatScopedSubject(user.id, svc.serviceId),
        availableRoles: rolesByService.get(svc.id) ?? [],
        assignedRoleIds: assignedByService.get(svc.id) ?? [],
      };
    }),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: userId } = await context.params;
  const json = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  if (userId === auth.admin.id) {
    if (parsed.data.isAdmin === false || parsed.data.isBanned === true) {
      return NextResponse.json(
        { error: "You cannot demote or ban your own active admin account." },
        { status: 400 },
      );
    }
  }

  const [updated] = await db
    .update(users)
    .set({
      ...(parsed.data.isAdmin !== undefined ? { isAdmin: parsed.data.isAdmin } : {}),
      ...(parsed.data.isBanned !== undefined ? { isBanned: parsed.data.isBanned } : {}),
      ...(parsed.data.password !== undefined
        ? { passwordHash: hashSecret(parsed.data.password) }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (parsed.data.isBanned === true) {
    await db.delete(ssoSessions).where(eq(ssoSessions.userId, userId));
  }

  return NextResponse.json({ user: updated });
}
