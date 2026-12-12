import { compile, norm } from "./text";
import { countrySignals, findPlace, isLebanon } from "./gazetteer";
import { extractContacts } from "./extract";
import {
  AVAILABLE_WORDS, EVENT_WORDS, HALL_WORDS, PROFESSIONAL_SPACE_WORDS, RECRUIT_PATTERN, RENT_WORDS, RESIDENTIAL_WORDS, SEEKING_WORDS,
  SEGMENTS, SHARE_WORDS, SPACE_WORDS, SUBLET_WORDS, TRAINING_WORDS, segmentById,
} from "./signals";

/**
 * Rule-based classification (no AI): what kind of lister this is, whether they are offering a room now, whether it is in
 * Lebanon, and how good a lead it is. Unclear items are flagged `needsJudge` for the Haiku judge (judge.ts).
 */

export type Intent = "offering" | "owner" | "seeking" | "irrelevant";
export type Fit = "High" | "Medium" | "Low";

/** One thing the agent read: an Instagram profile, a post, a Facebook Page or a search result. */
export interface Observation {
  source: "ig_profile" | "ig_post" | "fb_page" | "web" | "site";
  name?: string;
  username?: string;
  bio?: string;
  category?: string;
  caption?: string;
  website?: string;
  /** ISO time the post or snippet was published, when known. */
  postedAt?: string;
  /** Contacts that came as structured fields (Facebook Page phone/emails). */
  phones?: string[];
  emails?: string[];
  city?: string;
  country?: string;
  /** Public profile or page link (instagram.com/x, facebook.com/x). */
  profileUrl?: string;
}

export interface Classification {
  intent: Intent;
  segment: number | null;
  lebanon: boolean | null;
  fresh: boolean | null;
  fit: Fit | null;
  city: string;
  phones: string[];
  emails: string[];
  website: string;
  instagram: string[];
  mentions: string[];
  offerHits: string[];
  identityHits: string[];
  reasons: string[];
  needsJudge: boolean;
}

export const FRESH_DAYS = 120;

const rentW = compile(RENT_WORDS);
const spaceW = compile(SPACE_WORDS);
const proSpaceW = compile(PROFESSIONAL_SPACE_WORDS);
const shareW = compile(SHARE_WORDS);
const subletW = compile(SUBLET_WORDS);
const seekW = compile(SEEKING_WORDS);
const availW = compile(AVAILABLE_WORDS);
const residentialW = compile(RESIDENTIAL_WORDS);
const eventW = compile(EVENT_WORDS);
const trainingW = compile(TRAINING_WORDS);
const hallW = compile(HALL_WORDS);
const segW = SEGMENTS.map((s) => ({ id: s.id, identity: compile(s.identity), offers: compile(s.offers) }));

/** Tie-break order: the more specific kind of place wins. */
const SPECIFICITY = [3, 4, 2, 1, 5, 6, 8, 9, 10, 11, 12, 7, 16];

function pickBest(scores: Map<number, number>, min: number): number | null {
  let best: number | null = null;
  let bestScore = 0;
  for (const id of SPECIFICITY) {
    const s = scores.get(id) ?? 0;
    if (s > bestScore) { best = id; bestScore = s; }
  }
  return bestScore >= min ? best : null;
}

const DAY = 86_400_000;

/** Offer phrases any landlord or agency uses; they can't tell segments apart. */
const GENERIC_OFFERS = new Set([...(segmentById(13)?.offers ?? []), ...(segmentById(14)?.offers ?? [])]);

export function classify(o: Observation, nowMs = Date.now()): Classification {
  const profileRaw = [o.name, o.username?.replace(/[._]/g, " "), o.bio, o.category].filter(Boolean).join(" \n ");
  const captionRaw = String(o.caption ?? "");
  const allRaw = [profileRaw, captionRaw, o.website, o.city, o.country].filter(Boolean).join(" \n ");
  const profile = norm(profileRaw);
  const caption = norm(captionRaw);
  const all = norm(allRaw);
  const reasons: string[] = [];

  // Contacts
  const c = extractContacts(allRaw);
  const phones = [...new Set([...(o.phones ?? []).flatMap((p) => extractContacts(p).phones), ...c.phones])];
  const emails = [...new Set([...(o.emails ?? []).map((e) => e.toLowerCase().trim()).filter(Boolean), ...c.emails])];
  const website = o.website || c.website;

  // Segment scores
  const identity = new Map<number, number>();
  const identityHits: string[] = [];
  const offerHits: string[] = [];
  for (const s of segW) {
    const ip = s.identity(profile);
    const ic = s.identity(caption).filter((k) => !ip.includes(k));
    identity.set(s.id, ip.length * 2 + ic.length);
    if (ip.length || ic.length) identityHits.push(...ip, ...ic);
    offerHits.push(...s.offers(all));
  }

  // Intent
  const rent = rentW(all);
  const space = spaceW(all);
  const share = shareW(all);
  const seek = seekW(all);
  const available = availW(all);
  const residential = residentialW(all);
  const recruit = RECRUIT_PATTERN.test(all);
  const professional = proSpaceW(all).length > 0;
  const residentialOnly = residential.length > 0 && !professional;
  const offerSignal = offerHits.length > 0 || ((rent.length > 0 || share.length > 0) && space.length > 0) || (recruit && space.length > 0);
  const bestIdentity = pickBest(identity, 2);

  let intent: Intent;
  if (seek.length && !recruit && !available.length && space.length) {
    intent = "seeking";
    reasons.push(`seeking: ${seek[0]}`);
  } else if (offerSignal && !residentialOnly) {
    intent = "offering";
    reasons.push(`offer: ${(offerHits[0] ?? [rent[0], share[0]].filter(Boolean).join("+")) || "recruiting"}`);
  } else if (bestIdentity !== null) {
    intent = "owner";
  } else {
    intent = "irrelevant";
    if (residentialOnly) reasons.push(`residential: ${residential[0]}`);
  }

  // Segment
  let segment: number | null = null;
  if (intent === "offering") {
    const specific = new Map<number, number>();
    for (const s of segW) {
      if (!SPECIFICITY.includes(s.id)) continue;
      specific.set(s.id, s.offers(all).filter((k) => !GENERIC_OFFERS.has(k)).length * 2);
    }
    if (subletW(all).length && bestIdentity === null) segment = 15;
    else if ((identity.get(13) ?? 0) >= 2 && bestIdentity === null) segment = 13;
    else {
      // "Clinic for rent" alone says nothing about who posts it: identity first, then a segment-specific phrase.
      segment = bestIdentity ?? pickBest(specific, 2);
      if (segment === null) {
        if (hallW(all).length && !professional) segment = eventW(all).length ? 9 : trainingW(all).length ? 10 : 9;
        else segment = 14;
      }
    }
  } else if (intent === "owner") {
    segment = bestIdentity;
  }
  if (segment !== null) {
    const hits = [...new Set(identityHits)].slice(0, 3);
    reasons.push(`segment: ${segmentById(segment)?.label}${hits.length ? ` (${hits.join(", ")})` : ""}`);
  }

  // Country
  const sig = countrySignals(allRaw, [...phones, ...c.foreignPhones]);
  let lebanon = isLebanon(sig);
  if (o.country) {
    const cn = norm(o.country);
    if (cn === "lebanon" || cn === "lb" || cn === "لبنان" || cn === "liban") lebanon = true;
    else if (cn) lebanon = false;
  }
  reasons.push(lebanon === true ? "in Lebanon" : lebanon === false ? `outside Lebanon (${sig.foreignHits.slice(0, 2).join(", ") || o.country})` : "country unknown");

  // Freshness (offers expire after FRESH_DAYS)
  let fresh: boolean | null = null;
  if (o.postedAt) {
    const t = Date.parse(o.postedAt);
    if (Number.isFinite(t)) fresh = nowMs - t <= FRESH_DAYS * DAY;
  }
  if (fresh === false && intent === "offering") reasons.push(`offer older than ${FRESH_DAYS} days`);

  // Fit
  const direct = phones.length > 0 || emails.length > 0;
  const reachable = direct || Boolean(o.profileUrl) || Boolean(o.username);
  const fit = fitFor({ intent, segment, lebanon, fresh, direct, reachable });
  if (fit) reasons.push(direct ? `contact: ${[phones[0], emails[0]].filter(Boolean).join(", ")}` : "no phone or email");

  const city = o.city ? (findPlace(o.city) || o.city) : findPlace(allRaw);

  const needsJudge =
    (intent === "offering" && lebanon === null) ||
    (intent === "owner" && (identity.get(bestIdentity ?? 0) ?? 0) < 4 && lebanon !== false) ||
    (intent === "irrelevant" && !residentialOnly && lebanon !== false && space.length > 0 && (rent.length > 0 || share.length > 0 || seek.length > 0)) ||
    (intent === "seeking" && offerHits.length > 0);

  return {
    intent, segment, lebanon, fresh, fit, city, phones, emails, website,
    instagram: c.instagram, mentions: c.mentions,
    offerHits: [...new Set(offerHits)], identityHits: [...new Set(identityHits)], reasons, needsJudge,
  };
}

/**
 * High = a current offer in Lebanon with a published phone or email. Medium = a current offer reachable through its
 * public profile, or a matching place (owner) with a phone or email. Low = matches but unclear or unreachable.
 * null = not a lead (seeking, irrelevant, outside Lebanon).
 */
export function fitFor(x: { intent: Intent; segment: number | null; lebanon: boolean | null; fresh: boolean | null; direct: boolean; reachable: boolean }): Fit | null {
  if ((x.intent !== "offering" && x.intent !== "owner") || x.lebanon === false || x.segment === null) return null;
  if (x.lebanon === true && x.intent === "offering" && x.fresh !== false && x.direct) return "High";
  if (x.lebanon === true && x.intent === "offering" && x.reachable) return "Medium";
  if (x.lebanon === true && x.intent === "owner" && x.direct && x.segment !== 13) return "Medium";
  return "Low";
}

/** Is this classification worth a sheet row (High/Medium) or only a mention in the digest (Low)? */
export function isSheetWorthy(c: Classification): boolean {
  return c.fit === "High" || c.fit === "Medium";
}
