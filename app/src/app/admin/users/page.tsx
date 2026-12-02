import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { serviceUsers, users } from "@/db/schema";
import { UsersManager } from "@/components/users-manager";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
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
