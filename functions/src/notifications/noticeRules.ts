/**
 * Who gets an automatic notice, and its words (owner, 1 Jan 2027, on a call: "all of them" to five reminders, plus two announcements).
 * Pure and unit-tested (noticeRules.test.ts); notices.ts reads the data and sends.
 *
 * Every notice goes once. Each has a window after the moment it falls due, so switching the job on (or a day without it) never brings
 * up old cases. Words: the app's own vocabulary; announcements name no price, discount or rate.
 */
import { addDays, bookingTerm, TermFields } from "../bookings/bookingTerms";
import { isStalePending } from "../bookings/expireStaleRequests";
import { arabicDays, Localized, tr } from "../lib/push";

export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

/** The notices as `app_config/notices.on` names them; a notice whose name isn't there is never sent. */
export const REMINDERS = ["request_waiting", "booking_tomorrow", "lease_ending", "unfinished_listing", "new_place"] as const;
export const ANNOUNCEMENTS = ["incentive_program", "publish_place"] as const;
export type NoticeKind = (typeof REMINDERS)[number] | (typeof ANNOUNCEMENTS)[number];

/** Nothing is sent at night: from 9:00 until 20:00 in Beirut (the profiles hold no time zone). */
export const FIRST_HOUR = 9;
export const LAST_HOUR = 19;

/** The date (yyyy-MM-dd) and hour in Beirut. */
export function beirut(now: number): { day: string; hour: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
export const isDaytime = (now: number): boolean => { const { hour } = beirut(now); return hour >= FIRST_HOUR && hour <= LAST_HOUR; };

export interface Booking extends TermFields {
  id: string;
  status?: string;
  createdAt?: number;
  ownerId?: string;
  practitionerId?: string;
  practitionerName?: string;
  spaceId?: string;
  spaceTitle?: string;
  subdivisionId?: string | null;
  bookedSlots?: Array<{ date?: string }>;
}
export interface Listing {
  id: string;
  ownerId?: string;
  title?: string;
  status?: string;
  updatedAt?: number;
  createdAtMillis?: number;
  publishBlockedReasons?: unknown[];
  /** A sales agent's draft: the host has its own banner for it and filled nothing in. */
  preparedByAgent?: unknown;
  city?: string;
  cityEn?: string;
}
export interface Profile {
  id: string;
  role?: string;
  isSuspended?: boolean;
  city?: string;
  blockedUserIds?: string[];
  createdAtMillis?: number;
  ownerPackageId?: string | null;
  ownerPackageExpiryMillis?: number | null;
  listingStartedAt?: number;
  noticeLevel?: number;
  /** Profile > Notifications in the app: no news about ProHost. */
  announcementsOff?: boolean;
}
export interface Notice {
  /** Names the send: the same key is never sent twice. */
  key: string;
  kind: NoticeKind;
  uid: string;
  title: Localized;
  body: Localized;
  data: Record<string, string>;
  announcement?: boolean;
  /** Cases this one message covers too; marked with it. */
  also?: string[];
}

const fallsDue = (due: number, windowMs: number, now: number): boolean => due <= now && now - due <= windowMs;
const WINDOW = 4 * DAY;

/** 1. A request the host hasn't answered for a day. One message per host and run, whatever the number of requests. */
export function requestWaiting(bookings: Booking[], now: number, sent: (key: string) => boolean): Notice[] {
  const today = beirut(now).day;
  const byHost = new Map<string, Booking[]>();
  for (const b of bookings) {
    if (b.status !== "PENDING" || !b.ownerId || !b.createdAt) continue;
    if (!fallsDue(b.createdAt + DAY, WINDOW, now) || isStalePending(b, today) || sent(`request_waiting_${b.id}`)) continue;
    byHost.set(b.ownerId, [...(byHost.get(b.ownerId) ?? []), b]);
  }
  return [...byHost].map(([uid, list]) => {
    const [first, ...rest] = list.sort((a, b) => a.createdAt! - b.createdAt!);
    const place = first.spaceTitle;
    return {
      key: `request_waiting_${first.id}`, also: rest.map((b) => `request_waiting_${b.id}`), kind: "request_waiting", uid,
      title: rest.length ? tr("Booking requests are waiting", "طلبات حجز تنتظر ردّك") : tr("A booking request is waiting", "طلب حجز ينتظر ردّك"),
      body: rest.length
        ? tr(`${list.length} booking requests are waiting for your answer. Accept or decline them in Requests.`,
          "لديك أكثر من طلب حجز ينتظر ردّك. اقبلها أو ارفضها من صفحة الطلبات.")
        : tr(`A booking request${place ? ` for "${place}"` : ""} is waiting for your answer. Accept or decline it in Requests.`,
          `طلب حجز${place ? ` «${place}»` : ""} ينتظر ردّك. اقبله أو ارفضه من صفحة الطلبات.`),
      data: { category: "BOOKING_REQUEST", targetTab: "owner_requests", bookingId: first.id },
    };
  });
}

/** The first day a booking is used: its first dated slot, else the start of its term. */
export function firstDay(b: Booking): string | null {
  const dates = (b.bookedSlots ?? []).map((s) => s.date).filter((d): d is string => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "")).sort();
  return dates[0] ?? bookingTerm(b)?.start ?? null;
}

/** 2. An accepted booking that starts tomorrow: the professional and the host, once each (a weekly booking only before its first day). */
export function bookingTomorrow(bookings: Booking[], now: number, sent: (key: string) => boolean): Notice[] {
  const tomorrow = addDays(beirut(now).day, 1);
  const out: Notice[] = [];
  for (const b of bookings) {
    if (b.status !== "ACCEPTED" || firstDay(b) !== tomorrow) continue;
    const place = b.spaceTitle;
    const title = tr("Your booking is tomorrow", "حجزك غدًا");
    if (b.practitionerId && !sent(`booking_tomorrow_${b.id}_professional`)) {
      out.push({
        key: `booking_tomorrow_${b.id}_professional`, kind: "booking_tomorrow", uid: b.practitionerId, title,
        body: tr(`Reminder: your booking${place ? ` at "${place}"` : ""} starts tomorrow.`, `تذكير: يبدأ حجزك${place ? ` في «${place}»` : ""} غدًا.`),
        data: { category: "BOOKING_UPDATE", targetTab: "pro_rentals", bookingId: b.id },
      });
    }
    if (b.ownerId && !sent(`booking_tomorrow_${b.id}_host`)) {
      const who = b.practitionerName;
      out.push({
        key: `booking_tomorrow_${b.id}_host`, kind: "booking_tomorrow", uid: b.ownerId, title: tr("A booking starts tomorrow", "حجز يبدأ غدًا"),
        body: tr(`Reminder: ${who ? `${who}'s` : "a"} booking${place ? ` at "${place}"` : ""} starts tomorrow.`,
          `تذكير: يبدأ غدًا حجز ${who ?? "أخصائي"}${place ? ` في «${place}»` : ""}.`),
        data: { category: "BOOKING_UPDATE", targetTab: "owner_progress", bookingId: b.id },
      });
    }
  }
  return out;
}

/** 3. A rental by the month in its last week, unless the professional has already asked for, or has, a longer one in the same room. */
export function leaseEnding(bookings: Booking[], now: number, sent: (key: string) => boolean): Notice[] {
  const today = beirut(now).day;
  const out: Notice[] = [];
  for (const b of bookings) {
    if (b.status !== "ACCEPTED" || !b.practitionerId || (b.bookedSlots ?? []).length || (b.selectedCalendarDates ?? []).length) continue;
    const term = bookingTerm(b);
    if (!term || sent(`lease_ending_${b.id}`)) continue;
    const left = Math.round((Date.parse(term.end) - Date.parse(today)) / DAY);
    if (left < 1 || left > 7) continue;
    const goesOn = bookings.some((o) => o.id !== b.id && (o.status === "ACCEPTED" || o.status === "PENDING") &&
      o.practitionerId === b.practitionerId && o.spaceId === b.spaceId && (o.subdivisionId || null) === (b.subdivisionId || null) &&
      (bookingTerm(o)?.end ?? "") > term.end);
    if (goesOn) continue;
    const place = b.spaceTitle;
    out.push({
      key: `lease_ending_${b.id}`, kind: "lease_ending", uid: b.practitionerId, title: tr("Your rental is ending", "إيجارك ينتهي قريبًا"),
      body: tr(`Your rental${place ? ` at "${place}"` : ""} ends in ${left} day${left === 1 ? "" : "s"}. To stay longer, ask to extend it from My Rentals.`,
        `ينتهي إيجارك${place ? ` في «${place}»` : ""} خلال ${arabicDays(left)}. إذا أردت البقاء، اطلب التمديد من «إيجاراتي».`),
      data: { category: "BOOKING_UPDATE", targetTab: "pro_rentals", bookingId: b.id },
    });
  }
  return out;
}

const isLiveHost = (p: Profile | undefined): boolean => !!p && p.role === "PRO_HOST" && p.isSuspended !== true;

/**
 * 4. A host who started adding a place and stopped, three days after the last change. Two ways to know: a draft (the wizard saves one
 * 3 seconds after a name or an address is there), and, for who left before that, `listingStartedAt`, which the app writes when the
 * empty wizard opens. A place the server itself moved back to Drafts is left out: its host was told why then.
 */
export function unfinishedListing(
  drafts: Listing[], profiles: Map<string, Profile>, lastPlaceMade: (uid: string) => number, now: number, sent: (key: string) => boolean
): Notice[] {
  const byHost = new Map<string, Listing[]>();
  for (const l of drafts) {
    if (l.status !== "DRAFT" || !l.ownerId || !isLiveHost(profiles.get(l.ownerId)) || (l.publishBlockedReasons ?? []).length || l.preparedByAgent) continue;
    if (!fallsDue((l.updatedAt ?? 0) + 3 * DAY, WINDOW, now) || sent(`unfinished_listing_${l.id}`)) continue;
    byHost.set(l.ownerId, [...(byHost.get(l.ownerId) ?? []), l]);
  }
  const out: Notice[] = [...byHost].map(([uid, list]) => {
    const [first, ...rest] = list.sort((a, b) => b.updatedAt! - a.updatedAt!);
    return {
      key: `unfinished_listing_${first.id}`, also: rest.map((l) => `unfinished_listing_${l.id}`), kind: "unfinished_listing", uid,
      title: tr("Your place isn't published yet", "مكانك لم يُنشر بعد"),
      body: tr(`What you filled in${first.title ? ` for "${first.title}"` : ""} is saved. Finish it and publish it whenever you like.`,
        `ما أدخلته${first.title ? ` عن «${first.title}»` : ""} محفوظ. أكمله وانشره متى شئت.`),
      data: { category: "LISTING_REMINDER", targetTab: "manage_listings" },
    };
  });
  for (const p of profiles.values()) {
    const started = p.listingStartedAt ?? 0;
    if (!started || !isLiveHost(p) || byHost.has(p.id) || !fallsDue(started + 3 * DAY, WINDOW, now)) continue;
    if (lastPlaceMade(p.id) >= started - HOUR || sent(`unfinished_start_${p.id}_${started}`)) continue;
    out.push({
      key: `unfinished_start_${p.id}_${started}`, kind: "unfinished_listing", uid: p.id, title: tr("Your place isn't published yet", "مكانك لم يُنشر بعد"),
      body: tr("You started adding a place. You can finish it and publish it whenever you like.", "بدأت بإضافة مكانك ولم تكمله. يمكنك إكماله ونشره متى شئت."),
      data: { category: "LISTING_REMINDER", targetTab: "add_listing" },
    });
  }
  return out;
}

const sameCity = (a: string | undefined, b: string | undefined): boolean => {
  const n = (s: string | undefined) => (s ?? "").normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u0652]/g, "").replace(/[أإآ]/g, "ا").trim().toLowerCase();
  return n(a) !== "" && n(a) === n(b);
};

/**
 * An app that knows the pages the announcements open, and has the switch that turns them off (`noticeLevel`, written by the app since
 * Android 1.0.64 / iPhone 1.0.8).
 */
export const NOTICE_LEVEL = 1;
const takesNews = (p: Profile): boolean => p.isSuspended !== true && p.announcementsOff !== true && (p.noticeLevel ?? 0) >= NOTICE_LEVEL;

/**
 * 5. Places that are new in Explore in a professional's city, once a week at most. [places]: public listings first seen in the last
 * 7 days, with the time; [last]: when this person last got this notice. Never their own place, nor one of a host either side blocked.
 */
export function newPlace(
  places: Array<Listing & { seenAt: number }>, profiles: Map<string, Profile>, last: (uid: string) => number, now: number
): Notice[] {
  const out: Notice[] = [];
  for (const p of profiles.values()) {
    if (p.role !== "SPECIALIST" || !takesNews(p) || !p.city || now - last(p.id) < 7 * DAY) continue;
    const mine = places.filter((l) => l.seenAt > last(p.id) && l.ownerId !== p.id && (sameCity(l.city, p.city) || sameCity(l.cityEn, p.city)) &&
      !(p.blockedUserIds ?? []).includes(l.ownerId ?? "") && !(profiles.get(l.ownerId ?? "")?.blockedUserIds ?? []).includes(p.id));
    if (mine.length === 0) continue;
    const one = mine.length === 1 ? mine[0] : null;
    out.push({
      key: `new_place_${p.id}_${now}`, kind: "new_place", uid: p.id, announcement: true,
      title: one ? tr("A new place in your city", "مكان جديد في مدينتك") : tr("New places in your city", "أماكن جديدة في مدينتك"),
      body: one ? tr(`"${one.title || "A new place"}" is now in Explore.`, `«${one.title || "مكان جديد"}» أصبح في صفحة الاستكشاف.`)
        : tr(`${mine.length} new places are now in Explore.`, "تجدها الآن في صفحة الاستكشاف."),
      data: { category: "NEW_PLACE", targetTab: "search_map", ...(one ? { spaceId: one.id } : {}) },
    });
  }
  return out;
}

export const ANNOUNCEMENT_DAYS = 60;

/**
 * The two announcements. Each reaches a person once they use an app that can open its page, so nobody gets a button that does nothing,
 * and only accounts that existed when it was switched on ([since]), for 60 days.
 * - incentive_program: every professional and host who hasn't asked to join yet.
 * - publish_place: hosts with a running plan and no published place.
 */
export function announcements(
  kind: (typeof ANNOUNCEMENTS)[number], since: number, profiles: Map<string, Profile>, skip: (uid: string) => boolean, now: number, sent: (key: string) => boolean
): Notice[] {
  if (!(since > 0) || now < since || now - since > ANNOUNCEMENT_DAYS * DAY) return [];
  const out: Notice[] = [];
  for (const p of profiles.values()) {
    if ((p.role !== "SPECIALIST" && p.role !== "PRO_HOST") || !takesNews(p)) continue;
    if ((p.createdAtMillis ?? 0) > since || sent(`${kind}_${p.id}`) || skip(p.id)) continue;
    const base = { key: `${kind}_${p.id}`, kind, uid: p.id, announcement: true };
    if (kind === "incentive_program") {
      out.push({
        ...base, title: tr("Share ProHost and benefit", "شارك ProHost واستفد"),
        body: tr("Share ProHost with people you know, with your own code, and benefit from every new subscriber. Ask to join from the app.",
          "شارك ProHost مع معارفك بكودك الخاص، واستفد من كل مشترك جديد. قدّم طلبك من التطبيق."),
        data: { category: "ANNOUNCEMENT", targetTab: "incentive_program" },
      });
    } else {
      const planRuns = !!p.ownerPackageId && (!p.ownerPackageExpiryMillis || p.ownerPackageExpiryMillis > now);
      if (p.role !== "PRO_HOST" || !planRuns) continue;
      out.push({
        ...base, title: tr("Publish your place", "انشر مكانك"),
        body: tr("Add your place now. Once it's published, everyone looking in Explore sees it.",
          "أضف مكانك الآن. بعد نشره، يظهر لكل من يبحث في صفحة الاستكشاف."),
        data: { category: "ANNOUNCEMENT", targetTab: "add_listing" },
      });
    }
  }
  return out;
}
