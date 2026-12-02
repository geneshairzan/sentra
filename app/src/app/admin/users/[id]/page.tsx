import { asc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { roles, services, serviceUsers, users, userServiceRoles } from "@/db/schema";
import { UserDetail } from "@/components/user-detail";
import { formatScopedSubject } from "@/lib/rbac";
import { requireAdminUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminUser();
  if (!admin) {
    redirect("/admin");
  }

  const { id: userId } = await params;
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) {
    notFound();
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

  return (
    <UserDetail
      initial={{
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
          isAdmin: user.isAdmin,
          isBanned: user.isBanned,
        },
        services: allServices.map((svc) => {
          const membership = membershipMap.get(svc.id);
          return {
            serviceUuid: svc.id,
            serviceId: svc.serviceId,
            name: svc.name,
            isActive: svc.isActive,
            enrolled: Boolean(membership),
            isBanned: membership?.isBanned ?? false,
            scopedSub: formatScopedSubject(user.id, svc.serviceId),
            availableRoles: (rolesByService.get(svc.id) ?? []).map((r) => ({
              id: r.id,
              name: r.name,
            })),
            assignedRoleIds: assignedByService.get(svc.id) ?? [],
          };
        }),
      }}
    />
  );
}
