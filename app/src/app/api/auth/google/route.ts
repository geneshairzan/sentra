import { NextRequest, NextResponse } from "next/server";
import { randomToken, sha256Base64Url, signCookiePayload } from "@/lib/crypto";
import { getIssuerUrl } from "@/lib/env";
import { getEffectiveGoogleConfig } from "@/lib/google-config";

export const GOOGLE_OAUTH_COOKIE = "cga_google_oauth";

function sanitizeReturnTo(raw: string | null): string {
  if (!raw) return "/admin";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/admin";
  return raw;
}

export async function GET(request: NextRequest) {
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const google = await getEffectiveGoogleConfig();
  if (!google.enabled) {
    const errUrl = new URL("/login", issuer);
    errUrl.searchParams.set("error", "google_not_configured");
    return NextResponse.redirect(errUrl);
  }

  const returnTo = sanitizeReturnTo(request.nextUrl.searchParams.get("return_to"));

  const state = randomToken(24);
  const codeVerifier = randomToken(32);
  const codeChallenge = sha256Base64Url(codeVerifier);

  const cookieValue = signCookiePayload({
    state,
    codeVerifier,
    returnTo,
    exp: Date.now() + 1000 * 60 * 10,
  });

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", google.clientId);
  googleAuthUrl.searchParams.set("redirect_uri", `${issuer}/api/auth/google/callback`);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("code_challenge", codeChallenge);
  googleAuthUrl.searchParams.set("code_challenge_method", "S256");
  googleAuthUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(googleAuthUrl);
  response.cookies.set(GOOGLE_OAUTH_COOKIE, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return response;
}
