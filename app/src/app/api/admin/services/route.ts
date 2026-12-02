import { desc, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { roles, services, serviceUsers } from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";
import { hashSecret, randomToken } from "@/lib/crypto";
import { isValidRedirectUriFormat } from "@/lib/redirect-uri";

const createServiceSchema = z.object({
  serviceId: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/,
      "service_id must be 3-50 lowercase letters, numbers, or hyphens",
    ),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(""),
  redirectUris: z.array(z.string().trim()).min(1, "At least one redirect URI is required"),
  isConfidential: z.boolean().optional().default(false),
});

export async function GET() {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const list = await db
    .select({
      id: services.id,
      serviceId: services.serviceId,
      name: services.name,
      description: services.description,
      isConfidential: sql<boolean>`${services.clientSecretHash} IS NOT NULL`,
      redirectUris: services.redirectUris,
      isActive: services.isActive,
      createdAt: services.createdAt,
      userCount: sql<number>`count(distinct ${serviceUsers.userId})::int`,
      roleCount: sql<number>`count(distinct ${roles.id})::int`,
    })
    .from(services)
    .leftJoin(serviceUsers, eq(services.id, serviceUsers.serviceId))
    .leftJoin(roles, eq(services.id, roles.serviceId))
    .groupBy(services.id)
    .orderBy(desc(services.createdAt));

  return NextResponse.json({ services: list });
}

export async function POST(request: NextRequest) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = createServiceSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const invalidUri = parsed.data.redirectUris.find((u) => !isValidRedirectUriFormat(u));
  if (invalidUri) {
    return NextResponse.json(
      { error: `Invalid redirect URI: ${invalidUri}` },
      { status: 400 },
    );
  }

  const existing = await db
    .select({ id: services.id })
    .from(services)
    .where(eq(services.serviceId, parsed.data.serviceId))
    .limit(1);

  if (existing[0]) {
    return NextResponse.json(
      { error: `Service ID "${parsed.data.serviceId}" already exists` },
      { status: 409 },
    );
  }

  const plainSecret = parsed.data.isConfidential ? `cga_sec_${randomToken(24)}` : null;

  const created = await db.transaction(async (tx) => {
    const [svc] = await tx
      .insert(services)
      .values({
        serviceId: parsed.data.serviceId,
        name: parsed.data.name,
        description: parsed.data.description,
        redirectUris: Array.from(new Set(parsed.data.redirectUris)),
        clientSecretHash: plainSecret ? hashSecret(plainSecret) : null,
      })
      .returning();

    await tx.insert(roles).values({
      serviceId: svc.id,
      name: "player",
      description: "Default role auto-assigned on first login",
      isDefault: true,
    });

    return svc;
  });

  return NextResponse.json(
    {
      service: {
        ...created,
        clientSecretHash: undefined,
        isConfidential: Boolean(plainSecret),
      },
      clientSecret: plainSecret,
    },
    { status: 201 },
  );
}
