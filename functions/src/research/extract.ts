import { asciiDigits } from "./text";

/**
 * Contact extraction from public text (bios, captions, page "About", website HTML stripped to text). Runs on the RAW text:
 * `norm()` drops "+" and "/" that phone parsing needs. Only what the business published is taken; nothing is guessed.
 */

const LB_MOBILE = /^(?:3\d{6}|(?:70|71|76|78|79|81)\d{6})$/;
const LB_LANDLINE = /^[145789]\d{6}$/;
const LB_LANDLINE_6 = /^6\d{6}$/; // North (06) — separate so mobile 3xxxxxx never collides

/** National significant number (without 0 / 961) if valid for Lebanon. */
function lebaneseNsn(d: string): string | null {
  return LB_MOBILE.test(d) || LB_LANDLINE.test(d) || LB_LANDLINE_6.test(d) ? d : null;
}

/** One digit string (with "+" kept) → E.164, Lebanese or foreign; null when it isn't a phone number. */
export function parsePhone(raw: string): { e164: string; lebanese: boolean } | null {
  const plus = raw.trim().startsWith("+");
  let d = raw.replace(/[^\d]/g, "");
  if (!d) return null;
  if (d.startsWith("00")) { d = d.slice(2); return intl(d); }
  if (plus) return intl(d);
  if (d.startsWith("961") && (d.length === 10 || d.length === 11)) {
    const nsn = lebaneseNsn(d.slice(3).replace(/^0/, ""));
    if (nsn) return { e164: `+961${nsn}`, lebanese: true };
  }
  if (d.startsWith("0")) {
    const nsn = lebaneseNsn(d.slice(1));
    return nsn ? { e164: `+961${nsn}`, lebanese: true } : null;
  }
  // Lebanese mobiles are often written without the 0 (3 123 456, 71 123 456).
  if (LB_MOBILE.test(d)) return { e164: `+961${d}`, lebanese: true };
  return null;
}

function intl(d: string): { e164: string; lebanese: boolean } | null {
  if (d.startsWith("961")) {
    const nsn = lebaneseNsn(d.slice(3).replace(/^0/, ""));
    return nsn ? { e164: `+961${nsn}`, lebanese: true } : null;
  }
  return d.length >= 8 && d.length <= 15 ? { e164: `+${d}`, lebanese: false } : null;
}

const RUN = /(?:\+|00)?\d[\d \t\-.() ]{4,22}\d/g;

/**
 * Every phone number in the text: Arabic-Indic digits, +961 / 00961 / 961, "03/123456", "71 123 456", wa.me and
 * api.whatsapp.com links. Two numbers written back to back ("03 123 456 71 123 456") are split by group.
 */
export function extractPhones(text: string): { lebanese: string[]; foreign: string[] } {
  let s = asciiDigits(String(text ?? ""));
  s = s.replace(/wa\.me\/(\+?\d{8,15})/gi, " +$1 ").replace(/[?&]phone=(\+?\d{8,15})/gi, " +$1 ");
  s = s.replace(/\b(0?\d{1,2})\s*\/\s*(\d{3}\s?\d{3})\b/g, "$1 $2");
  const lebanese = new Set<string>();
  const foreign = new Set<string>();
  for (const m of s.matchAll(RUN)) {
    const run = m[0];
    // Skip dates, times, prices and years glued to digits: "12-12-2026", "10.30", "$300".
    if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(run.trim())) continue;
    const whole = parsePhone(run);
    if (whole) { (whole.lebanese ? lebanese : foreign).add(whole.e164); continue; }
    const groups = run.split(/[^\d+]+/).filter(Boolean);
    let i = 0;
    while (i < groups.length) {
      let acc = "";
      let found = false;
      for (let j = i; j < groups.length && acc.replace(/\D/g, "").length <= 14; j++) {
        acc += groups[j];
        const p = parsePhone(acc);
        if (p) { (p.lebanese ? lebanese : foreign).add(p.e164); i = j + 1; found = true; break; }
      }
      if (!found) i++;
    }
  }
  return { lebanese: [...lebanese], foreign: [...foreign] };
}

const JUNK_EMAIL_DOMAINS = [
  "example.com", "example.org", "domain.com", "email.com", "yourdomain.com", "sentry.io", "wixpress.com", "sentry-next.wixpress.com",
  "godaddy.com", "squarespace.com", "w3.org", "schema.org", "googlegroups.com",
];
const IMAGE_TLD = /\.(?:png|jpe?g|gif|svg|webp|css|js|ico|bmp|tiff?)$/i;

/** Emails, including mailto: and the unambiguous "name [at] domain [dot] com" form. Lower-cased, junk dropped. */
export function extractEmails(text: string): string[] {
  let s = String(text ?? "");
  s = s.replace(/\s*[[(]\s*at\s*[\])]\s*/gi, "@").replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, ".");
  const out = new Set<string>();
  for (const m of s.matchAll(/[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi)) {
    const e = m[0].toLowerCase().replace(/\.+$/, "");
    const domain = e.split("@")[1] ?? "";
    if (IMAGE_TLD.test(e) || /^u00[0-9a-f]{2}/.test(e)) continue;
    if (JUNK_EMAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) continue;
    if (/^(?:no-?reply|donotreply|do-not-reply|mailer-daemon|postmaster)@/.test(e)) continue;
    out.add(e);
  }
  return [...out];
}

/** @mentions (Instagram usernames), without the @. */
export function extractMentions(text: string): string[] {
  const out = new Set<string>();
  for (const m of String(text ?? "").matchAll(/(?:^|[^\w.@])@([A-Za-z0-9._]{2,30})/g)) {
    const u = m[1].replace(/\.+$/, "").toLowerCase();
    if (u.length >= 2 && !/^\d+$/.test(u)) out.add(u);
  }
  return [...out];
}

/** http(s) and www. URLs, trailing punctuation trimmed. */
export function extractUrls(text: string): string[] {
  const out = new Set<string>();
  for (const m of String(text ?? "").matchAll(/\b(?:https?:\/\/|www\.)[^\s<>"'`)\]}]+/gi)) {
    let u = m[0].replace(/[.,;:!?…]+$/, "");
    if (!/^https?:/i.test(u)) u = `https://${u}`;
    out.add(u);
  }
  return [...out];
}

const IG_RESERVED = new Set(["p", "reel", "reels", "explore", "stories", "tv", "accounts", "direct", "about", "developer", "legal", "web", "tags"]);

/** instagram.com/<username> → username (posts and reserved paths skipped). */
export function instagramUsernames(text: string): string[] {
  const out = new Set<string>();
  for (const m of String(text ?? "").matchAll(/instagram\.com\/([A-Za-z0-9._]{1,30})(?=[/?#\s"'<]|$)/gi)) {
    const u = m[1].toLowerCase().replace(/\.+$/, "");
    if (u && !IG_RESERVED.has(u)) out.add(u);
  }
  return [...out];
}

const FB_RESERVED = new Set([
  "sharer", "sharer.php", "share", "share.php", "groups", "events", "photo", "photo.php", "photos", "watch", "marketplace", "story.php",
  "permalink.php", "people", "pages", "login", "login.php", "help", "policies", "hashtag", "reel", "reels", "dialog", "plugins", "tr",
  "privacy", "business", "gaming", "ads", "media", "notes", "home.php", "l.php",
]);

/** facebook.com/<page> (or profile.php?id=) → page handle or numeric id. */
export function facebookPages(text: string): string[] {
  const out = new Set<string>();
  const s = String(text ?? "");
  for (const m of s.matchAll(/(?:facebook|fb)\.com\/profile\.php\?id=(\d{5,20})/gi)) out.add(m[1]);
  for (const m of s.matchAll(/(?:facebook|fb)\.com\/(?:pg\/)?([A-Za-z0-9.\-]{3,80})(?=[/?#\s"'<]|$)/gi)) {
    const h = m[1].replace(/\.+$/, "");
    if (!FB_RESERVED.has(h.toLowerCase()) && !/^profile\.php$/i.test(h)) out.add(h);
  }
  return [...out];
}

const LINK_IN_BIO = ["linktr.ee", "beacons.ai", "lnk.bio", "bio.link", "taplink.cc", "taplink.at", "msha.ke", "campsite.bio", "solo.to",
  "linkin.bio", "carrd.co", "wa.link", "linkbio.co", "allmylinks.com", "hoo.be", "tap.bio", "bento.me", "linkpop.com", "komi.io"];

export function hostOf(url: string): string {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}

export function isLinkInBio(url: string): boolean {
  const h = hostOf(url);
  return LINK_IN_BIO.some((d) => h === d || h.endsWith(`.${d}`));
}

const NOT_A_WEBSITE = ["instagram.com", "facebook.com", "fb.com", "fb.me", "m.facebook.com", "wa.me", "api.whatsapp.com", "whatsapp.com",
  "tiktok.com", "youtube.com", "youtu.be", "twitter.com", "x.com", "linkedin.com", "t.me", "google.com", "goo.gl", "maps.app.goo.gl",
  "bit.ly", "pro-host.tech", "threads.net", "snapchat.com", "pinterest.com"];

/** The business's own website among the URLs (social networks, maps and shorteners skipped; link-in-bio kept separately). */
export function ownWebsite(urls: string[]): string {
  for (const u of urls) {
    const h = hostOf(u);
    if (!h || isLinkInBio(u)) continue;
    if (NOT_A_WEBSITE.some((d) => h === d || h.endsWith(`.${d}`))) continue;
    return u;
  }
  return "";
}

/** Domain used as a dedupe key ("clinic.com.lb"). */
export function domainKey(url: string): string {
  return hostOf(url).replace(/^m\./, "");
}

export interface Contacts {
  phones: string[];
  foreignPhones: string[];
  emails: string[];
  mentions: string[];
  urls: string[];
  instagram: string[];
  facebook: string[];
  website: string;
  linkInBio: string[];
}

/** Everything at once, for one blob of public text. */
export function extractContacts(text: string): Contacts {
  const ph = extractPhones(text);
  const urls = extractUrls(text);
  return {
    phones: ph.lebanese,
    foreignPhones: ph.foreign,
    emails: extractEmails(text),
    mentions: extractMentions(text),
    urls,
    instagram: instagramUsernames(text),
    facebook: facebookPages(text),
    website: ownWebsite(urls),
    linkInBio: urls.filter(isLinkInBio),
  };
}
