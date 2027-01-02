import { noteCaught } from "../health/serverFailures";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { logger } from "firebase-functions/v2";
import "./admin";

export const NOTIFICATIONS = "notifications";

/**
 * Push text in the person's app language (owner, 19 Dec 2026). The app saves `user_profiles/{uid}.appLanguage` ("en" | "ar",
 * `FirestoreGateway.saveAppLanguage`); anything else, or no field (an older app), reads as English, exactly as before.
 * Call sites pass `tr(english, arabic)`; a plain string (admin pushes, Maintenance campaigns) is sent as it is.
 */
export type PushLanguage = "en" | "ar";
export interface Localized { en: string; ar: string }
export type PushText = string | Localized;

export const tr = (en: string, ar: string): Localized => ({ en, ar });

export function pushLanguage(profile: { appLanguage?: unknown } | undefined): PushLanguage {
  return profile?.appLanguage === "ar" ? "ar" : "en";
}

export function pushText(text: PushText, lang: PushLanguage): string {
  if (typeof text === "string") return text;
  return (lang === "ar" ? text.ar : text.en) || text.en;
}

/** "3 أيام" with the Arabic number agreement (1, 2, 3–10, 11+). */
export function arabicDays(n: number): string {
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومين";
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}

/** A date the way the push shows it: "19 Dec 2026" / "19 ديسمبر 2026" (Western digits in both). */
export function pushDate(millis: number): Localized {
  const d = new Date(millis);
  return {
    en: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    ar: d.toLocaleDateString("ar-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }),
  };
}
/** How long a notification stays in the in-app centre. */
export const NOTIFICATION_TTL_MS = 48 * 60 * 60 * 1000;

/** The stored in-app notification (user_profiles/{uid}/notifications/{id}). */
export function notificationDoc(title: string, body: string, data: Record<string, string>, now: number) {
  return {
    title,
    body,
    category: data.category ?? "GENERAL",
    targetTab: data.targetTab ?? null,
    bookingId: data.bookingId ?? null,
    spaceId: data.spaceId ?? null,
    createdAt: now,
    expireAt: now + NOTIFICATION_TTL_MS,
    // Firestore TTL deletes only on a Timestamp field; `expireAt` is epoch millis (the app compares it as a number), so
    // the policy on notifications.ttlAt (Maintenance `ttl`) clears expired items without the hourly prune job.
    ttlAt: Timestamp.fromMillis(now + NOTIFICATION_TTL_MS),
    read: false,
  };
}

/**
 * Sends a real FCM push to [uid]'s device, reading the token
 * ProSpaceMessagingService.onNewToken (client) persisted to
 * user_profiles/{uid}.fcmToken. Silently no-ops if the user has no token on file
 * (never signed in on a device with push configured, or hasn't opened the app
 * since this feature shipped) — this must never throw and break the write that
 * triggered it (booking creation/acceptance/rejection still has to succeed even
 * if the push itself can't be delivered).
 *
 * [data] is delivered as a data-only payload (not `notification`) so the client's
 * own FirebaseMessagingService.onMessageReceived always fires — including while
 * the app is foregrounded — and decides how to render it (matches the existing
 * category/title/body/targetTab/bookingId contract that service already parses).
 */
/**
 * The FCM message for one device. Android reads the data-only payload in ProHostMessagingService (unchanged); iOS needs
 * an APNs alert to show anything, and gets the same data keys (targetTab, bookingId, spaceId, notificationId) for the tap.
 */
export function fcmMessage(
  token: string,
  title: string,
  body: string,
  data: Record<string, string>,
  notificationId?: string,
  announcement = false
) {
  const category = data.category || "GENERAL";
  // A push older than the in-app copy (48 h) is no longer worth showing; FCM and APNs drop it instead of delivering late.
  const ttlSeconds = Math.floor(NOTIFICATION_TTL_MS / 1000);
  // An announcement never appears on an iPhone's screen: App Store Review Guideline 4.5.4 wants an opt-in inside the app before
  // a push that promotes something, and the app has none. Without an alert iOS shows nothing; the copy waits behind the bell.
  const apns: { headers: Record<string, string>; payload: { aps: Record<string, unknown> } } = announcement
    ? { headers: { "apns-priority": "5" }, payload: { aps: { "content-available": 1 } } }
    : {
      headers: {
        "apns-priority": "10",
        "apns-expiration": String(Math.floor(Date.now() / 1000) + ttlSeconds),
        ...(notificationId ? { "apns-collapse-id": notificationId.slice(0, 64) } : {}),
      },
      // thread-id groups alerts of one kind (bookings, billing…) in Notification Centre, like Android's channels.
      payload: { aps: { alert: { title, body }, sound: "default", "thread-id": category } },
    };
  return {
    token,
    data: { title, body, ...data, ...(notificationId ? { notificationId } : {}) },
    android: { priority: announcement ? "normal" as const : "high" as const, ttl: NOTIFICATION_TTL_MS },
    apns,
  };
}

/** Every device token on a profile: the per-device list plus the legacy single field, de-duplicated, newest last, at most 10. */
export function deviceTokens(profile: { fcmToken?: unknown; fcmTokens?: unknown } | undefined): string[] {
  const list = Array.isArray(profile?.fcmTokens) ? (profile!.fcmTokens as unknown[]) : [];
  const all = [...list, profile?.fcmToken].filter((t): t is string => typeof t === "string" && t.length > 0);
  return [...new Set(all)].slice(-10);
}

const STALE_TOKEN_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

/** A send error that means the token itself is dead. invalid-argument counts only when it names the token (it can also
 * mean a bad payload, which must never wipe a member's devices). */
export function isDeadTokenError(err: { code?: unknown; message?: unknown } | undefined): boolean {
  const code = String(err?.code ?? "");
  if (STALE_TOKEN_CODES.has(code)) return true;
  return code === "messaging/invalid-argument" && /registration token/i.test(String(err?.message ?? ""));
}

/** The stored token list after a send: dead tokens dropped, de-duplicated, only the newest 10 kept. */
export function prunedTokenList(stored: unknown, dead: string[]): string[] {
  const list = Array.isArray(stored) ? stored.filter((t): t is string => typeof t === "string" && t.length > 0) : [];
  return [...new Set(list.filter((t) => !dead.includes(t)))].slice(-10);
}

export async function sendPushToUser(
  uid: string,
  titleText: PushText,
  bodyText: PushText,
  data: Record<string, string> = {},
  /** [announcement]: news about ProHost, not about the person's own bookings, places or plan (see [fcmMessage]). */
  options: { announcement?: boolean } = {}
): Promise<void> {
  try {
    const db = getFirestore();
    const profileRef = db.collection("user_profiles").doc(uid);
    const profileSnap = await profileRef.get();
    if (!profileSnap.exists) return; // a deleted account: no inbox, no push
    // Turned off in the app (Profile > Notifications): no push and no copy behind the bell. Only for news, never for their own bookings or plan.
    if (options.announcement && profileSnap.data()?.announcementsOff === true) return;
    // The in-app copy and the device push are in the person's app language.
    const lang = pushLanguage(profileSnap.data());
    const title = pushText(titleText, lang);
    const body = pushText(bodyText, lang);

    // In-app notification centre: every push is kept for 48 h (the Firestore TTL
    // policy on ttlAt deletes it afterwards), whether or not a device can receive it right now.
    let notificationId: string | undefined;
    try {
      const ref = profileRef.collection(NOTIFICATIONS).doc();
      await ref.set(notificationDoc(title, body, data, Date.now()));
      notificationId = ref.id;
    } catch (e) {
      logger.warn(`sendPushToUser: couldn't store the notification for ${uid}: ${(e as Error).message}`);
    }

    // Every signed-in device (a member with an Android phone and an iPhone gets the push on both).
    const tokens = deviceTokens(profileSnap.data());
    if (tokens.length === 0) {
      logger.info(`sendPushToUser: no device token on file for ${uid}, stored in-app only`);
      return;
    }

    const results = await Promise.allSettled(tokens.map((t) => getMessaging().send(fcmMessage(t, title, body, data, notificationId, options.announcement))));
    const stale = tokens.filter((_, i) => {
      const r = results[i];
      return r.status === "rejected" && isDeadTokenError(r.reason as { code?: string; message?: string });
    });
    const storedCount = Array.isArray(profileSnap.data()?.fcmTokens) ? (profileSnap.data()!.fcmTokens as unknown[]).length : 0;
    if (stale.length > 0 || storedCount > 10) {
      // An uninstalled app or a rotated token: forget it so future pushes don't keep failing; also keep the stored list to
      // the newest 10 (older ones were never sent to, so they could never be found dead and cleaned).
      await db.runTransaction(async (tx) => {
        const current = (await tx.get(profileRef)).data();
        const update: Record<string, unknown> = { fcmTokens: prunedTokenList(current?.fcmTokens, stale) };
        if (typeof current?.fcmToken === "string" && stale.includes(current.fcmToken)) update.fcmToken = FieldValue.delete();
        tx.update(profileRef, update);
      });
      logger.info(`sendPushToUser: removed ${stale.length} stale device token(s) for ${uid}`);
    }
    const failed = results.filter((r, i) => r.status === "rejected" && !stale.includes(tokens[i]));
    if (failed.length > 0 && failed.length + stale.length === tokens.length) {
      throw (failed[0] as PromiseRejectedResult).reason;
    }
  } catch (e) {
    logger.error(`sendPushToUser failed for ${uid}: ${(e as Error).message}`);
    await noteCaught("push", e);
  }
}

/**
 * Broadcasts a push to every ADMIN account with an fcmToken on file — for
 * events an Admin needs to act on (e.g. a new listing-verification request)
 * that aren't scoped to any single user the way sendPushToUser's are. Reuses
 * the same data-only payload contract; failures for one admin never block
 * delivery to the rest.
 */
export async function sendPushToAdmins(
  title: PushText,
  body: PushText,
  data: Record<string, string> = {}
): Promise<void> {
  try {
    const db = getFirestore();
    const adminsSnap = await db.collection("user_profiles").where("role", "==", "ADMIN").get();
    await Promise.all(adminsSnap.docs.map((doc) => sendPushToUser(doc.id, title, body, data)));
  } catch (e) {
    logger.error(`sendPushToAdmins failed: ${(e as Error).message}`);
  }
}
