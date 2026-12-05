/**
 * agentContent (5 Dec 2026): what ProHost has published (Instagram, LinkedIn, later other platforms), so the social agent knows
 * what people saw before they message it. The owner marks a post Live/Posted on his content pages; the content desk session
 * writes a plain-language explanation and runs the Maintenance task `contentfeed`, which upserts the item into the server-only
 * doc `app_config/agent_content`. The adapter's `knowledge` op appends `contentKnowledge(...)` to the release notes, which the
 * agent already folds into every brand prompt (Instagram and WhatsApp alike); the agent never reads this doc itself.
 * Pure helpers here are unit-tested (agentContent.test.ts); prices and offers never come from this text.
 */
import { getFirestore } from "firebase-admin/firestore";

export const CONTENT_DOC = "agent_content";
export const MAX_ITEMS = 40;
const PLATFORMS = ["instagram", "linkedin", "whatsapp", "facebook", "tiktok", "youtube", "website"] as const;
type Platform = (typeof PLATFORMS)[number];

export interface ContentItem {
  id: string;
  platform: Platform;
  kind: string;
  title: string;
  language: string;
  audience: string;
  /** YYYY-MM-DD: the day it is (or goes) live; the agent only hears about it from that day. */
  liveFrom: string;
  /** Plain-language explanation for the agent: what it says, who it is for, what people may ask about it. */
  explain: string;
  link: string;
  updatedAt: number;
}

const str = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "";

/** A clean item from untrusted input, or the reason it is refused. */
export function normalizeItem(raw: unknown, now: number): ContentItem | string {
  const r = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const id = str(r.id, 80);
  if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(id)) return "id must be letters, digits, - _ .";
  const platform = str(r.platform, 20).toLowerCase() as Platform;
  if (!PLATFORMS.includes(platform)) return `platform must be one of ${PLATFORMS.join(", ")}`;
  const liveFrom = str(r.liveFrom, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(liveFrom)) return "liveFrom must be YYYY-MM-DD";
  const explain = str(r.explain, 700);
  if (explain.length < 20) return "explain is required (what it says, who it is for, what people may ask)";
  const link = str(r.link, 300);
  return {
    id, platform, liveFrom, explain,
    kind: str(r.kind, 30), title: str(r.title, 120), language: str(r.language, 10), audience: str(r.audience, 120),
    link: /^https:\/\//.test(link) || /^pro-host\.tech\//.test(link) ? link : "",
    updatedAt: now,
  };
}

/** The stored list with `item` upserted by id, newest first, at most MAX_ITEMS. */
export function mergeItems(existing: unknown, item: ContentItem): ContentItem[] {
  const list = (Array.isArray(existing) ? existing : []).filter((x): x is ContentItem => !!x && typeof x === "object" && typeof (x as ContentItem).id === "string");
  return [item, ...list.filter((x) => x.id !== item.id)].sort((a, b) => b.liveFrom.localeCompare(a.liveFrom) || b.updatedAt - a.updatedAt).slice(0, MAX_ITEMS);
}

const NAME: Record<string, string> = { instagram: "Instagram", linkedin: "LinkedIn", whatsapp: "WhatsApp", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", website: "Website" };

/** The knowledge block for the agent: items live by `today` (YYYY-MM-DD, Beirut), newest first ("" when none). */
export function contentKnowledge(items: unknown, today: string, maxChars = 6000): string {
  const live = (Array.isArray(items) ? items : []).filter((x): x is ContentItem => !!x && typeof x === "object" && typeof (x as ContentItem).liveFrom === "string" && (x as ContentItem).liveFrom <= today);
  if (!live.length) return "";
  const head = "CONTENT PROHOST HAS PUBLISHED (newest first). People may message you about one of these posts: use it to understand what they saw. " +
    "Prices, offers, codes and dates come only from the live offers, never from this list.";
  const lines: string[] = [];
  let size = head.length;
  for (const x of live) {
    const line = `- ${x.liveFrom} · ${NAME[x.platform] ?? x.platform}${x.kind ? ` ${x.kind}` : ""}${x.language ? ` (${x.language.toUpperCase()})` : ""}` +
      `${x.title ? ` "${x.title}"` : ""}${x.audience ? ` for ${x.audience}` : ""}: ${x.explain}${x.link ? ` Link: ${x.link}` : ""}`;
    if (size + line.length + 1 > maxChars) break;
    lines.push(line);
    size += line.length + 1;
  }
  return [head, ...lines].join("\n");
}

export function beirutDate(now: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
}

let cache: { at: number; text: string } | null = null;
/** The live block from Firestore, cached for 5 minutes ("" when the doc is missing or unreadable). */
export async function readContentKnowledge(now = Date.now()): Promise<string> {
  if (cache && now - cache.at < 300_000) return cache.text;
  try {
    const d = (await getFirestore().collection("app_config").doc(CONTENT_DOC).get()).data();
    const text = contentKnowledge(d?.items, beirutDate(now));
    cache = { at: now, text };
    return text;
  } catch {
    return cache?.text ?? "";
  }
}
