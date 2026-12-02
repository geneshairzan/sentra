import { NextRequest, NextResponse } from "next/server";
import { getIssuerUrl } from "@/lib/env";
import { revokeCurrentSsoSession, SSO_COOKIE_NAME } from "@/lib/session";

export async function POST(request: NextRequest) {
  await revokeCurrentSsoSession();
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const res = NextResponse.redirect(new URL("/login", issuer));
  res.cookies.delete(SSO_COOKIE_NAME);
  return res;
}
