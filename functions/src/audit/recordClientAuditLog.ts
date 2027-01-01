import { HttpsError } from "firebase-functions/v2/https";
import { onCall } from "../lib/callable";
import { recordAuditLog } from "../lib/auditLog";
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { sendPushToAdmins } from "../lib/push";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";

interface RecordClientAuditLogData {
  actionType?: string;
  details?: string;
  severity?: "INFO" | "WARN" | "SECURE";
}

const ALLOWED_SEVERITIES = ["INFO", "WARN", "SECURE"];

/**
 * Every actionType the app's own client code actually sends here — mirrors
 * ProHostRepository.addAuditLog's real call sites (app/src/main/java/com/
 * example/data/repository/ProHostRepository.kt), plus the few from
 * ProHostViewModel.kt/AdminViewModel.kt/ProHostMessagingService.kt. Deliberately
 * does NOT include actionTypes that are only ever written by a dedicated
 * Cloud Function directly (setListingVerification's VERIFICATION_OVERRIDE,
 * grantAdminRole's ADMIN_ROLE_GRANTED, setAccountSuspended's ACCOUNT_SUSPENDED,
 * PACKAGE_GRANTED, etc.) — without this allowlist, any signed-in user
 * could call this function directly (bypassing the UI entirely) with one of
 * those exact strings and insert a fabricated entry into the real audit log
 * that's, at a glance, indistinguishable from a genuine Admin/server action
 * (actorEmail is still correctly their own — see below — but the actionType
 * and details are otherwise free text). Extending this app's audit-logged
 * actions means adding the new string here too, not just in the Kotlin call
 * site.
 */
const ALLOWED_CLIENT_ACTION_TYPES = new Set([
  "LISTING_CREATED",
  "LISTING_DRAFT_SAVED",
  "LISTING_UPDATED",
  "LISTING_DELETED",
  "LISTING_BLOCKED_NO_PACKAGE",
  "LISTING_SAVE_FAILED",
  "USER_UPDATED",
  "USER_DELETED",
  "SCHEMA_ITEM_ADDED",
  "SCHEMA_ITEM_TOGGLED",
  "SCHEMA_ITEM_DELETED",
  "SCHEMA_RESET_DEFAULTS",
  "HOST_SELF_VERIFICATION",
  "RENTAL_REQUEST_EDIT_SUBMITTED",
  "RENTAL_REQUEST_SUBMITTED",
  "RENTAL_REQUEST_ACCEPTED",
  "RENTAL_REQUEST_DECLINED",
  "RENTAL_REQUEST_CANCELLED",
  "ACCEPTED_BOOKING_CANCELLED",
  "SCHEDULE_BLACKOUT_ADDED",
  "OPERATING_SCHEDULE_UPDATED",
  "RENTAL_FORMULA_ADDED",
  "SUBDIVISION_ADDED",
  "SUBDIVISION_REMOVED",
  "MEMBER_REGISTRATION",
  "USER_LOGIN_SUCCESS",
  "USER_LOGOUT",
  "WHATSAPP_INQUIRY_SPECIALIST_TO_HOST",
  "WHATSAPP_INQUIRY_HOST_TO_SPECIALIST",
  "FCM_TOKEN_REGISTERED",
]);

/**
 * Admin Console actions logged by the client after a direct admin-only write
 * (package catalog, schema, legal documents, governance). Accepted only when the
 * caller's token role is ADMIN, so a regular user can't forge them.
 */
const ADMIN_CLIENT_ACTION_TYPES = new Set([
  "LEGAL_DOCUMENT_PUBLISHED",
  "PACKAGE_PLAN_ADDED",
  "PACKAGE_PLAN_UPDATED",
  "PACKAGE_PLAN_TOGGLED",
  "PACKAGE_PLAN_DELETED",
  "SCHEMA_ITEM_UPDATED",
  "SCHEMA_ITEM_PRICING_UPDATED",
]);

/** Server-only (no client rule matches it, so the default deny applies): when the admins were last told about this person's failed save. */
const SAVE_FAILURES = "listing_save_failures";
const TELL_AGAIN_MS = 6 * 60 * 60 * 1000;

/**
 * A host's place was refused. The function log keeps every case; the admins hear of it once per person in six hours (the app saves
 * again and again while one types). The push names nobody: the audit log has who.
 */
async function listingSaveFailed(uid: string, details: string): Promise<void> {
  logger.warn("listing_save_failed", { uid, details: details.slice(0, 300) });
  const ref = getFirestore().collection(SAVE_FAILURES).doc(uid);
  const now = Date.now();
  const tell = await getFirestore().runTransaction(async (tx) => {
    const last = (await tx.get(ref)).data()?.toldAt;
    if (typeof last === "number" && now - last < TELL_AGAIN_MS) return false;
    tx.set(ref, { toldAt: now });
    return true;
  });
  if (!tell) return;
  await sendPushToAdmins("A host couldn't save a place", "ProHost refused a host's listing. The audit log says which step and why (LISTING_SAVE_FAILED).", {
    category: "ADMIN_LISTING", targetTab: "admin_console",
  });
}

/**
 * The only remaining path for routine, non-admin audit log entries (booking
 * created/accepted, document removed, profile edited, etc.) now that
 * audit_security_logs denies every direct client write. Unlike the old
 * client-side ProSpaceRepository.addAuditLog, actorEmail is NOT accepted from
 * the caller — it's always the caller's own verified token email, closing the
 * exact gap the original audit flagged (AuditSecurityLog.actorEmail being a
 * client-supplied, spoofable value). Money- and role-changing actions have
 * their own dedicated functions (admin/pricing.ts, admin/listings.ts,
 * roles/*, payments/*) which write their own audit entries directly and
 * don't go through this generic path — actionType is now allowlisted
 * (ALLOWED_CLIENT_ACTION_TYPES) so this path can't be used to impersonate one
 * of those either.
 */
export const recordClientAuditLog = onCall<RecordClientAuditLogData>({ ...runAs("admin") }, async (request) => {
  const auth = request.auth;
  if (!auth) {
    throw new HttpsError("unauthenticated", "Sign in required.");
  }

  const { actionType, details, severity } = request.data ?? {};
  if (!actionType || typeof actionType !== "string" || !details || typeof details !== "string") {
    throw new HttpsError("invalid-argument", "actionType and details are required strings.");
  }
  const isAdminAction = ADMIN_CLIENT_ACTION_TYPES.has(actionType);
  if (!ALLOWED_CLIENT_ACTION_TYPES.has(actionType) && !isAdminAction) {
    throw new HttpsError("invalid-argument", `Unknown actionType: ${actionType}`);
  }
  if (isAdminAction && auth.token.role !== "ADMIN") {
    throw new HttpsError("permission-denied", "Only an Admin can record this action.");
  }

  await recordAuditLog({
    actionType: actionType.slice(0, 100),
    details: details.slice(0, 2000),
    actorEmail: auth.token.email ?? auth.uid,
    severity: ALLOWED_SEVERITIES.includes(severity ?? "") ? (severity as "INFO" | "WARN" | "SECURE") : "INFO",
  });

  if (actionType === "LISTING_SAVE_FAILED") {
    await listingSaveFailed(auth.uid, details).catch((e) => logger.warn("listing_save_failed_alert", { message: String(e).slice(0, 200) }));
  }

  return { ok: true };
});
