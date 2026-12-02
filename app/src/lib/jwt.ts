import { generateKeyPairSync, randomBytes } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { exportJWK, importPKCS8, importSPKI, jwtVerify, SignJWT, type JWK } from "jose";
import { db } from "@/db";
import { signingKeys } from "@/db/schema";
import { decryptValue, encryptValue } from "./crypto";
import { getJwtKeyConfig } from "./env";

type KeyPair = {
  kid: string;
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicJwk: JWK;
};

const globalForKeys = globalThis as unknown as {
  cgaKeyPairPromise?: Promise<KeyPair>;
};

async function buildKeyPair(kid: string, privatePem: string, publicPem: string): Promise<KeyPair> {
  const privateKey = await importPKCS8(privatePem, "RS256");
  const publicKey = await importSPKI(publicPem, "RS256");
  const jwk = await exportJWK(publicKey);
  return {
    kid,
    privateKey,
    publicKey,
    publicJwk: { ...jwk, kid, use: "sig", alg: "RS256" },
  };
}

async function loadOrCreateDatabaseKeyPair(): Promise<KeyPair> {
  const existingRows = await db
    .select()
    .from(signingKeys)
    .where(eq(signingKeys.isActive, true))
    .orderBy(asc(signingKeys.createdAt))
    .limit(1);

  const existing = existingRows[0];
  if (existing) {
    const privatePem = decryptValue(existing.privateKeyEnc);
    if (privatePem) {
      return buildKeyPair(existing.kid, privatePem, existing.publicKeyPem);
    }
    console.warn(
      `[jwt] Existing signing key "${existing.kid}" could not be decrypted with SESSION_SECRET; generating replacement.`,
    );
    await db
      .update(signingKeys)
      .set({ isActive: false })
      .where(eq(signingKeys.id, existing.id));
  }

  const generated = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const kid = `sentra-${randomBytes(6).toString("hex")}`;
  await db
    .insert(signingKeys)
    .values({
      kid,
      privateKeyEnc: encryptValue(generated.privateKey),
      publicKeyPem: generated.publicKey,
      isActive: true,
    })
    .onConflictDoNothing();

  return buildKeyPair(kid, generated.privateKey, generated.publicKey);
}

async function loadKeyPair(): Promise<KeyPair> {
  const { kid, privateKeyPem, publicKeyPem } = getJwtKeyConfig();

  if (privateKeyPem && publicKeyPem) {
    return buildKeyPair(kid, privateKeyPem, publicKeyPem);
  }

  return loadOrCreateDatabaseKeyPair();
}

async function getKeyPair(): Promise<KeyPair> {
  if (!globalForKeys.cgaKeyPairPromise) {
    globalForKeys.cgaKeyPairPromise = loadKeyPair().catch((err) => {
      globalForKeys.cgaKeyPairPromise = undefined;
      throw err;
    });
  }
  return globalForKeys.cgaKeyPairPromise;
}

export async function getJwks(): Promise<{ keys: JWK[] }> {
  const { publicJwk } = await getKeyPair();
  return { keys: [publicJwk] };
}

export type ServiceTokenClaims = {
  iss: string;
  authId: string;
  serviceId: string;
  email: string;
  name: string;
  picture: string | null;
  roles: string[];
  permissions: string[];
  nonce?: string | null;
};

export async function signAccessToken(claims: ServiceTokenClaims): Promise<string> {
  const { kid, privateKey } = await getKeyPair();
  const scopedSub = `${claims.authId}.${claims.serviceId}`;

  return new SignJWT({
    service_id: claims.serviceId,
    auth_id: claims.authId,
    email: claims.email,
    name: claims.name,
    picture: claims.picture ?? undefined,
    roles: claims.roles,
    permissions: claims.permissions,
    token_use: "access",
  })
    .setProtectedHeader({ alg: "RS256", kid, typ: "JWT" })
    .setIssuer(claims.iss)
    .setSubject(scopedSub)
    .setAudience(claims.serviceId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(privateKey);
}

export async function signIdToken(claims: ServiceTokenClaims): Promise<string> {
  const { kid, privateKey } = await getKeyPair();
  const scopedSub = `${claims.authId}.${claims.serviceId}`;

  const payload: Record<string, unknown> = {
    service_id: claims.serviceId,
    auth_id: claims.authId,
    email: claims.email,
    email_verified: true,
    name: claims.name,
    picture: claims.picture ?? undefined,
    roles: claims.roles,
    permissions: claims.permissions,
    token_use: "id",
  };
  if (claims.nonce) {
    payload.nonce = claims.nonce;
  }

  return new SignJWT(payload)
    .setProtectedHeader({ alg: "RS256", kid, typ: "JWT" })
    .setIssuer(claims.iss)
    .setSubject(scopedSub)
    .setAudience(claims.serviceId)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(privateKey);
}

export type VerifiedAccessTokenPayload = {
  sub: string;
  iss: string;
  aud: string | string[];
  service_id: string;
  auth_id: string;
  email: string;
  name: string;
  picture?: string;
  roles: string[];
  permissions: string[];
  token_use: string;
};

export async function verifyAccessToken(
  token: string,
  expectedIssuer?: string,
): Promise<VerifiedAccessTokenPayload | null> {
  try {
    const { publicKey } = await getKeyPair();
    const { payload } = await jwtVerify(token, publicKey, {
      algorithms: ["RS256"],
      ...(expectedIssuer ? { issuer: expectedIssuer } : {}),
    });
    if (payload.token_use !== "access" || typeof payload.sub !== "string") {
      return null;
    }
    return payload as unknown as VerifiedAccessTokenPayload;
  } catch {
    return null;
  }
}
