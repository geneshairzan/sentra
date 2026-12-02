import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { services, users } from "@/db/schema";
import { requireServiceAccess, withAuthenticatedUser } from "@/lib/admin-api";
import { hashSecret, randomToken } from "@/lib/crypto";
import { isValidRedirectUriFormat } from "@/lib/redirect-uri";
import { loadServiceDetail } from "@/lib/services-query";

const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  redirectUris: z.array(z.string().trim()).min(1).optional(),
  isActive: z.boolean().optional(),
  secretAction: z.enum(["rotate", "make_public"]).optional(),
  ownerId: z.string().trim().min(1).nullable().optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const access = await requireServiceAccess(auth.user, id);
  if (access.errorResponse) return access.errorResponse;

  const detail = await loadServiceDetail(access.service);
  return NextResponse.json(detail);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const access = await requireServiceAccess(auth.user, id);
  if (access.errorResponse) return access.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = updateServiceSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  if (parsed.data.redirectUris) {
    const bad = parsed.data.redirectUris.find((u) => !isValidRedirectUriFormat(u));
    if (bad) {
      return NextResponse.json({ error: `Invalid redirect URI: ${bad}` }, { status: 400 });
    }
  }

  if (parsed.data.ownerId !== undefined) {
    if (!auth.user.isAdmin) {
      return NextResponse.json(
        { error: "Only Admins can reassign Service ownership" },
        { status: 403 },
      );
    }
    if (parsed.data.ownerId !== null) {
      const ownerRow = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, parsed.data.ownerId))
        .limit(1);
      if (!ownerRow[0]) {
        return NextResponse.json({ error: "Owner user not found" }, { status: 400 });
      }
    }
  }

  let rotatedSecret: string | null = null;
  const updates: Partial<typeof services.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.redirectUris !== undefined) {
    updates.redirectUris = Array.from(new Set(parsed.data.redirectUris));
  }
  if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
  if (parsed.data.ownerId !== undefined) updates.ownerId = parsed.data.ownerId;
  if (parsed.data.secretAction === "rotate") {
    rotatedSecret = `cga_sec_${randomToken(24)}`;
    updates.clientSecretHash = hashSecret(rotatedSecret);
  } else if (parsed.data.secretAction === "make_public") {
    updates.clientSecretHash = null;
  }

  const [updated] = await db
    .update(services)
    .set(updates)
    .where(eq(services.id, access.service.id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Service not found" }, { status: 404 });
  }

  return NextResponse.json({
    service: {
      id: updated.id,
      serviceId: updated.serviceId,
      ownerId: updated.ownerId,
      name: updated.name,
      description: updated.description,
      redirectUris: updated.redirectUris,
      isActive: updated.isActive,
      isConfidential: Boolean(updated.clientSecretHash),
    },
    clientSecret: rotatedSecret,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const access = await requireServiceAccess(auth.user, id);
  if (access.errorResponse) return access.errorResponse;

  const deleted = await db
    .delete(services)
    .where(eq(services.id, access.service.id))
    .returning({ id: services.id });
  if (!deleted[0]) {
    return NextResponse.json({ error: "Service not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
