import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { generateAuthId, verifyCookiePayload } from "@/lib/crypto";
import { getAdminEmails, getIssuerUrl } from "@/lib/env";
import { getEffectiveGoogleConfig } from "@/lib/google-config";
import { createSsoSession, getSsoCookieOptions } from "@/lib/session";
import { GOOGLE_OAUTH_COOKIE } from "../route";

type GoogleOAuthStateCookie = {
  state: string;
  codeVerifier: string;
  returnTo: string;
  exp: number;
};

type GoogleUserInfo = {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
};

function redirectToLoginError(issuer: string, errorCode: string): NextResponse {
  const url = new URL("/login", issuer);
  url.searchParams.set("error", errorCode);
  const res = NextResponse.redirect(url);
  res.cookies.delete(GOOGLE_OAUTH_COOKIE);
  return res;
}

export async function GET(request: NextRequest) {
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectToLoginError(issuer, "google_denied");
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const rawCookie = request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value;

  if (!code || !state || !rawCookie) {
    return redirectToLoginError(issuer, "invalid_oauth_state");
  }

  const parsed = verifyCookiePayload<GoogleOAuthStateCookie>(rawCookie);
  if (!parsed || parsed.state !== state || parsed.exp < Date.now()) {
    return redirectToLoginError(issuer, "expired_oauth_state");
  }

  const google = await getEffectiveGoogleConfig();
  if (!google.enabled) {
    return redirectToLoginError(issuer, "google_not_configured");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: google.clientId,
      client_secret: google.clientSecret,
      redirect_uri: `${issuer}/api/auth/google/callback`,
      grant_type: "authorization_code",
      code_verifier: parsed.codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    console.error("[google-callback] Token exchange failed:", await tokenRes.text());
    return redirectToLoginError(issuer, "google_token_failed");
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return redirectToLoginError(issuer, "google_token_failed");
  }

  const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!profileRes.ok) {
    return redirectToLoginError(issuer, "google_profile_failed");
  }

  const profile = (await profileRes.json()) as GoogleUserInfo;
  if (!profile.sub || !profile.email) {
    return redirectToLoginError(issuer, "google_profile_incomplete");
  }

  const normalizedEmail = profile.email.toLowerCase();
  const displayName = profile.name?.trim() || normalizedEmail.split("@")[0];
  const isBootstrapAdmin = getAdminEmails().has(normalizedEmail);
  const now = new Date();

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.googleSub, profile.sub))
    .limit(1);

  let user = existing[0];
  if (!user) {
    const [inserted] = await db
      .insert(users)
      .values({
        id: generateAuthId(),
        googleSub: profile.sub,
        email: normalizedEmail,
        name: displayName,
        avatarUrl: profile.picture ?? null,
        isAdmin: isBootstrapAdmin,
        isBanned: false,
        emailVerifiedAt: now,
        lastLoginAt: now,
        updatedAt: now,
      })
      .returning();
    user = inserted;
  } else {
    const [updated] = await db
      .update(users)
      .set({
        email: normalizedEmail,
        name: displayName,
        avatarUrl: profile.picture ?? user.avatarUrl,
        isAdmin: user.isAdmin || isBootstrapAdmin,
        lastLoginAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();
    user = updated;
  }

  if (user.isBanned) {
    return redirectToLoginError(issuer, "account_banned");
  }

  const session = await createSsoSession(user.id);
  const returnTarget =
    parsed.returnTo.startsWith("/") && !parsed.returnTo.startsWith("//")
      ? parsed.returnTo
      : "/admin";

  const response = NextResponse.redirect(new URL(returnTarget, issuer));
  response.cookies.set(getSsoCookieOptions(session.expiresAt).name, session.rawToken, getSsoCookieOptions(session.expiresAt));
  response.cookies.delete(GOOGLE_OAUTH_COOKIE);
  return response;
}
