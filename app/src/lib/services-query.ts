import { asc, desc, eq, sql } from "drizzle-orm";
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
import type { ServiceRecord } from "./admin-api";
import { formatScopedSubject } from "./rbac";
import type { SessionUser } from "./session";

/**
 * Lists Services visible to the caller: all Services for Admins, or only owned Services for regular Users.
 */
export async function listServicesForUser(user: SessionUser) {
  const baseQuery = db
    .select({
      id: services.id,
      serviceId: services.serviceId,
      ownerId: services.ownerId,
      ownerName: users.name,
      ownerEmail: users.email,
      name: services.name,
      description: services.description,
      isConfidential: sql<boolean>`${services.clientSecretHash} IS NOT NULL`,
      redirectUris: services.redirectUris,
      isActive: services.isActive,
      createdAt: services.createdAt,
      userCount: sql<number>`count(distinct ${serviceUsers.userId})::int`,
      roleCount: sql<number>`count(distinct ${roles.id})::int`,
    })
    .from(services)
    .leftJoin(users, eq(services.ownerId, users.id))
    .leftJoin(serviceUsers, eq(services.id, serviceUsers.serviceId))
    .leftJoin(roles, eq(services.id, roles.serviceId));

  const filteredQuery = user.isAdmin
    ? baseQuery
    : baseQuery.where(eq(services.ownerId, user.id));

  return filteredQuery.groupBy(services.id, users.id).orderBy(desc(services.createdAt));
}

/**
 * Loads full configuration, RBAC roles/permissions, owner metadata, and enrolled members for a Service.
 */
export async function loadServiceDetail(service: ServiceRecord) {
  const [svcRoles, svcPerms, memberRows, userRoleRows, ownerRows] = await Promise.all([
    db.select().from(roles).where(eq(roles.serviceId, service.id)).orderBy(asc(roles.name)),
    db
      .select()
      .from(permissions)
      .where(eq(permissions.serviceId, service.id))
      .orderBy(asc(permissions.name)),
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
      .where(eq(serviceUsers.serviceId, service.id)),
    db.select().from(userServiceRoles).where(eq(userServiceRoles.serviceId, service.id)),
    service.ownerId
      ? db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, service.ownerId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const rolePermRows =
    svcRoles.length > 0
      ? await db
          .select()
          .from(rolePermissions)
          .innerJoin(roles, eq(rolePermissions.roleId, roles.id))
          .where(eq(roles.serviceId, service.id))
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

  const owner = ownerRows[0] ?? null;

  return {
    service: {
      id: service.id,
      serviceId: service.serviceId,
      ownerId: service.ownerId,
      ownerName: owner?.name ?? null,
      ownerEmail: owner?.email ?? null,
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
  };
}
