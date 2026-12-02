import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { permissions } from "@/db/schema";
import { requireServiceAccess, withAuthenticatedUser } from "@/lib/admin-api";

const permSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9:._-]{0,60}$/, "Permission must be lowercase alphanumeric/:/./_/-"),
  description: z.string().trim().max(200).optional().default(""),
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
  const parsed = permSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const existing = await db
    .select({ id: permissions.id })
    .from(permissions)
    .where(and(eq(permissions.serviceId, serviceUuid), eq(permissions.name, parsed.data.name)))
    .limit(1);

  if (existing[0]) {
    return NextResponse.json(
      { error: `Permission "${parsed.data.name}" already exists` },
      { status: 409 },
    );
  }

  const [created] = await db
    .insert(permissions)
    .values({
      serviceId: serviceUuid,
      name: parsed.data.name,
      description: parsed.data.description,
    })
    .returning();

  return NextResponse.json({ permission: created }, { status: 201 });
}
