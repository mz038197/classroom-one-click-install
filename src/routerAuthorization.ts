import { createHash, randomBytes } from "node:crypto";

/** Public OAuth Client id of this extension on the Router (ADR 0019). */
export const EXTENSION_OAUTH_CLIENT_ID = "vans-classroom-extension";
export const EXTENSION_OAUTH_REDIRECT_URI =
  "vscode://vans-coding.vans-classroom-install/oauth/callback";
export const EXTENSION_OAUTH_SCOPE = "openid classroom";

export type PendingAuthorization = {
  state: string;
  codeVerifier: string;
};

export function createPendingAuthorization(): PendingAuthorization {
  return {
    state: base64Url(randomBytes(24)),
    codeVerifier: base64Url(randomBytes(32)),
  };
}

export function buildAuthorizeUrl(
  baseUrl: string,
  pending: PendingAuthorization,
): string {
  const url = new URL(`${baseUrl.replace(/\/+$/, "")}/oauth/authorize`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", EXTENSION_OAUTH_CLIENT_ID);
  url.searchParams.set("redirect_uri", EXTENSION_OAUTH_REDIRECT_URI);
  url.searchParams.set("scope", EXTENSION_OAUTH_SCOPE);
  url.searchParams.set("state", pending.state);
  url.searchParams.set(
    "code_challenge",
    base64Url(createHash("sha256").update(pending.codeVerifier).digest()),
  );
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export type AuthorizationCallback =
  | { kind: "code"; code: string; state: string }
  | { kind: "error"; error: string; state?: string };

/**
 * Read the redirect back from the Authorization Page: the URI handler URL or a
 * URL the student pasted. Returns undefined when it is not such a URL.
 */
export function parseAuthorizationCallback(
  raw: string,
): AuthorizationCallback | undefined {
  const text = (raw || "").trim();
  if (!text) {
    return undefined;
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return undefined;
  }
  const params = url.searchParams;
  const state = params.get("state")?.trim() || undefined;
  const error = params.get("error")?.trim();
  if (error) {
    return { kind: "error", error, ...(state ? { state } : {}) };
  }
  const code = params.get("code")?.trim();
  if (!code || !state) {
    return undefined;
  }
  return { kind: "code", code, state };
}

function base64Url(bytes: Buffer): string {
  return bytes
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
