import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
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
import { ServiceDetail } from "@/components/service-detail";
import { getIssuerUrl } from "@/lib/env";
import { formatScopedSubject } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const svcRows = await db.select().from(services).where(eq(services.id, id)).limit(1);
  const service = svcRows[0];
  if (!service) {
    notFound();
  }

  const [svcRoles, svcPerms, memberRows, userRoleRows] = await Promise.all([
    db.select().from(roles).where(eq(roles.serviceId, id)).orderBy(asc(roles.name)),
    db.select().from(permissions).where(eq(permissions.serviceId, id)).orderBy(asc(permissions.name)),
    db
      .select({
        userId: users.id,
        email: users.email,
        name: users.name,
        isUserBanned: users.isBanned,
        isServiceBanned: serviceUsers.isBanned,
      })
      .from(serviceUsers)
      .innerJoin(users, eq(serviceUsers.userId, users.id))
      .where(eq(serviceUsers.serviceId, id)),
    db.select().from(userServiceRoles).where(eq(userServiceRoles.serviceId, id)),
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

  return (
    <ServiceDetail
      initial={{
        issuer: getIssuerUrl(),
        service: {
          id: service.id,
          serviceId: service.serviceId,
          name: service.name,
          description: service.description,
          redirectUris: service.redirectUris,
          isActive: service.isActive,
          isConfidential: Boolean(service.clientSecretHash),
        },
        roles: svcRoles.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          isDefault: r.isDefault,
          permissionIds: permMap.get(r.id) ?? [],
        })),
        permissions: svcPerms.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
        })),
        members: memberRows.map((m) => ({
          ...m,
          scopedSub: formatScopedSubject(m.userId, service.serviceId),
          roleIds: userRolesMap.get(m.userId) ?? [],
        })),
      }}
    />
  );
}
