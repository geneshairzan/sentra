import { asc } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { ServiceDetail } from "@/components/service-detail";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireServiceAccess } from "@/lib/admin-api";
import { getIssuerUrl } from "@/lib/env";
import { loadServiceDetail } from "@/lib/services-query";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const currentUser = await getCurrentSessionUser();
  if (!currentUser || currentUser.isBanned) {
    redirect(`/login?return_to=${encodeURIComponent(`/admin/services/${id}`)}`);
  }

  const access = await requireServiceAccess(currentUser, id);
  if (access.errorResponse) {
    notFound();
  }

  const [detail, availableOwners] = await Promise.all([
    loadServiceDetail(access.service),
    currentUser.isAdmin
      ? db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .orderBy(asc(users.name))
      : Promise.resolve([]),
  ]);

  return (
    <ServiceDetail
      isAdmin={currentUser.isAdmin}
      availableOwners={availableOwners}
      initial={{
        issuer: getIssuerUrl(),
        service: detail.service,
        roles: detail.roles,
        permissions: detail.permissions,
        members: detail.members,
      }}
    />
  );
}
