import Anthropic from "@anthropic-ai/sdk";
import { NO_SPEND, Spend, addSpend, parseJsonObject, spendOf, textOf } from "./llm";
import { instagramUsernames, facebookPages, extractUrls, hostOf } from "./extract";

/**
 * Web search through Claude's server-side web search tool (one Haiku call, 1–2 searches). Claude reads the results
 * and lists the businesses in them with the text shown about each; we then extract contacts from that text ourselves,
 * so a phone or email is only kept when it appears verbatim in what the search returned. Nothing is fetched or logged in.
 */

export interface WebHit {
  url: string;
  title: string;
  /** Business or person name as shown. */
  name: string;
  /** Verbatim text from the result about this business (≤ 400 chars). */
  snippet: string;
  instagram: string;
  facebook: string;
  website: string;
  city: string;
  /** ISO date when the result shows one, else "". */
  postedAt: string;
}

export interface WebSearchResult { hits: WebHit[]; spend: Spend; error?: string; refused?: boolean }

const SYSTEM = `You help ProHost, an app where clinics, therapists, coworking spaces and other businesses in Lebanon rent out rooms by the hour, day or month, find businesses that could list their rooms. You search the public web and report what the results show. You never invent or complete contact details, and you never guess an email address or phone number.`;

function instructions(query: string, city: string): string {
  return `Search the web for: ${query}

Then list every business or person in the results that is in Lebanon and EITHER rents out (or shares) a clinic, therapy room, consultation room, office, meeting room, training hall, studio or event hall, OR runs such a place (clinic, medical center, therapy center, coworking space, hotel with meeting rooms, venue, training center, studio). ${city ? `Prefer ${city}, but keep other places in Lebanon.` : ""}
Skip: people looking for a space, apartments and homes, businesses outside Lebanon, job ads, news articles, and ProHost itself.
If one result lists several businesses (a directory or a "top 10" page), give one item per business with the text shown about it.

Answer with ONLY this JSON, no prose:
{"results":[{"name":"","url":"","title":"","snippet":"","instagram":"","facebook":"","website":"","city":"","date":""}]}
- url: the result's URL (or the business's own page if the result links it).
- snippet: text copied word for word from the result about this business, up to 400 characters, including any phone number, email, WhatsApp link or @handle exactly as written. Do not rephrase.
- instagram / facebook / website: only if shown in the result (username or link), else "".
- city: the town or area in Lebanon if shown, else "".
- date: the post or page date as YYYY-MM-DD if shown, else "".
At most 15 items. If nothing fits, answer {"results":[]}.`;
}

const s = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Keeps only handles/links that actually appear in the result text or URL (no invented contacts). */
export function sanitizeHits(raw: unknown, knownUrls: Set<string>): WebHit[] {
  const arr = Array.isArray((raw as { results?: unknown })?.results) ? ((raw as { results: unknown[] }).results) : [];
  const out: WebHit[] = [];
  const knownHosts = new Set([...knownUrls].map(hostOf).filter(Boolean));
  for (const r of arr.slice(0, 20)) {
    const o = (r ?? {}) as Record<string, unknown>;
    const url = s(o.url, 500);
    const snippet = s(o.snippet, 400);
    const name = s(o.name, 120);
    if (!url || !/^https?:\/\//i.test(url) || (!name && !snippet)) continue;
    // The URL must come from the search results (same site), so a made-up link never reaches the sheet.
    if (knownHosts.size && !knownHosts.has(hostOf(url))) continue;
    const evidence = `${url} ${snippet} ${s(o.title, 200)}`;
    const ig = s(o.instagram, 100).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").toLowerCase();
    const igOk = ig && (instagramUsernames(evidence).includes(ig) || evidence.toLowerCase().includes(`@${ig}`)) ? ig : "";
    const fbRaw = s(o.facebook, 200);
    const fbOk = fbRaw && facebookPages(`${evidence} ${fbRaw}`).some((h) => evidence.includes(h)) ? fbRaw : "";
    const site = s(o.website, 200);
    const siteHost = site ? hostOf(/^https?:/i.test(site) ? site : `https://${site}`) : "";
    const siteOk = siteHost && (evidence.toLowerCase().includes(siteHost) || extractUrls(evidence).some((u) => hostOf(u) === siteHost)) ? site : "";
    const date = s(o.date, 10);
    out.push({
      url, title: s(o.title, 200), name, snippet, instagram: igOk, facebook: fbOk, website: siteOk, city: s(o.city, 60),
      postedAt: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    });
  }
  return out;
}

/** One web research query: Claude searches (≤ maxUses times) and returns the businesses it saw. Never throws. */
export async function webSearch(client: Anthropic, model: string, query: string, opts: { city?: string; maxUses?: number } = {}): Promise<WebSearchResult> {
  let spend = NO_SPEND;
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: instructions(query, opts.city ?? "") }];
  try {
    for (let turn = 0; turn < 3; turn++) {
      const res = await client.messages.create({
        model,
        max_tokens: 6000,
        system: SYSTEM,
        output_config: { effort: "low" },
        tools: [{
          type: "web_search_20260318", name: "web_search", max_uses: opts.maxUses ?? 2,
          user_location: { type: "approximate", country: "LB", city: "Beirut", timezone: "Asia/Beirut" },
          blocked_domains: ["pro-host.tech"],
        }],
        messages,
      });
      spend = addSpend(spend, spendOf(model, res.usage));
      if (res.stop_reason === "refusal") return { hits: [], spend, refused: true };
      if (res.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: res.content }); continue; }
      const urls = new Set<string>();
      for (const b of res.content) {
        if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content) urls.add(r.url);
      }
      const parsed = parseJsonObject(textOf(res.content));
      if (!parsed) return { hits: [], spend, error: "no JSON in answer" };
      return { hits: sanitizeHits(parsed, urls), spend };
    }
    return { hits: [], spend, error: "search kept pausing" };
  } catch (e) {
    return { hits: [], spend, error: String((e as Error)?.message ?? e).slice(0, 200) };
  }
}
