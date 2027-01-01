/**
 * EntitlementManager: the only code that turns billing state into the Pro Host role.
 *
 * specialist → prohost when Google Play reports an active subscription (via
 * subscriptionService.syncSubscription) or an admin forces the upgrade; prohost →
 * specialist when Play reports it expired, revoked, refunded, on hold or paused.
 * The client never sets a role.
 *
 * user_profiles mirror (server-only; firestore.rules protects them):
 *   ownerPackageId / ownerPackageExpiryMillis — read by firestore.rules hasActivePackage(),
 *     listing gating and every screen; the base plan id ("pro-montly"/"pro-yearly") or
 *     "admin_forced" (lifetime expiry).
 *   entitlementSource, billingStatus, subscriptionExpiry, subscriptionPlatform,
 *   subscriptionId (subscriptions doc id), lastPurchaseToken.
 */
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { logger } from "firebase-functions/v2";
import { recordAuditLog } from "../lib/auditLog";
import type { Localized } from "../lib/push";
import { setClaimsThenFirestore } from "../lib/roles";
import { PLAN_LIMIT_REASON, problemsBeforePublish, WorkspaceListingDoc } from "../listings/publishValidation";
import { todayIso } from "../bookings/bookingTerms";
import { isAdminGrantPlan, listingLimitFor, listingsOverLimit } from "./playCatalog";
import { bestActiveSubscription, planIdOf, StoredSubscription } from "./bestSubscription";
import {
  ADMIN_FORCED_PLAN_ID,
  BillingStatus,
  EntitlementSource,
  LIFETIME_EXPIRY_MILLIS,
  grantsAccess,
  planLabel,
} from "./playCatalog";
import "../lib/admin";

export interface GrantParams {
  source: EntitlementSource;
  planId: string;
  expiryMillis: number;
  orderId: string;
  status?: BillingStatus;
  subscriptionId?: string | null;
  purchaseToken?: string | null;
}

async function authUserExists(auth: ReturnType<typeof getAuth>, uid: string): Promise<boolean> {
  try {
    await auth.getUser(uid);
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === "auth/user-not-found") return false;
    throw e;
  }
}

function isForced(data: FirebaseFirestore.DocumentData | undefined): boolean {
  return data?.entitlementSource === "admin_forced" || isAdminGrantPlan(data?.ownerPackageId);
}

/** The account's store subscriptions as recorded by the syncs (`subscriptions/{id}`, server-only). */
async function storedSubscriptions(uid: string): Promise<StoredSubscription[]> {
  const snap = await getFirestore().collection("subscriptions").where("userId", "==", uid).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoredSubscription, "id">) }));
}

function grantFrom(s: StoredSubscription): GrantParams {
  const apple = s.platform === "ios";
  return {
    source: apple ? "app_store" : "google_play",
    planId: planIdOf(s),
    expiryMillis: Number(s.expiryDate ?? 0),
    orderId: String((apple ? s.latestTransactionId || s.originalTransactionId : s.orderId) || planIdOf(s)),
    status: (s.status ?? "ACTIVE") as BillingStatus,
    subscriptionId: s.id,
    purchaseToken: apple ? null : s.purchaseToken ?? null,
  };
}

/**
 * Grants (or extends) Pro Host for [uid]: entitlement fields, PRO_HOST claim + role,
 * listings restored from a lapse, and the draft parked before checkout auto-published.
 * Re-syncing an unchanged subscription only refreshes the billing mirror.
 */
export async function grantProHost(uid: string, p: GrantParams): Promise<void> {
  const db = getFirestore();
  const auth = getAuth();
  const now = Date.now();
  const userRef = db.collection("user_profiles").doc(uid);
  const userSnap = await userRef.get();
  // A deleted account: nothing to grant, and set(merge) would recreate a ghost profile.
  if (!userSnap.exists || !(await authUserExists(auth, uid))) {
    logger.warn(`grantProHost: account no longer exists — skipped (${p.source})`);
    return;
  }
  const userData = userSnap.data();

  // Two store subscriptions can be active at once while a plan switch completes: the best one sets the entitlement
  // (Unlimited over 1 listing, then the later expiry), so re-syncs never flip the listing limit (bestSubscription.ts).
  if (p.source !== "admin_forced") {
    const best = bestActiveSubscription(await storedSubscriptions(uid), now);
    if (best && best.id !== p.subscriptionId) {
      logger.info(`grantProHost uid=${uid}: ${p.subscriptionId} synced, ${best.id} is the better active plan — applying it`);
      p = grantFrom(best);
    }
  }

  // Listings the plan may publish at once: 1 for the single-listing tier, unlimited (field removed) otherwise.
  // Admin grants too: admin_forced_single is the free 1 listing tier, admin_forced unlimited.
  const listingLimit = listingLimitFor(p.planId);
  const billingMirror = p.source === "admin_forced"
    ? { entitlementSource: "admin_forced", billingStatus: "ACTIVE", subscriptionPlatform: "admin", subscriptionExpiry: LIFETIME_EXPIRY_MILLIS }
    : {
      // App Store grants were mirrored as Google Play / android before 22 Nov 2026.
      entitlementSource: p.source,
      billingStatus: p.status ?? "ACTIVE",
      subscriptionPlatform: p.source === "app_store" ? "ios" : "android",
      subscriptionExpiry: p.expiryMillis,
      subscriptionId: p.subscriptionId ?? null,
      ...(p.purchaseToken ? { lastPurchaseToken: p.purchaseToken } : {}),
    };

  // A forced upgrade outranks a store purchase: never shorten it to an expiring plan.
  if (p.source !== "admin_forced" && isForced(userData)) {
    logger.info(`grantProHost: uid=${uid} holds a forced upgrade; recording Play state only`);
    await userRef.update({ lastPurchaseToken: p.purchaseToken ?? null, updatedAt: now });
    return;
  }

  const authUser = await auth.getUser(uid);
  const currentRole = authUser.customClaims?.role;
  // The profile's role mirror is checked too: a failed role write is repaired on the next sync.
  const unchanged = currentRole === "PRO_HOST" &&
    userData?.role === "PRO_HOST" &&
    userData?.ownerPackageId === p.planId &&
    userData?.ownerPackageExpiryMillis === p.expiryMillis &&
    userData?.entitlementSource === p.source &&
    (userData?.ownerListingLimit ?? null) === listingLimit;
  await userRef.update(
    { ownerPackageId: p.planId, ownerPackageExpiryMillis: p.expiryMillis, ...billingMirror, updatedAt: now,
      ownerListingLimit: listingLimit ?? FieldValue.delete(),
      ...(unchanged ? {} : { expiryWarningSent: false }) }
  );
  if (unchanged) {
    // A previous grant may have failed after the role landed (audit log, listing restore):
    // only stop here when there's nothing left to restore or publish.
    const lapsed = await db.collection("workspace_listings")
      .where("ownerId", "==", uid).where("isOwnerPackageLapsed", "==", true).limit(1).get();
    if (lapsed.empty && !userData?.pendingPlayPublishDraftId) return;
  }

  if (currentRole === "PRO_HOST" && userData?.role !== "PRO_HOST") {
    // Claim already granted but the profile mirror never caught up: repair it.
    await userRef.update({ role: "PRO_HOST" });
  }
  if (currentRole !== "ADMIN" && currentRole !== "PRO_HOST") {
    // Claim first, then the profile mirror (the claim is what rules and the app trust).
    await auth.setCustomUserClaims(uid, { ...authUser.customClaims, role: "PRO_HOST" });
    await userRef.update({ role: "PRO_HOST", proHostUpgradedAtMillis: now });
    await recordAuditLog({
      actionType: "ROLE_PROMOTED_PRO_HOST",
      details: `uid=${uid} promoted to PRO_HOST via ${p.source === "admin_forced" ? "admin Force Upgrade" : `Google Play (order ${p.orderId})`}.`,
      actorEmail: "play-billing@system.prohost.app",
      severity: "SECURE",
    });
  }

  // Listings hidden by a lapse (or legacy docs without the field) come back.
  const allListings = await db.collection("workspace_listings").where("ownerId", "==", uid).get();
  if (!allListings.empty) {
    const bw = db.bulkWriter();
    let restoredCount = 0;
    allListings.docs.forEach((doc) => {
      if (doc.data().isOwnerPackageLapsed !== false) {
        restoredCount++;
        bw.update(doc.ref, { isOwnerPackageLapsed: false }).catch(() => undefined); // deleted meanwhile
      }
    });
    await bw.close();
    if (restoredCount > 0) logger.info(`grantProHost: restored ${restoredCount} listing(s) for uid=${uid}`);
    // Moving to the single-listing plan: keep the most recently updated published listing, the rest go back to Draft.
    if (listingLimit !== null) {
      const extra = listingsOverLimit(allListings.docs.map((d) => ({ id: d.id, ...d.data() })), listingLimit);
      for (const id of extra) {
        await db.collection("workspace_listings").doc(id)
          .update({ status: "DRAFT", publishBlockedReasons: [PLAN_LIMIT_REASON], updatedAt: now })
          .catch(() => undefined);
      }
      if (extra.length > 0) logger.info(`grantProHost: ${extra.length} listing(s) moved to Draft (plan allows ${listingLimit}) for uid=${uid}`);
    }
  }

  // "Your plan publishes 1 listing" no longer holds on a plan without a limit: the host's drafts stop showing it.
  if (listingLimit === null) {
    for (const doc of allListings.docs) {
      const reasons = doc.data().publishBlockedReasons;
      if (!Array.isArray(reasons) || !reasons.includes(PLAN_LIMIT_REASON)) continue;
      await doc.ref.update({ publishBlockedReasons: reasons.filter((r) => r !== PLAN_LIMIT_REASON) }).catch(() => undefined);
    }
  }

  // The client parks pendingPlayPublishDraftId before the Play sheet opens.
  const pendingDraftId = userData?.pendingPlayPublishDraftId as string | undefined;
  if (pendingDraftId) {
    try {
      const draftRef = db.collection("workspace_listings").doc(pendingDraftId);
      const draftSnap = await draftRef.get();
      if (draftSnap.exists) {
        const draftData = draftSnap.data() ?? {};
        if (draftData.ownerId === uid && draftData.status === "DRAFT") {
          const problems = problemsBeforePublish(draftData as WorkspaceListingDoc, todayIso());
          if (problems.length > 0) {
            await draftRef.update({ publishBlockedReasons: problems, updatedAt: now });
            logger.warn(`grantProHost: draft ${pendingDraftId} NOT auto-published for uid=${uid} — missing: ${problems.join(", ")}`);
          } else {
            await draftRef.update(
              { status: "ACTIVE", isOwnerPackageLapsed: false, publishBlockedReasons: [], updatedAt: now }
            );
            logger.info(`grantProHost: auto-published draft ${pendingDraftId} for uid=${uid}`);
          }
          await userRef.update({ pendingPlayPublishDraftId: null });
        }
      }
    } catch (e) {
      logger.warn(`grantProHost: failed to auto-publish draft for uid=${uid}:`, e);
    }
  }

  await recordAuditLog({
    actionType: p.source === "admin_forced" ? "PRO_HOST_FORCE_UPGRADE" : "PLAY_BILLING_SUBSCRIPTION_GRANTED",
    details: `${planLabel(p.planId)} (${p.planId}) for uid=${uid}, order=${p.orderId}, expires=${new Date(p.expiryMillis).toISOString()}.`,
    actorEmail: "play-billing@system.prohost.app",
    severity: "SECURE",
  });
}

export interface RemoveParams {
  status: BillingStatus;
  reason: string;
  /** English + Arabic; the push picks the person's app language. */
  pushMessage: Localized;
  /** The subscription that ended; a different current subscription (upgrade) is left alone. */
  subscriptionId?: string | null;
}

/**
 * Drops [uid] to specialist after Play reports the subscription ended. Never touches a
 * forced upgrade, and never reacts to an old subscription after the user moved to a new
 * one (monthly → yearly replaces the purchase token).
 */
export async function removeProHost(uid: string, p: RemoveParams): Promise<boolean> {
  const db = getFirestore();
  const auth = getAuth();
  const now = Date.now();
  const userRef = db.collection("user_profiles").doc(uid);
  const userSnap = await userRef.get();
  // A deleted account (late renewal/expiry notification): nothing to remove. Returning,
  // not throwing, so RTDN doesn't redeliver for days.
  if (!userSnap.exists || !(await authUserExists(auth, uid))) {
    logger.warn(`removeProHost: account no longer exists — skipped (${p.status})`);
    return false;
  }
  const userData = userSnap.data();

  if (isForced(userData)) {
    logger.info(`removeProHost uid=${uid}: forced upgrade, ignoring ${p.status}`);
    return false;
  }
  const current = userData?.subscriptionId as string | null | undefined;
  if (p.subscriptionId && current && current !== p.subscriptionId) {
    logger.info(`removeProHost uid=${uid}: ${p.status} is for a replaced subscription, skipping`);
    return false;
  }
  // Another subscription still paid for (the plan the account is switching to, or from): hand over to it.
  const other = bestActiveSubscription((await storedSubscriptions(uid)).filter((s) => s.id !== p.subscriptionId), now);
  if (other) {
    logger.info(`removeProHost uid=${uid}: ${p.subscriptionId} ended (${p.status}); ${other.id} is still active — applying it`);
    await grantProHost(uid, grantFrom(other));
    return false;
  }
  if (!userData?.ownerPackageId) {
    await userRef.update({ billingStatus: p.status, updatedAt: now });
    return false;
  }

  const cleared = {
    ownerPackageId: null,
    ownerPackageExpiryMillis: null,
    ownerListingLimit: FieldValue.delete(),
    billingStatus: p.status,
    updatedAt: now,
  };
  const authUser = await auth.getUser(uid);
  if (authUser.customClaims?.role === "PRO_HOST") {
    await setClaimsThenFirestore(
      auth,
      uid,
      authUser.customClaims,
      { ...authUser.customClaims, role: "SPECIALIST" },
      async () => {
        await userRef.update({ role: "SPECIALIST", ...cleared });
      }
    );
    // The sign-in is kept (see expirePackages.ts): only an admin's revoke or suspension cuts a session.
    const ownedListings = await db.collection("workspace_listings").where("ownerId", "==", uid).get();
    if (!ownedListings.empty) {
      const bw = db.bulkWriter();
      ownedListings.docs.forEach((doc) => {
        bw.update(doc.ref, { isOwnerPackageLapsed: true }).catch(() => undefined); // deleted meanwhile
      });
      await bw.close();
    }
    const { sendPushToUser } = await import("../lib/push");
    const title = p.status === "ON_HOLD" ? { en: "Payment problem — Pro Host paused", ar: "مشكلة في الدفع — أُوقفت صلاحيات المضيف المحترف مؤقتًا" }
      : p.status === "PAUSED" ? { en: "ProHost Premium paused", ar: "أُوقف ProHost Premium مؤقتًا" }
      : { en: "Pro Host access ended", ar: "انتهت صلاحيات المضيف المحترف" };
    await sendPushToUser(uid, title, p.pushMessage, {
      category: "PACKAGE_EXPIRED",
      targetTab: "owner_subscriptions",
    });
  } else {
    await userRef.update(cleared);
  }

  await recordAuditLog({
    actionType: "PLAY_BILLING_SUBSCRIPTION_REVOKED",
    details: `Pro Host removed for uid=${uid} (${p.status}): ${p.reason}`,
    actorEmail: "play-billing@system.prohost.app",
    severity: "WARN",
  });
  return true;
}

/** Live answer from the stored entitlement (forced upgrades never expire). */
export async function isPremium(uid: string): Promise<boolean> {
  const data = (await getFirestore().collection("user_profiles").doc(uid).get()).data();
  if (isForced(data)) return true;
  const status = (data?.billingStatus as BillingStatus | undefined) ?? "ACTIVE";
  const expiry = (data?.ownerPackageExpiryMillis as number | null | undefined) ?? 0;
  return !!data?.ownerPackageId && grantsAccess(status, expiry);
}

export async function getSubscriptionStatus(uid: string): Promise<{
  source: EntitlementSource | null;
  status: BillingStatus | null;
  planId: string | null;
  expiryMillis: number | null;
}> {
  const data = (await getFirestore().collection("user_profiles").doc(uid).get()).data();
  return {
    source: (data?.entitlementSource as EntitlementSource | undefined) ?? null,
    status: (data?.billingStatus as BillingStatus | undefined) ?? null,
    planId: (data?.ownerPackageId as string | undefined) ?? null,
    expiryMillis: (data?.ownerPackageExpiryMillis as number | undefined) ?? null,
  };
}

export { ADMIN_FORCED_PLAN_ID, LIFETIME_EXPIRY_MILLIS };
