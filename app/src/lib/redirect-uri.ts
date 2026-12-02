const BLOCKED_SCHEMES = new Set(["javascript", "data", "vbscript", "file"]);

export function isValidRedirectUriFormat(rawUri: string): boolean {
  try {
    const parsed = new URL(rawUri);
    const scheme = parsed.protocol.replace(/:$/, "").toLowerCase();
    if (!scheme || BLOCKED_SCHEMES.has(scheme)) {
      return false;
    }

    if (scheme === "http") {
      return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Matches a requested redirect_uri against registered URIs.
 * Supports exact matches and RFC 8252 loopback port flexibility for localhost/127.0.0.1.
 */
export function isAllowedRedirectUri(requestedUri: string, registeredUris: string[]): boolean {
  if (!isValidRedirectUriFormat(requestedUri)) {
    return false;
  }
  if (registeredUris.includes(requestedUri)) {
    return true;
  }

  try {
    const requested = new URL(requestedUri);
    if (
      requested.protocol === "http:" &&
      (requested.hostname === "localhost" || requested.hostname === "127.0.0.1")
    ) {
      return registeredUris.some((reg) => {
        try {
          const parsedReg = new URL(reg);
          return (
            parsedReg.protocol === "http:" &&
            parsedReg.hostname === requested.hostname &&
            parsedReg.port === "" &&
            parsedReg.pathname === requested.pathname
          );
        } catch {
          return false;
        }
      });
    }
  } catch {
    return false;
  }

  return false;
}
