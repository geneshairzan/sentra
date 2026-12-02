import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { permissions } from "@/db/schema";
import { requireServiceAccess, withAuthenticatedUser } from "@/lib/admin-api";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; permId: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: serviceUuid, permId } = await context.params;
  const access = await requireServiceAccess(auth.user, serviceUuid);
  if (access.errorResponse) return access.errorResponse;

  const deleted = await db
    .delete(permissions)
    .where(and(eq(permissions.id, permId), eq(permissions.serviceId, serviceUuid)))
    .returning({ id: permissions.id });

  if (!deleted[0]) {
    return NextResponse.json({ error: "Permission not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
