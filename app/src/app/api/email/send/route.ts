import { and, count, eq, gt, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { emailSendLog, services } from "@/db/schema";
import { canManageService, withApiToken } from "@/lib/admin-api";
import { sha256Hex } from "@/lib/crypto";
import {
  checkVerifyUrl,
  emailProxyPayloadSchema,
  getEmailProxyLimits,
} from "@/lib/email-proxy";
import { renderEmailVerificationEmail, renderOtpEmail, type RenderedEmail } from "@/lib/email-templates";
import { getIssuerUrl } from "@/lib/env";
import { getSmtpStatus, sendMail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

const COUNTED_STATUSES = ["pending", "sent", "failed"];

function error(status: number, message: string, headers?: Record<string, string>) {
  return NextResponse.json({ error: message }, { status, headers });
}

/**
 * Email Proxy: sends a SENTRA-templated email through SENTRA's SMTP on behalf of a Service.
 * Auth: personal API token only (`Bearer snt_...`). The token owner must own the Service (or be Admin).
 */
export async function POST(request: NextRequest) {
  const auth = await withApiToken();
  if (auth.errorResponse) return auth.errorResponse;

  const smtp = getSmtpStatus();
  if (!smtp.configured) {
    return error(503, "Email delivery is not configured on this SENTRA instance");
  }

  const json = await request.json().catch(() => null);
  const parsed = emailProxyPayloadSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".");
    return error(400, issue ? `${path ? `${path}: ` : ""}${issue.message}` : "Invalid payload");
  }
  const payload = parsed.data;

  const serviceRows = await db
    .select()
    .from(services)
    .where(eq(services.serviceId, payload.service_id))
    .limit(1);
  const service = serviceRows[0];
  if (!service || !canManageService(auth.user, service)) {
    // Same response for "missing" and "not yours" to avoid leaking Service IDs.
    return error(404, "Service not found");
  }
  if (!service.isActive) {
    return error(403, "Service is disabled");
  }

  const issuerUrl = getIssuerUrl(request.nextUrl.origin);
  let email: RenderedEmail;
  if (payload.template === "otp") {
    email = renderOtpEmail({
      serviceName: service.name,
      code: payload.code,
      expiresInMinutes: payload.expires_in_minutes,
      issuerUrl,
    });
  } else {
    const urlCheck = checkVerifyUrl(payload.verify_url, service.redirectUris);
    if (!urlCheck.ok) return error(400, urlCheck.error);
    email = renderEmailVerificationEmail({
      serviceName: service.name,
      recipientName: payload.recipient_name,
      verifyUrl: urlCheck.url,
      expiresInHours: payload.expires_in_hours,
      issuerUrl,
    });
  }

  // Reserve a log row first, then count including it, so concurrent bursts cannot slip past the limit.
  const recipientHash = sha256Hex(payload.to);
  const [logRow] = await db
    .insert(emailSendLog)
    .values({
      serviceId: service.id,
      userId: auth.user.id,
      apiTokenId: auth.tokenId,
      template: payload.template,
      recipientHash,
      status: "pending",
    })
    .returning({ id: emailSendLog.id });

  const limits = getEmailProxyLimits();
  const now = Date.now();
  const [[recipientCount], [serviceCount]] = await Promise.all([
    db
      .select({ value: count() })
      .from(emailSendLog)
      .where(
        and(
          eq(emailSendLog.recipientHash, recipientHash),
          inArray(emailSendLog.status, COUNTED_STATUSES),
          gt(emailSendLog.createdAt, new Date(now - limits.perRecipientWindowMs)),
        ),
      ),
    db
      .select({ value: count() })
      .from(emailSendLog)
      .where(
        and(
          eq(emailSendLog.serviceId, service.id),
          inArray(emailSendLog.status, COUNTED_STATUSES),
          gt(emailSendLog.createdAt, new Date(now - limits.perServiceWindowMs)),
        ),
      ),
  ]);

  const recipientExceeded = (recipientCount?.value ?? 0) > limits.perRecipient;
  const serviceExceeded = (serviceCount?.value ?? 0) > limits.perService;
  if (recipientExceeded || serviceExceeded) {
    await db
      .update(emailSendLog)
      .set({ status: "rate_limited" })
      .where(eq(emailSendLog.id, logRow.id));
    const windowMs = recipientExceeded ? limits.perRecipientWindowMs : limits.perServiceWindowMs;
    return error(
      429,
      recipientExceeded
        ? "Too many emails sent to this recipient. Try again later."
        : "Service email quota exceeded. Try again later.",
      { "Retry-After": String(Math.ceil(windowMs / 1000)) },
    );
  }

  try {
    await sendMail({ to: payload.to, ...email });
  } catch (err) {
    console.error("[email-proxy] SMTP send failed:", err);
    await db
      .update(emailSendLog)
      .set({ status: "failed", error: err instanceof Error ? err.message.slice(0, 500) : "unknown" })
      .where(eq(emailSendLog.id, logRow.id));
    return error(502, "Email delivery failed");
  }

  await db.update(emailSendLog).set({ status: "sent" }).where(eq(emailSendLog.id, logRow.id));

  return NextResponse.json(
    { sent: true, id: logRow.id, template: payload.template },
    { status: 200 },
  );
}
