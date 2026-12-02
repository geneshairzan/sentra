import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  permissions,
  rolePermissions,
  roles,
  serviceUsers,
  userServiceRoles,
} from "@/db/schema";

export function formatScopedSubject(authId: string, serviceId: string): string {
  return `${authId}.${serviceId}`;
}

export async function ensureServiceEnrollment(
  userId: string,
  serviceUuid: string,
): Promise<{ isBanned: boolean }> {
  const existing = await db
    .select()
    .from(serviceUsers)
    .where(and(eq(serviceUsers.userId, userId), eq(serviceUsers.serviceId, serviceUuid)))
    .limit(1);

  if (existing[0]) {
    await db
      .update(serviceUsers)
      .set({ lastLoginAt: new Date() })
      .where(eq(serviceUsers.id, existing[0].id));
    return { isBanned: existing[0].isBanned };
  }

  await db
    .insert(serviceUsers)
    .values({
      userId,
      serviceId: serviceUuid,
      isBanned: false,
      lastLoginAt: new Date(),
    })
    .onConflictDoNothing();

  // Auto-assign default role(s) for this Service on first enrollment
  const defaultRoles = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.serviceId, serviceUuid), eq(roles.isDefault, true)));

  if (defaultRoles.length > 0) {
    await db
      .insert(userServiceRoles)
      .values(
        defaultRoles.map((role) => ({
          userId,
          serviceId: serviceUuid,
          roleId: role.id,
        })),
      )
      .onConflictDoNothing();
  }

  return { isBanned: false };
}

export async function getUserServiceClaims(
  userId: string,
  serviceUuid: string,
): Promise<{
  isServiceBanned: boolean;
  roles: string[];
  permissions: string[];
}> {
  const membership = await db
    .select({ isBanned: serviceUsers.isBanned })
    .from(serviceUsers)
    .where(and(eq(serviceUsers.userId, userId), eq(serviceUsers.serviceId, serviceUuid)))
    .limit(1);

  const isServiceBanned = membership[0]?.isBanned ?? false;

  const assignedRoles = await db
    .select({
      roleId: roles.id,
      roleName: roles.name,
    })
    .from(userServiceRoles)
    .innerJoin(roles, eq(userServiceRoles.roleId, roles.id))
    .where(
      and(eq(userServiceRoles.userId, userId), eq(userServiceRoles.serviceId, serviceUuid)),
    );

  const roleIds = assignedRoles.map((r) => r.roleId);
  const roleNames = Array.from(new Set(assignedRoles.map((r) => r.roleName))).sort();

  let permissionNames: string[] = [];
  if (roleIds.length > 0) {
    const permRows = await db
      .select({ permName: permissions.name })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds));

    permissionNames = Array.from(new Set(permRows.map((p) => p.permName))).sort();
  }

  return {
    isServiceBanned,
    roles: roleNames,
    permissions: permissionNames,
  };
}
