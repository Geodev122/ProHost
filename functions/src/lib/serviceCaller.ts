/**
 * Service-to-service callers (no key files): another Google project's runtime account calls an HTTPS function with a Google ID
 * token issued for that function's URL. Used by `agentAdapter` (the social agent) and `salesAdapter` (the sales console).
 */
import { googleApis } from "./googleApis";

export interface CallerPolicy {
  /** The URL the caller asks Google to issue its ID token for (the function's Cloud Run URL). */
  audience: string;
  /** Service-account emails allowed to call, lower case. */
  callers: string[];
}

export type CallerClaims = { email?: unknown; email_verified?: unknown } | undefined;

/** Lower-cased, trimmed, non-empty strings of [v] (a Firestore array field). */
export function emailList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().toLowerCase()) : [];
}

/** Why a verified token's claims may not call, or null when they may (pure; unit-tested). */
export function callerRefusal(claims: CallerClaims, p: CallerPolicy): string | null {
  if (!p.audience || !p.callers.length) return "adapter not configured";
  if (!claims) return "no token";
  const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
  if (!email || claims.email_verified !== true) return "token has no verified email";
  if (!p.callers.includes(email)) return "caller not allowed";
  return null;
}

let oauthClient: InstanceType<ReturnType<typeof googleApis>["auth"]["OAuth2"]> | null = null;
const oauth = () => (oauthClient ??= new (googleApis().auth).OAuth2());

/** The claims of the request's `Authorization: Bearer` Google ID token for [audience], or undefined when missing or invalid. */
export async function bearerClaims(authorization: string | undefined, audience: string): Promise<CallerClaims> {
  const bearer = String(authorization ?? "").match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!bearer || !audience) return undefined;
  try {
    return (await oauth().verifyIdToken({ idToken: bearer, audience })).getPayload();
  } catch {
    return undefined;
  }
}
