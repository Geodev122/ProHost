import { getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { onCall } from "../lib/callable";
import { runAs } from "../lib/runtimeIdentity";
import { recordAuditLog } from "../lib/auditLog";
import { NOTIFICATIONS } from "../lib/push";
import { buildDataExport } from "./dataExport";
import "../lib/admin";

/** Server-only (no client rule matches it, so the default deny applies): one export per hour per account. */
const LIMITS = "data_export_limits";
const WINDOW_MS = 60 * 60 * 1000;
const MAX_NOTIFICATIONS = 500;
const MAX_BOOKINGS = 1000;

async function collect(uid: string, now: number) {
  const db = getFirestore();
  const profileRef = db.collection("user_profiles").doc(uid);
  const [profile, notifications, listings, asSpecialist, asHost, incentive] = await Promise.all([
    profileRef.get(),
    profileRef.collection(NOTIFICATIONS).limit(MAX_NOTIFICATIONS).get(),
    db.collection("workspace_listings").where("ownerId", "==", uid).get(),
    db.collection("booking_requests").where("practitionerId", "==", uid).limit(MAX_BOOKINGS).get(),
    db.collection("booking_requests").where("ownerId", "==", uid).limit(MAX_BOOKINGS).get(),
    db.collection("incentive_requests").doc(uid).get(),
  ]);
  const withId = (d: FirebaseFirestore.QueryDocumentSnapshot) => ({ id: d.id, ...d.data() });
  const data = buildDataExport({
    uid,
    exportedAt: new Date(now),
    profile: profile.exists ? (profile.data() ?? {}) : null,
    notifications: notifications.docs.map(withId),
    listings: listings.docs.map(withId),
    bookingsAsSpecialist: asSpecialist.docs.map(withId),
    bookingsAsHost: asHost.docs.map(withId),
    incentiveRequest: incentive.data() ?? null,
  });
  return { data, profile, listings, asSpecialist, asHost };
}

/**
 * Returns a copy of the CALLER's own data as JSON (tracker E13). Like deleteOwnAccount it has no target parameter, so it can
 * never read someone else's account. Rate-limited to one export per hour; every export is written to the audit log.
 */
export const exportMyData = onCall({ ...runAs("admin"), timeoutSeconds: 120, memory: "512MiB" }, async (request) => {
  const auth = request.auth;
  if (!auth) throw new HttpsError("unauthenticated", "Sign in required.");
  const uid = auth.uid;
  const db = getFirestore();
  const now = Date.now();

  const limitRef = db.collection(LIMITS).doc(uid);
  const previous = await db.runTransaction(async (tx) => {
    const last = (await tx.get(limitRef)).data()?.lastAt;
    if (typeof last === "number" && now - last < WINDOW_MS) {
      throw new HttpsError("resource-exhausted", "You can download your data once an hour. Please try again later.");
    }
    tx.set(limitRef, { lastAt: now });
    return typeof last === "number" ? last : null;
  });

  // A copy that failed doesn't use up the hour.
  const { data, profile, listings, asSpecialist, asHost } = await collect(uid, now).catch(async (e) => {
    await (previous === null ? limitRef.delete() : limitRef.set({ lastAt: previous })).catch(() => undefined);
    throw e;
  });

  await recordAuditLog({
    actionType: "DATA_EXPORTED",
    details: `Account ${(profile.data()?.displayCode as string | undefined) || uid} downloaded a copy of its data ` +
      `(${listings.size} listing(s), ${asSpecialist.size + asHost.size} booking record(s)).`,
    actorEmail: auth.token.email ?? "system@prohost.app",
    severity: "INFO",
  }).catch((e) => console.warn("exportMyData: audit log failed", e));

  // The finished file text (pretty JSON): apps save it as it is, no JSON library needed on the device.
  return { ok: true, fileName: `prohost-data-${new Date(now).toISOString().slice(0, 10)}.json`, json: JSON.stringify(data, null, 2) };
});
