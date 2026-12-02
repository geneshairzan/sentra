function normalizePem(value: string): string {
  return value.replace(/\\n/g, "\n").trim();
}

export function getIssuerUrl(requestOrigin?: string): string {
  const configured = process.env.AUTH_ISSUER_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (requestOrigin) {
    return requestOrigin.replace(/\/+$/, "");
  }
  const port = process.env.PORT?.trim() || "3000";
  return `http://localhost:${port}`;
}

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set (at least 16 characters) in production");
  }
  return "dev-insecure-session-secret-change-me";
}

export function getAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function getJwtKeyConfig(): {
  kid: string;
  privateKeyPem: string | null;
  publicKeyPem: string | null;
} {
  const kid = process.env.JWT_KEY_ID?.trim() || "cga-key-1";
  const priv = process.env.JWT_PRIVATE_KEY?.trim();
  const pub = process.env.JWT_PUBLIC_KEY?.trim();
  return {
    kid,
    privateKeyPem: priv ? normalizePem(priv) : null,
    publicKeyPem: pub ? normalizePem(pub) : null,
  };
}
