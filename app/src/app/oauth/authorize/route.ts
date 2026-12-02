import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { authorizationCodes, services } from "@/db/schema";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { getIssuerUrl } from "@/lib/env";
import { getEffectiveGoogleConfig } from "@/lib/google-config";
import { ensureServiceEnrollment } from "@/lib/rbac";
import { isAllowedRedirectUri } from "@/lib/redirect-uri";
import { getCurrentSessionUser } from "@/lib/session";

const SUPPORTED_PROVIDERS = new Set(["google"]);

function loginErrorRedirect(issuer: string, errorCode: string, detail?: string): NextResponse {
  const url = new URL("/login", issuer);
  url.searchParams.set("error", errorCode);
  if (detail) {
    url.searchParams.set("detail", detail);
  }
  return NextResponse.redirect(url);
}

function clientErrorRedirect(
  redirectUri: string,
  error: string,
  description: string,
  state?: string | null,
): NextResponse {
  const url = new URL(redirectUri);
  url.searchParams.set("error", error);
  url.searchParams.set("error_description", description);
  if (state) {
    url.searchParams.set("state", state);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const params = request.nextUrl.searchParams;

  const clientId = params.get("client_id")?.trim();
  const redirectUri = params.get("redirect_uri")?.trim();
  const responseType = params.get("response_type")?.trim();
  const scope = params.get("scope")?.trim() || "openid profile email";
  const state = params.get("state");
  const nonce = params.get("nonce");
  const codeChallenge = params.get("code_challenge")?.trim();
  const codeChallengeMethod = params.get("code_challenge_method")?.trim() || "S256";
  const provider = params.get("provider")?.trim().toLowerCase() || null;

  if (!clientId || !redirectUri) {
    return loginErrorRedirect(issuer, "invalid_client", "Missing client_id or redirect_uri.");
  }

  const serviceRows = await db
    .select()
    .from(services)
    .where(eq(services.serviceId, clientId))
    .limit(1);

  const service = serviceRows[0];
  if (!service || !service.isActive) {
    return loginErrorRedirect(issuer, "invalid_client", "Unknown or inactive Service.");
  }

  if (!isAllowedRedirectUri(redirectUri, service.redirectUris)) {
    return loginErrorRedirect(
      issuer,
      "invalid_redirect_uri",
      `Unregistered redirect_uri for Service "${service.name}".`,
    );
  }

  if (responseType !== "code") {
    return clientErrorRedirect(
      redirectUri,
      "unsupported_response_type",
      "Only response_type=code is supported.",
      state,
    );
  }

  const isPublicClient = !service.clientSecretHash;
  if (isPublicClient && !codeChallenge) {
    return clientErrorRedirect(
      redirectUri,
      "invalid_request",
      "PKCE code_challenge is required for public clients.",
      state,
    );
  }

  if (codeChallenge && codeChallengeMethod !== "S256") {
    return clientErrorRedirect(
      redirectUri,
      "invalid_request",
      "Only code_challenge_method=S256 is supported.",
      state,
    );
  }

  if (provider && !SUPPORTED_PROVIDERS.has(provider)) {
    return clientErrorRedirect(
      redirectUri,
      "invalid_request",
      `Unsupported provider "${provider}".`,
      state,
    );
  }

  const user = await getCurrentSessionUser();
  if (!user) {
    // Strip `provider` from return_to so fallback/cookie issues never loop back to the IdP.
    const returnParams = new URLSearchParams(params);
    returnParams.delete("provider");
    const returnToQuery = returnParams.toString();
    const returnTo = returnToQuery
      ? `${request.nextUrl.pathname}?${returnToQuery}`
      : request.nextUrl.pathname;

    const loginUrl = new URL("/login", issuer);
    loginUrl.searchParams.set("return_to", returnTo);
    loginUrl.searchParams.set("service", service.name);

    if (provider === "google") {
      const google = await getEffectiveGoogleConfig();
      if (google.enabled) {
        const googleStartUrl = new URL("/api/auth/google", issuer);
        googleStartUrl.searchParams.set("return_to", returnTo);
        return NextResponse.redirect(googleStartUrl);
      }
      loginUrl.searchParams.set("error", "google_not_configured");
    }

    return NextResponse.redirect(loginUrl);
  }

  if (user.isBanned) {
    return loginErrorRedirect(issuer, "account_banned");
  }

  const enrollment = await ensureServiceEnrollment(user.id, service.id);
  if (enrollment.isBanned) {
    return loginErrorRedirect(issuer, "service_banned", service.name);
  }

  const rawCode = randomToken(32);
  const codeHash = sha256Hex(rawCode);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 5); // 5 minutes

  await db.insert(authorizationCodes).values({
    codeHash,
    userId: user.id,
    serviceId: service.id,
    redirectUri,
    codeChallenge: codeChallenge ?? "",
    codeChallengeMethod: "S256",
    scope,
    nonce: nonce ?? null,
    expiresAt,
  });

  const callbackUrl = new URL(redirectUri);
  callbackUrl.searchParams.set("code", rawCode);
  if (state) {
    callbackUrl.searchParams.set("state", state);
  }
  return NextResponse.redirect(callbackUrl);
}
