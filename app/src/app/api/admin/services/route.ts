import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { roles, services, users } from "@/db/schema";
import { withAuthenticatedUser } from "@/lib/admin-api";
import { hashSecret, randomToken } from "@/lib/crypto";
import { isValidRedirectUriFormat } from "@/lib/redirect-uri";
import { listServicesForUser } from "@/lib/services-query";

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
  ownerId: z.string().trim().min(1).nullable().optional(),
});

export async function GET() {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const list = await listServicesForUser(auth.user);
  return NextResponse.json({ services: list });
}

export async function POST(request: NextRequest) {
  const auth = await withAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = createServiceSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  let resolvedOwnerId: string | null = auth.user.id;
  if (parsed.data.ownerId !== undefined) {
    if (!auth.user.isAdmin && parsed.data.ownerId !== auth.user.id) {
      return NextResponse.json(
        { error: "Only Admins can assign a Service to another user" },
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
    resolvedOwnerId = parsed.data.ownerId;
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
        ownerId: resolvedOwnerId,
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
