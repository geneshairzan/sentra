import { z } from "zod";

/**
 * Email Proxy payload contract.
 * Callers can only pick one of the fixed templates and fill its strictly validated fields.
 * Unknown fields are rejected (`.strict()`), so subject, body, from, cc, bcc or headers cannot be injected.
 */

const serviceIdField = z.string().trim().min(1, "service_id is required").max(64);
const toField = z.string().trim().toLowerCase().max(254).email("to must be a valid email address");

// Display name: letters, marks, digits, spaces, apostrophe, hyphen and a dot only when followed
// by a space or end (e.g. "J. Smith"). Blocks URLs, domains and markup in the greeting.
const recipientNameField = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[\p{L}\p{M}\p{N} '\-.]+$/u, "recipient_name contains unsupported characters")
  .refine((v) => !/\.[^\s]/u.test(v), "recipient_name must not contain domains or URLs");

export const otpPayloadSchema = z
  .object({
    template: z.literal("otp"),
    service_id: serviceIdField,
    to: toField,
    code: z.string().regex(/^[0-9]{4,8}$/, "code must be 4-8 digits"),
    expires_in_minutes: z.number().int().min(1).max(60).default(10),
  })
  .strict();

export const emailVerificationPayloadSchema = z
  .object({
    template: z.literal("email_verification"),
    service_id: serviceIdField,
    to: toField,
    verify_url: z.string().trim().max(2048),
    recipient_name: recipientNameField.optional(),
    expires_in_hours: z.number().int().min(1).max(72).default(24),
  })
  .strict();

export const emailProxyPayloadSchema = z.discriminatedUnion("template", [
  otpPayloadSchema,
  emailVerificationPayloadSchema,
]);

export type EmailProxyPayload = z.infer<typeof emailProxyPayloadSchema>;

export const EMAIL_PROXY_TEMPLATES = ["otp", "email_verification"] as const;

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/**
 * A verification link must point back to the calling Service:
 * - https (http only for localhost / 127.0.0.1)
 * - no embedded credentials
 * - origin equals the origin of one of the Service's registered http(s) Redirect URIs
 */
export function checkVerifyUrl(
  rawUrl: string,
  registeredRedirectUris: string[],
): { ok: true; url: string } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: "verify_url must be an absolute URL" };
  }

  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLoopback(parsed.hostname))) {
    return { ok: false, error: "verify_url must use https (http is allowed only for localhost)" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "verify_url must not contain credentials" };
  }

  const allowedOrigins = new Set<string>();
  for (const uri of registeredRedirectUris) {
    try {
      const reg = new URL(uri);
      if (reg.protocol === "https:" || reg.protocol === "http:") {
        allowedOrigins.add(reg.origin);
      }
    } catch {
      // ignore malformed registered URI
    }
  }

  // RFC 8252-style loopback port flexibility, mirroring redirect URI matching.
  const loopbackMatch =
    parsed.protocol === "http:" &&
    isLoopback(parsed.hostname) &&
    [...allowedOrigins].some((origin) => {
      const reg = new URL(origin);
      return reg.protocol === "http:" && reg.hostname === parsed.hostname && reg.port === "";
    });

  if (!allowedOrigins.has(parsed.origin) && !loopbackMatch) {
    return {
      ok: false,
      error:
        "verify_url origin must match one of the Service's registered http(s) Redirect URI origins",
    };
  }

  return { ok: true, url: parsed.toString() };
}

function positiveIntEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]?.trim());
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export function getEmailProxyLimits(): {
  perRecipient: number;
  perRecipientWindowMs: number;
  perService: number;
  perServiceWindowMs: number;
} {
  return {
    perRecipient: positiveIntEnv("EMAIL_PROXY_RECIPIENT_LIMIT", 5),
    perRecipientWindowMs: 15 * 60 * 1000,
    perService: positiveIntEnv("EMAIL_PROXY_SERVICE_LIMIT", 200),
    perServiceWindowMs: 60 * 60 * 1000,
  };
}
