import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { authorizationCodes, refreshTokens, services, users } from "@/db/schema";
import { corsOptionsResponse, jsonWithCors } from "@/lib/cors";
import { randomToken, sha256Hex, verifyPkceS256, verifySecret } from "@/lib/crypto";
import { getIssuerUrl } from "@/lib/env";
import { signAccessToken, signIdToken } from "@/lib/jwt";
import { getUserServiceClaims } from "@/lib/rbac";

const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

type TokenParams = {
  grantType: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
  refreshToken: string;
  clientId: string;
  clientSecret: string;
};

function oauthError(error: string, description: string, status = 400) {
  return jsonWithCors({ error, error_description: description }, { status });
}

async function parseTokenRequest(request: NextRequest): Promise<TokenParams> {
  const contentType = request.headers.get("content-type") ?? "";
  let body: Record<string, string> = {};

  if (contentType.includes("application/json")) {
    const json = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    for (const [k, v] of Object.entries(json)) {
      if (typeof v === "string") body[k] = v;
    }
  } else {
    const text = await request.text();
    const form = new URLSearchParams(text);
    for (const [k, v] of form.entries()) {
      body[k] = v;
    }
  }

  let clientId = body.client_id ?? "";
  let clientSecret = body.client_secret ?? "";

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Basic ")) {
    const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
    const sep = decoded.indexOf(":");
    if (sep !== -1) {
      clientId = clientId || decodeURIComponent(decoded.slice(0, sep));
      clientSecret = clientSecret || decodeURIComponent(decoded.slice(sep + 1));
    }
  }

  return {
    grantType: body.grant_type ?? "",
    code: body.code ?? "",
    redirectUri: body.redirect_uri ?? "",
    codeVerifier: body.code_verifier ?? "",
    refreshToken: body.refresh_token ?? "",
    clientId,
    clientSecret,
  };
}

function validateClientSecret(
  service: typeof services.$inferSelect,
  clientSecret: string,
): boolean {
  if (!service.clientSecretHash) {
    return true;
  }
  if (!clientSecret) {
    return false;
  }
  return verifySecret(clientSecret, service.clientSecretHash);
}

async function issueTokenResponse(args: {
  issuer: string;
  user: typeof users.$inferSelect;
  service: typeof services.$inferSelect;
  scope: string;
  familyId: string;
  nonce?: string | null;
}) {
  const claimsData = await getUserServiceClaims(args.user.id, args.service.id);
  if (args.user.isBanned || claimsData.isServiceBanned) {
    return oauthError("access_denied", "User access is disabled.", 403);
  }

  const tokenClaims = {
    iss: args.issuer,
    authId: args.user.id,
    serviceId: args.service.serviceId,
    email: args.user.email,
    name: args.user.name,
    picture: args.user.avatarUrl,
    roles: claimsData.roles,
    permissions: claimsData.permissions,
    nonce: args.nonce ?? null,
  };

  const [accessToken, idToken] = await Promise.all([
    signAccessToken(tokenClaims),
    signIdToken(tokenClaims),
  ]);

  const rawRefresh = randomToken(36);
  await db.insert(refreshTokens).values({
    tokenHash: sha256Hex(rawRefresh),
    userId: args.user.id,
    serviceId: args.service.id,
    familyId: args.familyId,
    scope: args.scope,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  return jsonWithCors({
    token_type: "Bearer",
    access_token: accessToken,
    id_token: idToken,
    refresh_token: rawRefresh,
    expires_in: 900,
    scope: args.scope,
  });
}

export function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: NextRequest) {
  const issuer = getIssuerUrl(request.nextUrl.origin);
  const params = await parseTokenRequest(request);
  const now = new Date();

  if (params.grantType === "authorization_code") {
    if (!params.code || !params.redirectUri || !params.clientId) {
      return oauthError("invalid_request", "code, redirect_uri, and client_id are required.");
    }

    const codeHash = sha256Hex(params.code);
    const consumed = await db
      .update(authorizationCodes)
      .set({ consumedAt: now })
      .where(
        and(
          eq(authorizationCodes.codeHash, codeHash),
          isNull(authorizationCodes.consumedAt),
          gt(authorizationCodes.expiresAt, now),
        ),
      )
      .returning();

    const authCode = consumed[0];
    if (!authCode) {
      return oauthError("invalid_grant", "Authorization code is invalid, expired, or used.");
    }

    if (authCode.redirectUri !== params.redirectUri) {
      return oauthError("invalid_grant", "redirect_uri mismatch.");
    }

    const [serviceRows, userRows] = await Promise.all([
      db.select().from(services).where(eq(services.id, authCode.serviceId)).limit(1),
      db.select().from(users).where(eq(users.id, authCode.userId)).limit(1),
    ]);

    const service = serviceRows[0];
    const user = userRows[0];

    if (!service || !service.isActive || service.serviceId !== params.clientId) {
      return oauthError("invalid_client", "Client mismatch or inactive Service.", 401);
    }
    if (!user) {
      return oauthError("invalid_grant", "User not found.");
    }
    if (!validateClientSecret(service, params.clientSecret)) {
      return oauthError("invalid_client", "Invalid client_secret.", 401);
    }

    if (authCode.codeChallenge || !service.clientSecretHash) {
      if (!verifyPkceS256(params.codeVerifier, authCode.codeChallenge)) {
        return oauthError("invalid_grant", "Invalid PKCE code_verifier.");
      }
    }

    return issueTokenResponse({
      issuer,
      user,
      service,
      scope: authCode.scope,
      familyId: randomUUID(),
      nonce: authCode.nonce,
    });
  }

  if (params.grantType === "refresh_token") {
    if (!params.refreshToken) {
      return oauthError("invalid_request", "refresh_token is required.");
    }

    const tokenHash = sha256Hex(params.refreshToken);
    const rows = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return oauthError("invalid_grant", "Invalid refresh token.");
    }

    // Reuse detection: revoke entire token family
    if (existing.revokedAt) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.familyId, existing.familyId), isNull(refreshTokens.revokedAt)));
      return oauthError("invalid_grant", "Refresh token reuse detected; session revoked.");
    }

    if (existing.expiresAt <= now) {
      return oauthError("invalid_grant", "Refresh token has expired.");
    }

    const [serviceRows, userRows] = await Promise.all([
      db.select().from(services).where(eq(services.id, existing.serviceId)).limit(1),
      db.select().from(users).where(eq(users.id, existing.userId)).limit(1),
    ]);

    const service = serviceRows[0];
    const user = userRows[0];

    if (!service || !service.isActive) {
      return oauthError("invalid_client", "Service is unknown or disabled.", 401);
    }
    if (params.clientId && params.clientId !== service.serviceId) {
      return oauthError("invalid_client", "client_id mismatch.", 401);
    }
    if (!validateClientSecret(service, params.clientSecret)) {
      return oauthError("invalid_client", "Invalid client_secret.", 401);
    }
    if (!user) {
      return oauthError("invalid_grant", "User not found.");
    }

    await db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(eq(refreshTokens.id, existing.id));

    return issueTokenResponse({
      issuer,
      user,
      service,
      scope: existing.scope,
      familyId: existing.familyId,
    });
  }

  return oauthError("unsupported_grant_type", "Supported grants: authorization_code, refresh_token.");
}
