/**
 * Free ProHost Premium granted by an admin (Admin › Packages › Grant Premium for free → forceProHostUpgrade, and Maintenance
 * `grantpremium`). Two tiers: UNLIMITED (ownerPackageId admin_forced) and SINGLE (admin_forced_single, 1 published listing).
 * Permanent until revoked (Users › Revoke Pro Host); Play/App Store syncs and expiry never touch it. Optionally sends the
 * branded congratulation email from admin@pro-host.tech (lib/premiumGrantEmail.ts).
 */
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { recordAuditLog } from "../lib/auditLog";
import { sendPushToUser, tr } from "../lib/push";
import { sendEmail } from "../lib/email";
import { grantProHost } from "../billing/entitlementManager";
import { notifyAdminsOfSubscriptionChange } from "../billing/adminBillingAlerts";
import { ADMIN_FORCED_PLAN_ID, ADMIN_FORCED_SINGLE_PLAN_ID, LIFETIME_EXPIRY_MILLIS } from "../billing/playCatalog";
import { ADMIN_FROM, ADMIN_REPLY_TO, GrantTier, premiumGrantedTemplate } from "../lib/premiumGrantEmail";
import "../lib/admin";

export function grantPlanId(tier: GrantTier): string {
  return tier === "SINGLE" ? ADMIN_FORCED_SINGLE_PLAN_ID : ADMIN_FORCED_PLAN_ID;
}

export function parseGrantTier(value: unknown): GrantTier {
  const v = String(value ?? "UNLIMITED").trim().toUpperCase();
  if (v === "UNLIMITED" || v === "SINGLE") return v;
  throw new HttpsError("invalid-argument", "tier must be UNLIMITED or SINGLE.");
}

/** Whether the profile already holds exactly this free grant (nothing to do). Pure. */
export function hasSameGrant(profile: { entitlementSource?: unknown; ownerPackageId?: unknown } | undefined, tier: GrantTier): boolean {
  if (profile?.entitlementSource !== "admin_forced") return false;
  const id = profile.ownerPackageId;
  return tier === "SINGLE" ? id === ADMIN_FORCED_SINGLE_PLAN_ID : id === ADMIN_FORCED_PLAN_ID || id === "admin_unlimited_grant";
}

export interface GrantResult { tier: GrantTier; planId: string; emailQueued: boolean }

/** Sends the congratulation email for [tier] to [uid]'s Auth email. Returns whether it was queued. */
export async function sendPremiumGrantEmail(uid: string, tier: GrantTier): Promise<boolean> {
  const user = await getAuth().getUser(uid);
  if (!user.email) return false;
  const profile = (await getFirestore().collection("user_profiles").doc(uid).get()).data() ?? {};
  const { subject, html } = premiumGrantedTemplate((profile.fullName as string | undefined) || user.displayName, tier);
  return sendEmail({
    to: user.email, from: ADMIN_FROM, replyTo: ADMIN_REPLY_TO, subject, html,
    headers: { "X-ProHost-Tags": `premium-grant,${tier.toLowerCase()}` },
  });
}

export async function adminGrantPremium(
  targetUid: string, tier: GrantTier, actor: { uid: string; email?: string | null }, opts: { sendEmail: boolean },
): Promise<GrantResult> {
  let target;
  try {
    target = await getAuth().getUser(targetUid);
  } catch {
    throw new HttpsError("not-found", "That account no longer exists.");
  }
  if (target.customClaims?.role === "ADMIN") throw new HttpsError("failed-precondition", "Admins already have full access.");
  // grantProHost skips accounts without a profile; report that instead of a false success.
  const snap = await getFirestore().collection("user_profiles").doc(targetUid).get();
  if (!snap.exists) throw new HttpsError("failed-precondition", "This account hasn't finished signing up yet (no profile).");
  if (hasSameGrant(snap.data(), tier)) {
    throw new HttpsError("already-exists", `This account already has the free ${tier === "SINGLE" ? "1 listing" : "Unlimited"} plan.`);
  }

  const planId = grantPlanId(tier);
  const actorLabel = actor.email ?? actor.uid;
  await grantProHost(targetUid, { source: "admin_forced", planId, expiryMillis: LIFETIME_EXPIRY_MILLIS, orderId: `admin:${actor.uid}` });
  await recordAuditLog({
    actionType: "PRO_HOST_FORCE_UPGRADE",
    details: `Admin ${actorLabel} granted ProHost Premium ${tier === "SINGLE" ? "1 listing" : "Unlimited"} for free to ${targetUid}.`,
    actorEmail: actor.email ?? "system@prohost.app",
    severity: "SECURE",
  });
  await sendPushToUser(targetUid, tr("ProHost Premium is on us", "ProHost Premium هدية منّا"),
    tier === "SINGLE"
      ? tr("An administrator gave you ProHost Premium (1 listing) for free. You can publish your listing now.",
        "منحك أحد المشرفين ProHost Premium (إعلان واحد) مجانًا. يمكنك نشر إعلانك الآن.")
      : tr("An administrator gave you ProHost Premium Unlimited for free. You can publish your listings now.",
        "منحك أحد المشرفين ProHost Premium غير المحدود مجانًا. يمكنك نشر إعلاناتك الآن."),
    { category: "PACKAGE_ACTIVATED", targetTab: "owner_subscriptions" });
  await notifyAdminsOfSubscriptionChange(targetUid, "FORCED_UPGRADE", { planId, note: `by ${actorLabel}` });
  const emailQueued = opts.sendEmail ? await sendPremiumGrantEmail(targetUid, tier) : false;
  return { tier, planId, emailQueued };
}
