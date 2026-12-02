export function cleanEnv(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizePem(value: string): string {
  return cleanEnv(value).replace(/\\n/g, "\n").trim();
}

export function getIssuerUrl(requestOrigin?: string): string {
  const configured = cleanEnv(process.env.AUTH_ISSUER_URL);
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (requestOrigin) {
    return requestOrigin.replace(/\/+$/, "");
  }
  const port = cleanEnv(process.env.PORT) || "3000";
  return `http://localhost:${port}`;
}

export function getSessionSecret(): string {
  const secret = cleanEnv(process.env.SESSION_SECRET);
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set (at least 16 characters) in production");
  }
  return "dev-insecure-session-secret-change-me";
}

export function getAdminEmails(): Set<string> {
  const raw = cleanEnv(process.env.ADMIN_EMAILS);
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
  const kid = cleanEnv(process.env.JWT_KEY_ID) || "cga-key-1";
  const priv = cleanEnv(process.env.JWT_PRIVATE_KEY);
  const pub = cleanEnv(process.env.JWT_PUBLIC_KEY);
  return {
    kid,
    privateKeyPem: priv ? normalizePem(priv) : null,
    publicKeyPem: pub ? normalizePem(pub) : null,
  };
}
