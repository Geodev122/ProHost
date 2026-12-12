import { createHash } from "crypto";
import { norm } from "./text";
import { Fit, Intent } from "./classify";
import { segmentById } from "./signals";
import { domainKey, extractEmails, extractPhones, facebookPages, instagramUsernames, isLinkInBio } from "./extract";

/**
 * A prospect = one business or person the agent found, with everything needed for a sheet row. Pure helpers: identity
 * keys for de-duplication (against earlier finds and against rows already in the sheet), merging, and the row itself.
 */

export type SourceName = "Instagram" | "Facebook" | "Web" | "Website";

export interface Prospect {
  id: string;
  keys: string[];
  name: string;
  contactName: string;
  segment: number;
  intent: Intent;
  fit: Fit;
  city: string;
  phones: string[];
  emails: string[];
  website: string;
  instagram: string;
  facebook: string;
  sourceLink: string;
  postUrl: string;
  postedAt: string;
  excerpt: string;
  source: SourceName;
  /** Where the email/phone came from (the sheet's About tab: "Web (unverified)" = only seen in search results). */
  contactOrigin: SourceName | "Web (unverified)" | "";
  reasons: string[];
  judged: boolean;
  foundDay: string;
  foundAt: number;
  queryKey: string;
  /** pending = goes to the sheet on the next write; low = digest only; dry = would have been written (dry-run). */
  sheet: "pending" | "written" | "dry" | "skipped" | "low";
  sheetNote: string;
}

const NAME_MIN = 8;

export function nameKey(name: string, city = ""): string {
  const n = norm(name).replace(/\b(dr|the|clinic|center|centre|lebanon|beirut|sal|s a l|llc)\b\.?/g, " ").replace(/\s+/g, " ").trim();
  return n.length >= NAME_MIN && n.includes(" ") ? `nm:${n}${city ? `|${norm(city)}` : ""}` : "";
}

/** Every identifier of a prospect: ig:, fb:, dom:, ph:, em: (and nm: for multi-word names). */
export function identityKeys(p: Pick<Prospect, "instagram" | "facebook" | "website" | "phones" | "emails" | "name">): string[] {
  const keys = new Set<string>();
  if (p.instagram) keys.add(`ig:${p.instagram.toLowerCase().replace(/^@/, "")}`);
  for (const f of facebookPages(p.facebook || "")) keys.add(`fb:${f.toLowerCase()}`);
  if (p.facebook && !p.facebook.includes("/")) keys.add(`fb:${p.facebook.toLowerCase()}`);
  if (p.website && !isLinkInBio(p.website)) { const d = domainKey(p.website); if (d) keys.add(`dom:${d}`); }
  for (const ph of p.phones) keys.add(`ph:${ph}`);
  for (const e of p.emails) keys.add(`em:${e.toLowerCase()}`);
  const nk = nameKey(p.name);
  if (nk) keys.add(nk);
  return [...keys];
}

export const prospectId = (keys: string[]): string => createHash("sha256").update(keys.slice().sort()[0] ?? "").digest("hex").slice(0, 24);

/** Identifiers of a row already in the ProHost Premium Leads sheet (B Prospect, J Email, K Phone, L Website, M Source link, N Notes). */
export function keysFromSheetRow(row: string[]): string[] {
  const [, prospect = "", , , , , , , , email = "", phone = "", website = "", sourceLink = "", notes = ""] = row;
  const keys = new Set<string>();
  for (const e of extractEmails(email)) keys.add(`em:${e}`);
  for (const ph of extractPhones(phone).lebanese) keys.add(`ph:${ph}`);
  if (website && !isLinkInBio(website)) { const d = domainKey(/^https?:/i.test(website) ? website : `https://${website}`); if (d) keys.add(`dom:${d}`); }
  for (const u of instagramUsernames(`${sourceLink} ${notes}`)) keys.add(`ig:${u}`);
  for (const f of facebookPages(sourceLink)) keys.add(`fb:${f.toLowerCase()}`);
  const m = notes.match(/Instagram @([a-z0-9._]{2,30})/i);
  if (m) keys.add(`ig:${m[1].toLowerCase()}`);
  const nk = nameKey(prospect);
  if (nk) keys.add(nk);
  return [...keys];
}

const FIT_RANK: Record<Fit, number> = { High: 3, Medium: 2, Low: 1 };

/** Adds what `next` knows to `prev` (contacts, better fit, missing fields). The first find's source and date are kept. */
export function mergeProspect(prev: Prospect, next: Prospect): Prospect {
  const better = FIT_RANK[next.fit] > FIT_RANK[prev.fit];
  const m: Prospect = {
    ...prev,
    phones: [...new Set([...prev.phones, ...next.phones])],
    emails: [...new Set([...prev.emails, ...next.emails])],
    website: prev.website || next.website,
    instagram: prev.instagram || next.instagram,
    facebook: prev.facebook || next.facebook,
    contactName: prev.contactName || next.contactName,
    city: prev.city || next.city,
    fit: better ? next.fit : prev.fit,
    intent: better ? next.intent : prev.intent,
    postUrl: better ? next.postUrl || prev.postUrl : prev.postUrl,
    postedAt: better ? next.postedAt || prev.postedAt : prev.postedAt,
    excerpt: better ? next.excerpt || prev.excerpt : prev.excerpt,
    reasons: better ? next.reasons : prev.reasons,
    contactOrigin: prev.contactOrigin || next.contactOrigin,
  };
  m.keys = [...new Set([...prev.keys, ...identityKeys(m)])];
  return m;
}

/** Text cells can't start like a formula (the sheet is exported to CSV/Excel). */
export function safeCell(v: string, max = 500): string {
  return String(v ?? "").replace(/[\r\n\t]+/g, " ").replace(/^[=+\-@]+/, "").trim().slice(0, max);
}

export function notesFor(p: Prospect): string {
  const seg = segmentById(p.segment);
  const parts: string[] = [];
  if (p.instagram) parts.push(`Instagram @${p.instagram}`);
  else if (p.facebook) parts.push(`Facebook ${p.facebook}`);
  else parts.push(p.source);
  if (p.excerpt) parts.push(`"${p.excerpt.slice(0, 160)}"${p.postedAt ? ` (${p.postedAt.slice(0, 10)})` : ""}`);
  if (p.postUrl && p.postUrl !== p.sourceLink) parts.push(`post ${p.postUrl}`);
  const more = [...p.phones.slice(1), ...p.emails.slice(1)];
  if (more.length) parts.push(`also ${more.join(", ")}`);
  if (p.intent === "owner") parts.push("runs such a place (no current offer seen)");
  return `[${seg?.label ?? "Prospect"}] ${parts.join(" · ")}`;
}

/** Columns A–O of the Leads tab. ID (A) stays empty: the Premium Management page assigns it. */
export function sheetRow(p: Prospect): string[] {
  const seg = segmentById(p.segment);
  return [
    "",
    safeCell(p.name, 120),
    seg?.sheetSegment ?? "Other",
    "Lebanon",
    safeCell(p.city, 60),
    p.fit,
    "New",
    safeCell(p.contactName, 80),
    "",
    p.emails[0] ?? "",
    p.phones[0] ?? "",
    p.website,
    p.sourceLink,
    safeCell(notesFor(p), 500),
    `ProHost Research Agent · ${p.contactOrigin && p.contactOrigin !== p.source ? `${p.source} · contacts: ${p.contactOrigin}` : p.source}`,
  ];
}
