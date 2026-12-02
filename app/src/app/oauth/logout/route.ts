import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { services } from "@/db/schema";
import { getIssuerUrl } from "@/lib/env";
import { isAllowedRedirectUri } from "@/lib/redirect-uri";
import { revokeCurrentSsoSession, SSO_COOKIE_NAME } from "@/lib/session";

async function handleLogout(request: NextRequest) {
  await revokeCurrentSsoSession();

  const issuer = getIssuerUrl(request.nextUrl.origin);
  const postLogoutUri = request.nextUrl.searchParams.get("post_logout_redirect_uri")?.trim();
  const clientId = request.nextUrl.searchParams.get("client_id")?.trim();

  let destination: URL = new URL("/login", issuer);
  if (postLogoutUri && clientId) {
    const rows = await db
      .select()
      .from(services)
      .where(eq(services.serviceId, clientId))
      .limit(1);
    if (rows[0] && isAllowedRedirectUri(postLogoutUri, rows[0].redirectUris)) {
      destination = new URL(postLogoutUri);
    }
  }

  const res = NextResponse.redirect(destination);
  res.cookies.delete(SSO_COOKIE_NAME);
  return res;
}

export async function GET(request: NextRequest) {
  return handleLogout(request);
}

export async function POST(request: NextRequest) {
  return handleLogout(request);
}
