import { generateKeyPairSync } from "node:crypto";
import { exportJWK, importPKCS8, importSPKI, jwtVerify, SignJWT, type JWK } from "jose";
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

async function loadKeyPair(): Promise<KeyPair> {
  const { kid, privateKeyPem, publicKeyPem } = getJwtKeyConfig();

  if (privateKeyPem && publicKeyPem) {
    const privateKey = await importPKCS8(privateKeyPem, "RS256");
    const publicKey = await importSPKI(publicKeyPem, "RS256");
    const jwk = await exportJWK(publicKey);
    return {
      kid,
      privateKey,
      publicKey,
      publicJwk: { ...jwk, kid, use: "sig", alg: "RS256" },
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_PRIVATE_KEY and JWT_PUBLIC_KEY must be set in production");
  }

  console.warn(
    "[jwt] JWT_PRIVATE_KEY/JWT_PUBLIC_KEY not set — generating ephemeral dev RS256 keypair.",
  );
  const generated = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const privateKey = await importPKCS8(generated.privateKey, "RS256");
  const publicKey = await importSPKI(generated.publicKey, "RS256");
  const jwk = await exportJWK(publicKey);
  return {
    kid: "dev-ephemeral-1",
    privateKey,
    publicKey,
    publicJwk: { ...jwk, kid: "dev-ephemeral-1", use: "sig", alg: "RS256" },
  };
}

async function getKeyPair(): Promise<KeyPair> {
  if (!globalForKeys.cgaKeyPairPromise) {
    globalForKeys.cgaKeyPairPromise = loadKeyPair();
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
