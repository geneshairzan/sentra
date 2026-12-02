import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { rolePermissions, roles } from "@/db/schema";
import { requireServiceAccess, withAuthenticatedUser } from "@/lib/admin-api";

const roleSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9:_-]{0,48}$/, "Role name must be lowercase alphanumeric/:/_/-"),
  description: z.string().trim().max(200).optional().default(""),
  isDefault: z.boolean().optional().default(false),
  permissionIds: z.array(z.string().uuid()).optional().default([]),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: serviceUuid } = await context.params;
  const access = await requireServiceAccess(auth.user, serviceUuid);
  if (access.errorResponse) return access.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = roleSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const existing = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.serviceId, serviceUuid), eq(roles.name, parsed.data.name)))
    .limit(1);

  if (existing[0]) {
    return NextResponse.json({ error: `Role "${parsed.data.name}" already exists` }, { status: 409 });
  }

  const created = await db.transaction(async (tx) => {
    const [role] = await tx
      .insert(roles)
      .values({
        serviceId: serviceUuid,
        name: parsed.data.name,
        description: parsed.data.description,
        isDefault: parsed.data.isDefault,
      })
      .returning();

    if (parsed.data.permissionIds.length > 0) {
      await tx.insert(rolePermissions).values(
        parsed.data.permissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      );
    }

    return role;
  });

  return NextResponse.json(
    { role: { ...created, permissionIds: parsed.data.permissionIds } },
    { status: 201 },
  );
}
