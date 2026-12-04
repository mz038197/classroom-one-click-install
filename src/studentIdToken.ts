/**
 * Student ID Token: read its claims once at connect time. The extension got
 * it straight from the Router over HTTPS, so it does not check the signature
 * (ADR 0019). Only for display; never to decide if the key still works.
 */
export type StudentIdentity = {
  displayName?: string;
  className?: string;
  sessionName?: string;
  classSessionId?: number;
  loginMethod?: "nickname" | "google";
  /** ISO time the Class Session sitting ends (from `exp`). */
  expiresAt?: string;
};

export function readStudentIdToken(
  idToken: string | undefined,
): StudentIdentity | undefined {
  const payload = idToken?.split(".")[1];
  if (!payload) {
    return undefined;
  }
  let claims: Record<string, unknown>;
  try {
    const json = Buffer.from(payload, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object") {
      return undefined;
    }
    claims = parsed as Record<string, unknown>;
  } catch {
    return undefined;
  }
  const text = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim() : undefined;
  const identity: StudentIdentity = {};
  const displayName = text(claims.name);
  const className = text(claims.class_name);
  const sessionName = text(claims.session_name);
  if (displayName) identity.displayName = displayName;
  if (className) identity.className = className;
  if (sessionName) identity.sessionName = sessionName;
  if (typeof claims.class_session_id === "number") {
    identity.classSessionId = claims.class_session_id;
  }
  if (claims.login_method === "nickname" || claims.login_method === "google") {
    identity.loginMethod = claims.login_method;
  }
  if (typeof claims.exp === "number") {
    identity.expiresAt = new Date(claims.exp * 1000).toISOString();
  }
  return identity;
}

/** Class Label: the class name and the Class Session name, for display. */
export function classLabelOf(
  identity: Pick<StudentIdentity, "className" | "sessionName"> | undefined,
): string | undefined {
  return (
    [identity?.className, identity?.sessionName].filter(Boolean).join(" · ") ||
    undefined
  );
}
