import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { roles, serviceUsers, users, userServiceRoles } from "@/db/schema";
import { requireServiceAccess, withAuthenticatedUser } from "@/lib/admin-api";

const updateAccessSchema = z.object({
  isBanned: z.boolean().optional(),
  roleIds: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; serviceId: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: userId, serviceId: serviceUuid } = await context.params;
  const access = await requireServiceAccess(auth.user, serviceUuid);
  if (access.errorResponse) return access.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = updateAccessSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const [userRows, membershipRows] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1),
    db
      .select()
      .from(serviceUsers)
      .where(and(eq(serviceUsers.userId, userId), eq(serviceUsers.serviceId, serviceUuid)))
      .limit(1),
  ]);

  if (!userRows[0]) {
    return NextResponse.json({ error: "User or Service not found" }, { status: 404 });
  }

  // Non-admin service owners can only manage users already enrolled in their Service.
  if (!auth.user.isAdmin && !membershipRows[0]) {
    return NextResponse.json({ error: "User is not enrolled in this Service" }, { status: 404 });
  }

  if (parsed.data.roleIds && parsed.data.roleIds.length > 0) {
    const validRoles = await db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.serviceId, serviceUuid), inArray(roles.id, parsed.data.roleIds)));
    if (validRoles.length !== new Set(parsed.data.roleIds).size) {
      return NextResponse.json(
        { error: "One or more roleIds do not belong to this Service" },
        { status: 400 },
      );
    }
  }

  await db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(serviceUsers)
      .where(and(eq(serviceUsers.userId, userId), eq(serviceUsers.serviceId, serviceUuid)))
      .limit(1);

    if (!existing[0]) {
      await tx.insert(serviceUsers).values({
        userId,
        serviceId: serviceUuid,
        isBanned: parsed.data.isBanned ?? false,
      });
    } else if (parsed.data.isBanned !== undefined) {
      await tx
        .update(serviceUsers)
        .set({ isBanned: parsed.data.isBanned })
        .where(eq(serviceUsers.id, existing[0].id));
    }

    if (parsed.data.roleIds !== undefined) {
      await tx
        .delete(userServiceRoles)
        .where(
          and(eq(userServiceRoles.userId, userId), eq(userServiceRoles.serviceId, serviceUuid)),
        );

      const uniqueRoleIds = Array.from(new Set(parsed.data.roleIds));
      if (uniqueRoleIds.length > 0) {
        await tx.insert(userServiceRoles).values(
          uniqueRoleIds.map((roleId) => ({
            userId,
            serviceId: serviceUuid,
            roleId,
          })),
        );
      }
    }
  });

  return NextResponse.json({ updated: true });
}
