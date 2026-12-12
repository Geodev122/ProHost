import { promises as dns } from "dns";
import { isIP } from "net";
import { Contacts, extractContacts, hostOf } from "./extract";

/**
 * Reads a business's own website (home + one contact/about page) or link-in-bio page for the contacts it publishes:
 * mailto:, tel:, wa.me and plain-text emails/phones. Polite and bounded: robots.txt honoured, 8 s per page, 300 KB,
 * one try, our own user agent. URLs come from public bios and search results, so every hop is checked against private
 * and metadata addresses (no SSRF into Google Cloud's internal network).
 */

export const USER_AGENT = "ProHostResearchBot/1.0 (+https://pro-host.tech; admin@pro-host.tech)";
const MAX_BYTES = 300_000;
const TIMEOUT_MS = 8_000;

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:") || v.startsWith("64:ff9b");
}

/** Only public http(s) hosts on default ports. */
export async function isSafeUrl(raw: string, lookup: (h: string) => Promise<string[]> = defaultLookup): Promise<boolean> {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  if (u.username || u.password) return false;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost") || !host.includes(".")) return false;
  if (isIP(host)) return !isPrivateAddress(host);
  try {
    const addrs = await lookup(host);
    return addrs.length > 0 && addrs.every((a) => !isPrivateAddress(a));
  } catch { return false; }
}

async function defaultLookup(h: string): Promise<string[]> {
  return (await dns.lookup(h, { all: true })).map((a) => a.address);
}

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.length;
    if (total >= MAX_BYTES) { await reader.cancel().catch(() => undefined); break; }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8").slice(0, MAX_BYTES);
}

export interface FetchResult { url: string; html: string; status: number }

/** GET with manual redirects (≤ 3), each hop re-checked. null on any failure. */
export async function politeFetch(url: string, fetchImpl: typeof fetch = fetch): Promise<FetchResult | null> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    if (!(await isSafeUrl(current))) return null;
    let res: Response;
    try {
      res = await fetchImpl(current, {
        redirect: "manual",
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "Accept-Language": "en,ar;q=0.8,fr;q=0.6" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch { return null; }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      current = new URL(loc, current).toString();
      continue;
    }
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || (type && !/text\/html|application\/xhtml|text\/plain/i.test(type))) return null;
    return { url: current, html: await readCapped(res), status: res.status };
  }
  return null;
}

/** robots.txt: true when the "*" group (or ours) disallows the path. Missing/unreadable robots.txt = allowed. */
export function robotsDisallows(robots: string, path: string): boolean {
  const lines = robots.split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim()).filter(Boolean);
  let applies = false;
  let inGroupAgents = false;
  const rules: string[] = [];
  for (const line of lines) {
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") {
      if (!inGroupAgents) applies = false;
      inGroupAgents = true;
      if (val === "*" || /prohostresearchbot/i.test(val)) applies = true;
    } else {
      inGroupAgents = false;
      if (applies && key === "disallow" && val) rules.push(val);
    }
  }
  return rules.some((r) => path.startsWith(r.replace(/\*.*$/, "")));
}

/** Visible text + link targets of a page (scripts, styles and markup removed). */
export function pageText(html: string): string {
  const entities = (x: string) => x.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0*64;|&commat;/g, "@").replace(/&#0*46;|&period;/g, ".");
  const hrefs = entities([...html.matchAll(/href\s*=\s*["']([^"']{1,500})["']/gi)].map((m) => m[1]).join("\n"));
  const text = entities(html
    .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d|tr|section)>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ");
  let links = hrefs;
  try { links = decodeURIComponent(hrefs); } catch { /* keep encoded */ }
  return `${text}\n${links}`;
}

/** Links on the home page that probably hold contact details. */
export function contactLinks(html: string, base: string): string[] {
  const out: string[] = [];
  const host = hostOf(base);
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]{1,300})["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    const href = m[1];
    const label = m[2].replace(/<[^>]+>/g, " ").toLowerCase();
    if (!/contact|about|reach|location|تواصل|اتصل|من نحن|nous contacter|a propos/i.test(`${href} ${label}`)) continue;
    try {
      const u = new URL(href, base);
      if (hostOf(u.toString()) === host && !out.includes(u.toString())) out.push(u.toString());
    } catch { /* ignore */ }
  }
  return out.slice(0, 2);
}

export interface SiteContacts extends Contacts { pagesRead: number; blocked?: string }

/**
 * Contacts published on a site. `maxPages` counts every fetch (robots.txt included) so the daily cap holds.
 * Never throws.
 */
export async function siteContacts(url: string, maxPages = 3, fetchImpl: typeof fetch = fetch): Promise<SiteContacts> {
  const empty: SiteContacts = { ...extractContacts(""), pagesRead: 0 };
  let base: URL;
  try { base = new URL(/^https?:/i.test(url) ? url : `https://${url}`); } catch { return { ...empty, blocked: "bad url" }; }
  let pagesRead = 0;
  const robots = await politeFetch(`${base.origin}/robots.txt`, fetchImpl);
  pagesRead++;
  if (robots && robotsDisallows(robots.html, base.pathname || "/")) return { ...empty, pagesRead, blocked: "robots.txt" };
  const home = await politeFetch(base.toString(), fetchImpl);
  pagesRead++;
  if (!home) return { ...empty, pagesRead, blocked: "unreachable" };
  let text = pageText(home.html);
  for (const link of contactLinks(home.html, home.url)) {
    if (pagesRead >= maxPages) break;
    if (robots && robotsDisallows(robots.html, new URL(link).pathname)) continue;
    const p = await politeFetch(link, fetchImpl);
    pagesRead++;
    if (p) text += `\n${pageText(p.html)}`;
  }
  return { ...extractContacts(text), pagesRead };
}
