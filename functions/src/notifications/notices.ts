/**
 * Automatic notices (rules and words: noticeRules.ts). An hourly job, by day only. Everything is off until `app_config/notices` switches
 * it on, one by one: `{ on: { request_waiting: <since millis>, … } }` (Maintenance `notices`; the owner's yes for each).
 *
 * Once only: `notice_log/{key}` is created before the send, so a second run, a retry or two instances can't send it again (a crash in
 * between loses that one notice rather than doubling it). Server-only collection; the person's rows go with the account.
 */
import { onSchedule } from "firebase-functions/v2/scheduler";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";
import { ONE_INSTANCE } from "../lib/eventAge";
import { sendPushToUser } from "../lib/push";
import { isPublicListing } from "../website/sitemapXml";
import {
  announcements, ANNOUNCEMENTS, beirut, Booking, bookingTomorrow, DAY, isDaytime, leaseEnding, Listing, newPlace, Notice, NoticeKind,
  Profile, REMINDERS, requestWaiting, unfinishedListing,
} from "./noticeRules";

export const NOTICE_LOG = "notice_log";
export const NOTICE_PLACES = "notice_places";
const CONFIG = "app_config/notices";
/**
 * The ones that read every place or profile run once a day, each at its own hour, so a person never gets two together. The reminders about
 * bookings are looked at every hour.
 */
export const HOUR_OF: Partial<Record<NoticeKind, number>> = { new_place: 11, unfinished_listing: 12, publish_place: 13, incentive_program: 17 };
/** Longer than any window here, so an old row is never needed to know that something was sent. */
const LOG_DAYS = 90;

export type Switches = Partial<Record<NoticeKind, number>>;

/** What is switched on, and since when. Unknown names and values are ignored: off is the answer to any doubt. */
export function switchesOf(config: { on?: unknown } | undefined): Switches {
  const on = (config?.on ?? {}) as Record<string, unknown>;
  const out: Switches = {};
  for (const k of [...REMINDERS, ...ANNOUNCEMENTS]) if (typeof on[k] === "number" && (on[k] as number) > 0) out[k] = on[k] as number;
  return out;
}

const PROFILE_FIELDS = ["role", "isSuspended", "city", "blockedUserIds", "createdAtMillis", "ownerPackageId", "ownerPackageExpiryMillis",
  "listingStartedAt", "noticeLevel", "announcementsOff"];

/**
 * The notices due at [now] for what [on] switches on. Reads only, except the record of which public places it has seen, which a run that
 * only counts ([preview]) leaves alone.
 */
export async function dueNotices(db: Firestore, on: Switches, now: number, preview = false): Promise<Notice[]> {
  const { hour } = beirut(now);
  const has = (k: NoticeKind) => on[k] !== undefined && (preview || HOUR_OF[k] === undefined || HOUR_OF[k] === hour);
  if (!Object.keys(on).some((k) => has(k as NoticeKind))) return [];
  const log = new Map((await db.collection(NOTICE_LOG).where("at", ">=", now - LOG_DAYS * DAY).get()).docs.map((d) => [d.id, d.data()]));
  const sent = (key: string) => log.has(key);
  const needBookings = has("request_waiting") || has("booking_tomorrow") || has("lease_ending");
  const needPeople = has("unfinished_listing") || has("new_place") || has("incentive_program") || has("publish_place");

  const bookings: Booking[] = needBookings
    ? (await db.collection("booking_requests").where("status", "in", ["PENDING", "ACCEPTED"]).get()).docs.map((d) => ({ ...(d.data() as Booking), id: d.id }))
    : [];
  const listings: Listing[] = needPeople
    ? (await db.collection("workspace_listings")
      .select("ownerId", "title", "status", "updatedAt", "createdAtMillis", "publishBlockedReasons", "preparedByAgent", "city", "cityEn", "isOwnerSuspended", "isOwnerPackageLapsed", "isDemo")
      .get()).docs.map((d) => ({ ...(d.data() as Listing), id: d.id }))
    : [];
  const profiles = new Map<string, Profile>(needPeople
    ? (await db.collection("user_profiles").select(...PROFILE_FIELDS).get()).docs.map((d) => [d.id, { ...(d.data() as Profile), id: d.id }])
    : []);
  const isPublic = (l: Listing) => isPublicListing(l as unknown as Record<string, unknown>);

  const out: Notice[] = [];
  if (has("request_waiting")) out.push(...requestWaiting(bookings, now, sent));
  if (has("booking_tomorrow")) out.push(...bookingTomorrow(bookings, now, sent));
  if (has("lease_ending")) out.push(...leaseEnding(bookings, now, sent));
  if (has("unfinished_listing")) {
    const made = new Map<string, number>();
    for (const l of listings) if (l.ownerId) made.set(l.ownerId, Math.max(made.get(l.ownerId) ?? 0, l.createdAtMillis ?? 0));
    out.push(...unfinishedListing(listings, profiles, (uid) => made.get(uid) ?? 0, now, sent));
  }
  if (has("new_place")) {
    // `notice_places/{id}`: when a place was first seen in Explore. The first run only takes note: what is public that day isn't new.
    const known = new Map((await db.collection(NOTICE_PLACES).get()).docs.map((d) => [d.id, Number(d.data().seenAt) || 0]));
    const first = known.size === 0;
    const places = listings.filter(isPublic);
    const unseen = places.filter((l) => !known.has(l.id));
    for (const l of unseen) known.set(l.id, first ? 0 : now);
    if (!preview && unseen.length) {
      const w = db.bulkWriter();
      for (const l of unseen) void w.set(db.collection(NOTICE_PLACES).doc(l.id), { seenAt: known.get(l.id)! });
      await w.close();
    }
    const last = new Map<string, number>();
    for (const row of log.values()) if (row.kind === "new_place") last.set(row.uid, Math.max(last.get(row.uid) ?? 0, Number(row.at) || 0));
    const fresh = places.map((l) => ({ ...l, seenAt: known.get(l.id) ?? 0 })).filter((l) => now - l.seenAt <= 7 * DAY);
    out.push(...newPlace(fresh, profiles, (uid) => last.get(uid) ?? 0, now));
  }
  if (has("incentive_program")) {
    // Never for a program that takes no requests (its card is hidden then), nor for who already asked.
    const open = (await db.doc("app_config/incentive_program").get()).data()?.open !== false;
    const asked = new Set((await db.collection("incentive_requests").select().get()).docs.map((d) => d.id));
    if (open) out.push(...announcements("incentive_program", on.incentive_program!, profiles, (uid) => asked.has(uid), now, sent));
  }
  if (has("publish_place")) {
    const live = new Set(listings.filter(isPublic).map((l) => l.ownerId));
    out.push(...announcements("publish_place", on.publish_place!, profiles, (uid) => live.has(uid), now, sent));
  }
  return out;
}

const ALREADY_EXISTS = 6;

/** Sends one notice unless its key is taken. True when it went out. */
async function sendOnce(db: Firestore, n: Notice, now: number): Promise<boolean> {
  const row = (key: string) => db.collection(NOTICE_LOG).doc(key).create({ kind: n.kind, uid: n.uid, at: now });
  try {
    await row(n.key);
  } catch (e) {
    if ((e as { code?: number }).code === ALREADY_EXISTS) return false;
    throw e;
  }
  for (const key of n.also ?? []) await row(key).catch(() => undefined);
  await sendPushToUser(n.uid, n.title, n.body, n.data, { announcement: n.announcement });
  return true;
}

export async function runNotices(db: Firestore, now: number): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  if (!isDaytime(now)) return counts;
  const on = switchesOf((await db.doc(CONFIG).get()).data());
  if (Object.keys(on).length === 0) return counts;
  for (const n of await dueNotices(db, on, now)) {
    if (await sendOnce(db, n, now)) counts[n.kind] = (counts[n.kind] ?? 0) + 1;
  }
  return counts;
}

export const sendNotices = onSchedule(
  { ...runAs("triggers"), ...ONE_INSTANCE, schedule: "0 9-19 * * *", timeZone: "Asia/Beirut", timeoutSeconds: 540 },
  async () => { logger.info("notices_sent", await runNotices(getFirestore(), Date.now())); }
);
