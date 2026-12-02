import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { roles, services, serviceUsers } from "@/db/schema";
import { ServicesManager } from "@/components/services-manager";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const list = await db
    .select({
      id: services.id,
      serviceId: services.serviceId,
      name: services.name,
      description: services.description,
      isConfidential: sql<boolean>`${services.clientSecretHash} IS NOT NULL`,
      redirectUris: services.redirectUris,
      isActive: services.isActive,
      userCount: sql<number>`count(distinct ${serviceUsers.userId})::int`,
      roleCount: sql<number>`count(distinct ${roles.id})::int`,
    })
    .from(services)
    .leftJoin(serviceUsers, eq(services.id, serviceUsers.serviceId))
    .leftJoin(roles, eq(services.id, roles.serviceId))
    .groupBy(services.id)
    .orderBy(desc(services.createdAt));

  return <ServicesManager initialServices={list} />;
}
