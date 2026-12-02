import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { rolePermissions, roles } from "@/db/schema";
import { requireServiceAccess, withAuthenticatedUser } from "@/lib/admin-api";

const updateRoleSchema = z.object({
  description: z.string().trim().max(200).optional(),
  isDefault: z.boolean().optional(),
  permissionIds: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; roleId: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: serviceUuid, roleId } = await context.params;
  const access = await requireServiceAccess(auth.user, serviceUuid);
  if (access.errorResponse) return access.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = updateRoleSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const roleRows = await db
    .select()
    .from(roles)
    .where(and(eq(roles.id, roleId), eq(roles.serviceId, serviceUuid)))
    .limit(1);

  if (!roleRows[0]) {
    return NextResponse.json({ error: "Role not found" }, { status: 404 });
  }

  await db.transaction(async (tx) => {
    if (parsed.data.description !== undefined || parsed.data.isDefault !== undefined) {
      await tx
        .update(roles)
        .set({
          ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
          ...(parsed.data.isDefault !== undefined ? { isDefault: parsed.data.isDefault } : {}),
        })
        .where(eq(roles.id, roleId));
    }

    if (parsed.data.permissionIds !== undefined) {
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
      if (parsed.data.permissionIds.length > 0) {
        await tx.insert(rolePermissions).values(
          parsed.data.permissionIds.map((permissionId) => ({
            roleId,
            permissionId,
          })),
        );
      }
    }
  });

  return NextResponse.json({ updated: true });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; roleId: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: serviceUuid, roleId } = await context.params;
  const access = await requireServiceAccess(auth.user, serviceUuid);
  if (access.errorResponse) return access.errorResponse;

  const deleted = await db
    .delete(roles)
    .where(and(eq(roles.id, roleId), eq(roles.serviceId, serviceUuid)))
    .returning({ id: roles.id });

  if (!deleted[0]) {
    return NextResponse.json({ error: "Role not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
