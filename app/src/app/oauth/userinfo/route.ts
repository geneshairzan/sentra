import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { services, users } from "@/db/schema";
import { corsOptionsResponse, jsonWithCors } from "@/lib/cors";
import { getIssuerUrl } from "@/lib/env";
import { verifyAccessToken } from "@/lib/jwt";
import { formatScopedSubject, getUserServiceClaims } from "@/lib/rbac";

export function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonWithCors({ error: "invalid_token" }, { status: 401 });
  }

  const token = authHeader.slice(7).trim();
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const payload = await verifyAccessToken(token, issuer);
  if (!payload) {
    return jsonWithCors({ error: "invalid_token" }, { status: 401 });
  }

  const [userRows, serviceRows] = await Promise.all([
    db.select().from(users).where(eq(users.id, payload.auth_id)).limit(1),
    db.select().from(services).where(eq(services.serviceId, payload.service_id)).limit(1),
  ]);

  const user = userRows[0];
  const service = serviceRows[0];
  if (!user || !service || !service.isActive || user.isBanned) {
    return jsonWithCors({ error: "access_denied" }, { status: 403 });
  }

  const claims = await getUserServiceClaims(user.id, service.id);
  if (claims.isServiceBanned) {
    return jsonWithCors({ error: "access_denied" }, { status: 403 });
  }

  return jsonWithCors({
    sub: formatScopedSubject(user.id, service.serviceId),
    auth_id: user.id,
    service_id: service.serviceId,
    email: user.email,
    email_verified: true,
    name: user.name,
    picture: user.avatarUrl,
    roles: claims.roles,
    permissions: claims.permissions,
  });
}
