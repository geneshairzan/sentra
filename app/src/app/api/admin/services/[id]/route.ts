import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  permissions,
  rolePermissions,
  roles,
  services,
  serviceUsers,
  users,
  userServiceRoles,
} from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";
import { hashSecret, randomToken } from "@/lib/crypto";
import { formatScopedSubject } from "@/lib/rbac";
import { isValidRedirectUriFormat } from "@/lib/redirect-uri";

const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  redirectUris: z.array(z.string().trim()).min(1).optional(),
  isActive: z.boolean().optional(),
  secretAction: z.enum(["rotate", "make_public"]).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const svcRows = await db.select().from(services).where(eq(services.id, id)).limit(1);
  const service = svcRows[0];
  if (!service) {
    return NextResponse.json({ error: "Service not found" }, { status: 404 });
  }

  const [svcRoles, svcPerms, memberRows, userRoleRows] = await Promise.all([
    db.select().from(roles).where(eq(roles.serviceId, id)).orderBy(asc(roles.name)),
    db.select().from(permissions).where(eq(permissions.serviceId, id)).orderBy(asc(permissions.name)),
    db
      .select({
        membershipId: serviceUsers.id,
        userId: users.id,
        email: users.email,
        name: users.name,
        avatarUrl: users.avatarUrl,
        isUserBanned: users.isBanned,
        isServiceBanned: serviceUsers.isBanned,
        lastLoginAt: serviceUsers.lastLoginAt,
      })
      .from(serviceUsers)
      .innerJoin(users, eq(serviceUsers.userId, users.id))
      .where(eq(serviceUsers.serviceId, id)),
    db
      .select()
      .from(userServiceRoles)
      .where(eq(userServiceRoles.serviceId, id)),
  ]);

  const rolePermRows =
    svcRoles.length > 0
      ? await db
          .select()
          .from(rolePermissions)
          .innerJoin(roles, eq(rolePermissions.roleId, roles.id))
          .where(eq(roles.serviceId, id))
      : [];

  const permMap = new Map<string, string[]>();
  for (const row of rolePermRows) {
    const list = permMap.get(row.role_permissions.roleId) ?? [];
    list.push(row.role_permissions.permissionId);
    permMap.set(row.role_permissions.roleId, list);
  }

  const userRolesMap = new Map<string, string[]>();
  for (const row of userRoleRows) {
    const list = userRolesMap.get(row.userId) ?? [];
    list.push(row.roleId);
    userRolesMap.set(row.userId, list);
  }

  return NextResponse.json({
    service: {
      id: service.id,
      serviceId: service.serviceId,
      name: service.name,
      description: service.description,
      redirectUris: service.redirectUris,
      isActive: service.isActive,
      isConfidential: Boolean(service.clientSecretHash),
      createdAt: service.createdAt,
      updatedAt: service.updatedAt,
    },
    roles: svcRoles.map((r) => ({
      ...r,
      permissionIds: permMap.get(r.id) ?? [],
    })),
    permissions: svcPerms,
    members: memberRows.map((m) => ({
      ...m,
      scopedSub: formatScopedSubject(m.userId, service.serviceId),
      roleIds: userRolesMap.get(m.userId) ?? [],
    })),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const json = await request.json().catch(() => null);
  const parsed = updateServiceSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  if (parsed.data.redirectUris) {
    const bad = parsed.data.redirectUris.find((u) => !isValidRedirectUriFormat(u));
    if (bad) {
      return NextResponse.json({ error: `Invalid redirect URI: ${bad}` }, { status: 400 });
    }
  }

  let rotatedSecret: string | null = null;
  const updates: Partial<typeof services.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.redirectUris !== undefined) {
    updates.redirectUris = Array.from(new Set(parsed.data.redirectUris));
  }
  if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
  if (parsed.data.secretAction === "rotate") {
    rotatedSecret = `cga_sec_${randomToken(24)}`;
    updates.clientSecretHash = hashSecret(rotatedSecret);
  } else if (parsed.data.secretAction === "make_public") {
    updates.clientSecretHash = null;
  }

  const [updated] = await db
    .update(services)
    .set(updates)
    .where(eq(services.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Service not found" }, { status: 404 });
  }

  return NextResponse.json({
    service: {
      id: updated.id,
      serviceId: updated.serviceId,
      name: updated.name,
      description: updated.description,
      redirectUris: updated.redirectUris,
      isActive: updated.isActive,
      isConfidential: Boolean(updated.clientSecretHash),
    },
    clientSecret: rotatedSecret,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const deleted = await db.delete(services).where(eq(services.id, id)).returning({ id: services.id });
  if (!deleted[0]) {
    return NextResponse.json({ error: "Service not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
