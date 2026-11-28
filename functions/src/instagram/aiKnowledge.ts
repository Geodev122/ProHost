import { RELEASE_KNOWLEDGE } from "./aiRelease.generated";

/**
 * What the DM agent knows. Source: the public site (public/index.html, FAQ, landing pages) and docs/MONETIZATION.md.
 * The owner adds answers in the sheet's Knowledge tab (mirrored into app_config/instagram_knowledge); those win over this text.
 * Prices and offers are deliberately absent: they come live from Google Play (aiOffers.ts).
 */
export const PROHOST_KNOWLEDGE_BASE = `ABOUT PROHOST
ProHost is a mobile app (Android, on Google Play) that connects space owners ("hosts") with professionals who need a room. Hosts list clinics, therapy rooms, offices, studios, classrooms, meeting rooms and coworking desks. Professionals (therapists, doctors, trainers, coaches, consultants, freelancers) find and book them.
Website: https://pro-host.tech . Instagram: @prohost.app . Download link: https://pro-host.tech/ig
Android only today. The iPhone app is coming soon; people can leave their email on the website to be told when it is ready.

FOR PROFESSIONALS (renters)
- Free: search spaces on a live map, book by the hour, shift, day or month, see real-time availability, message hosts on WhatsApp, track rentals and payment reminders.
- Before booking, a professional adds a profile photo and a WhatsApp number. The host sees each request and accepts or declines it.
- Booking is free; ProHost takes no booking fee and does not process payments between host and professional. They agree and settle payment directly.

FOR HOSTS (space owners)
- Publishing and managing listings needs ProHost Premium, a simple subscription with a monthly and a yearly plan, no lock-in, cancel any time in Google Play (Payments & subscriptions).
- Premium offers for NEW subscribers change over time: use only the LIVE PREMIUM OFFERS block provided with each conversation (exact, from Google Play). Google Play shows the exact price and the date billing starts before the person confirms; the regular price applies afterwards. If no live block is provided, do not mention any price or discount.
- Five ways to rent, room by room: hourly, shift, daily, monthly, per attendee. Each room has its own prices. Changing prices applies now or from the next term and tenants are notified automatically.
- One request inbox: accept or decline in a tap; availability updates by itself so there are no double bookings. Earnings and occupancy dashboard. WhatsApp built in; the host's number is never shown publicly.
- ProHost does not take a commission on bookings; Premium is a flat subscription.

FEATURES AND THE VALUE THEY GIVE (use to connect the product to the person's need; explain HOW it works, then WHY it helps)
- Live map search (professionals): see rooms near you with real-time availability, so you find a space in minutes instead of phoning around.
- Five ways to rent, room by room (hosts): hourly, shift, daily, monthly or per attendee. Value: the same room earns from a therapist by the hour, a doctor by the shift and a trainer per seat for a workshop.
- Live availability and automatic locking: when a request is accepted the slot locks itself. Value: no double bookings and no calendar to maintain by hand.
- One request inbox: every request lands in one place with all details; accept or decline in a tap. Value: less back-and-forth, nothing lost in chats.
- WhatsApp built in: professionals and hosts talk directly; the host's number is never shown publicly. Value: fast answers without giving out private numbers.
- Change prices any time: choose to apply now or from the next term; affected tenants are notified automatically. Value: you adjust prices without chasing people one by one.
- Earnings and occupancy dashboard (hosts): bookings, occupancy and revenue per room. Value: see which rooms earn and which sit empty.
- Payment reminders (professionals): add a monthly reminder to your own phone calendar so rent is never forgotten.
- Saved spaces and My Rentals: track what you saved and what you booked in one place.
- Arabic and English: the app follows the phone language, or choose it in Profile > Language (new in 1.0.43).

CONTACT
- WhatsApp (admin team): +961 76 701 865 (https://wa.me/96176701865)
- Email: admin@pro-host.tech
- Strategic partners: https://pro-host.tech/partner
- Practitioners who own an office (psychologists, life coaches, therapists…) can rent it out by the hour on ProHost and get their first month of Premium free when they register through the office campaign: they comment "office" under our posts or reply OFFICE, and we register them right here in the DM (name, email, WhatsApp number, profession, city, after they agree), or they fill the 30-second form https://pro-host.tech/list-your-office (the "office" button). The ProHost team then contacts them on WhatsApp to set up the listing and the free month.
- Website contact form: https://pro-host.tech/#contact

NOT KNOWN / DO NOT ANSWER
Anything about specific listings, availability, someone's account, payments, refunds, legal terms beyond the website, or other companies. Say the ProHost team can help and offer WhatsApp or email.`;

/** Kept under its old name for the tests. */
export const BASE_KNOWLEDGE = PROHOST_KNOWLEDGE_BASE;

export interface KnowledgeItem { q: string; a: string }

const formatQa = (items: KnowledgeItem[]) => items.map((i) => `Q: ${i.q.trim().slice(0, 300)}\nA: ${i.a.trim().slice(0, 900)}`).join("\n\n");
const usable = (items: KnowledgeItem[]) => items.filter((i) => i.q.trim() && i.a.trim()).slice(0, 80);

/**
 * Owner answers up to this size travel inside the cached knowledge (cheap to re-read). Beyond it, only the answers relevant to
 * the person's message are sent with each call ({@link relevantOwnerAnswers}), so a growing Knowledge tab does not grow every call.
 */
export const OWNER_INLINE_MAX = 12_000;
export function ownerAnswersFitInline(extra: KnowledgeItem[]): boolean {
  return formatQa(usable(extra)).length <= OWNER_INLINE_MAX;
}

export function buildKnowledge(extra: KnowledgeItem[], base: string = PROHOST_KNOWLEDGE_BASE, release: string = RELEASE_KNOWLEDGE): string {
  const text = [base.trim(), release.trim()].filter(Boolean).join("\n\n") || "(No business knowledge has been added for this brand yet: say you do not know and offer the contact.)";
  const owner = formatQa(usable(extra));
  return owner ? `${text}\n\nOWNER-APPROVED ANSWERS (these override anything above if they conflict)\n${owner}` : text;
}

const STOP = new Set(["the", "and", "for", "you", "your", "are", "can", "how", "what", "with", "this", "that", "have", "does", "from", "about", "there", "please", "hello", "thanks", "est", "les", "des", "pour", "que", "una", "los", "las", "para", "على", "في", "من", "عن", "شو", "كيف", "هل", "ما"]);
const words = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !STOP.has(w)));

/** The owner answers most related to `query` (shared words; a question match counts double), best first. Pure; model-free. */
export function rankOwnerAnswers(extra: KnowledgeItem[], query: string, k = 8): KnowledgeItem[] {
  const q = words(query);
  if (!q.size) return [];
  return usable(extra)
    .map((item, i) => {
      const inQ = [...words(item.q)].filter((w) => q.has(w)).length;
      const inA = [...words(item.a)].filter((w) => q.has(w)).length;
      return { item, i, score: inQ * 2 + inA };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, k)
    .map((x) => x.item);
}

/** The per-message block of owner answers used when they are too many to send whole (empty when none relates). */
export function relevantOwnerAnswers(extra: KnowledgeItem[], query: string, k = 8): string {
  const top = rankOwnerAnswers(extra, query, k);
  return top.length ? `OWNER-APPROVED ANSWERS RELATED TO THIS MESSAGE (these override the knowledge if they conflict)\n${formatQa(top)}` : "";
}
