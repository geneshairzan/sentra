import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authSettings } from "@/db/schema";
import { decryptValue } from "./crypto";

export const SETTINGS_ROW_ID = "default";

function getEnvGoogleFallback(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (
    !clientId ||
    !clientSecret ||
    clientId.startsWith("your-google-client-id") ||
    clientSecret === "your-google-client-secret"
  ) {
    return null;
  }
  return { clientId, clientSecret };
}

export type EffectiveGoogleConfig =
  | { enabled: true; clientId: string; clientSecret: string; source: "database" | "env" }
  | { enabled: false; clientId: null; clientSecret: null; source: "none" };

export async function getEffectiveGoogleConfig(): Promise<EffectiveGoogleConfig> {
  const rows = await db
    .select()
    .from(authSettings)
    .where(eq(authSettings.id, SETTINGS_ROW_ID))
    .limit(1);

  const row = rows[0];
  if (row) {
    if (!row.googleEnabled) {
      return { enabled: false, clientId: null, clientSecret: null, source: "none" };
    }
    if (row.googleClientId && row.googleClientSecretEnc) {
      const decrypted = decryptValue(row.googleClientSecretEnc);
      if (decrypted) {
        return {
          enabled: true,
          clientId: row.googleClientId,
          clientSecret: decrypted,
          source: "database",
        };
      }
    }
  }

  const envFallback = getEnvGoogleFallback();
  if (envFallback) {
    return {
      enabled: true,
      clientId: envFallback.clientId,
      clientSecret: envFallback.clientSecret,
      source: "env",
    };
  }

  return { enabled: false, clientId: null, clientSecret: null, source: "none" };
}

export async function getGoogleSettingsSummary() {
  const rows = await db
    .select()
    .from(authSettings)
    .where(eq(authSettings.id, SETTINGS_ROW_ID))
    .limit(1);

  const row = rows[0];
  const envFallback = getEnvGoogleFallback();

  return {
    googleEnabled: row ? row.googleEnabled : Boolean(envFallback),
    googleClientId: row?.googleClientId ?? "",
    hasStoredSecret: Boolean(row?.googleClientSecretEnc),
    envFallbackAvailable: Boolean(envFallback),
  };
}
