import { desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { serviceUsers, users } from "@/db/schema";
import { UsersManager } from "@/components/users-manager";
import { requireAdminUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const admin = await requireAdminUser();
  if (!admin) {
    redirect("/admin");
  }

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
      serviceCount: sql<number>`count(distinct ${serviceUsers.serviceId})::int`,
    })
    .from(users)
    .leftJoin(serviceUsers, eq(users.id, serviceUsers.userId))
    .groupBy(users.id)
    .orderBy(desc(users.createdAt));

  return <UsersManager initialUsers={list} />;
}
