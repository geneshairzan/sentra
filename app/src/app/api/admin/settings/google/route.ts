import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { authSettings } from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";
import { encryptValue } from "@/lib/crypto";
import { getIssuerUrl } from "@/lib/env";
import { getGoogleSettingsSummary, SETTINGS_ROW_ID } from "@/lib/google-config";
import { getSmtpStatus } from "@/lib/mailer";

const updateGoogleSchema = z.object({
  googleEnabled: z.boolean(),
  googleClientId: z.string().trim().max(300).optional().default(""),
  googleClientSecret: z.string().trim().max(300).optional().default(""),
});

export async function GET(request: NextRequest) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const [google, smtp] = await Promise.all([
    getGoogleSettingsSummary(),
    Promise.resolve(getSmtpStatus()),
  ]);
  const issuer = getIssuerUrl(request.nextUrl.origin);

  return NextResponse.json({
    google,
    smtp,
    redirectUri: `${issuer}/api/auth/google/callback`,
  });
}

export async function PUT(request: NextRequest) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const json = await request.json().catch(() => null);
  const parsed = updateGoogleSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 },
    );
  }

  const existing = await db
    .select()
    .from(authSettings)
    .where(eq(authSettings.id, SETTINGS_ROW_ID))
    .limit(1);

  const current = existing[0];
  const nextClientId = parsed.data.googleClientId || current?.googleClientId || "";
  const nextSecretEnc = parsed.data.googleClientSecret
    ? encryptValue(parsed.data.googleClientSecret)
    : (current?.googleClientSecretEnc ?? null);

  if (parsed.data.googleEnabled && (!nextClientId || !nextSecretEnc)) {
    return NextResponse.json(
      { error: "Google Client ID and Client Secret are required to enable Google SSO." },
      { status: 400 },
    );
  }

  const now = new Date();
  await db
    .insert(authSettings)
    .values({
      id: SETTINGS_ROW_ID,
      googleEnabled: parsed.data.googleEnabled,
      googleClientId: nextClientId || null,
      googleClientSecretEnc: nextSecretEnc,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: authSettings.id,
      set: {
        googleEnabled: parsed.data.googleEnabled,
        googleClientId: nextClientId || null,
        googleClientSecretEnc: nextSecretEnc,
        updatedAt: now,
      },
    });

  return NextResponse.json({
    ok: true,
    google: await getGoogleSettingsSummary(),
  });
}
