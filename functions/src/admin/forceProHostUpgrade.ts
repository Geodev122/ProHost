import { HttpsError } from "firebase-functions/v2/https";
import { onCall } from "../lib/callable";
import { runAs } from "../lib/runtimeIdentity";
import { adminGrantPremium, parseGrantTier } from "./adminGrantPremium";
import "../lib/admin";

/**
 * Admin → Packages → Grant Premium for free: ProHost Premium Unlimited (default) or 1 listing, permanent until an admin
 * revokes it (Users tab → Revoke Pro Host, revokeProHostRole.ts); store syncs and expiry never touch it
 * (entitlementSource "admin_forced"). Sends the congratulation email unless `sendEmail` is false. Older admin clients send
 * only `targetUid` and get the Unlimited grant with the email.
 */
export const forceProHostUpgrade = onCall<{ targetUid?: string; tier?: string; sendEmail?: boolean }>({ ...runAs("admin") }, async (request) => {
  const auth = request.auth;
  if (!auth) throw new HttpsError("unauthenticated", "Sign in required.");
  if (auth.token.role !== "ADMIN") {
    throw new HttpsError("permission-denied", "Only an Admin can grant ProHost Premium.");
  }
  const targetUid = request.data?.targetUid?.trim();
  if (!targetUid) throw new HttpsError("invalid-argument", "targetUid is required.");
  const tier = parseGrantTier(request.data?.tier);
  const result = await adminGrantPremium(targetUid, tier, { uid: auth.uid, email: auth.token.email ?? null },
    { sendEmail: request.data?.sendEmail !== false });
  return { ok: true, targetUid, ...result };
});
