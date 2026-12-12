import Anthropic from "@anthropic-ai/sdk";
import { NO_SPEND, Spend, parseJsonObject, spendOf, textOf } from "./llm";
import { Prospect } from "./prospect";
import { SEGMENTS } from "./signals";
import { Stats } from "./plan";

/**
 * Weekly strategist (one Haiku call, Sundays): reads the week's best finds and proposes up to 3 new hashtags and 3 new web
 * queries. They join the rotation "on probation": the planner's yield tracking keeps them only if they find prospects
 * (5 empty tries retire a query). Proposals are validated; nothing the model writes is run as code or sent to anyone.
 */

const MAX_LEARNED = 20;

export function acceptProposals(stats: Stats, raw: Record<string, unknown> | null): { hashtags: string[]; queries: Array<{ segment: number; query: string }> } {
  const known = new Set([...SEGMENTS.flatMap((s) => s.hashtags), ...stats.learned.hashtags]);
  const knownQ = new Set([...SEGMENTS.flatMap((s) => s.webQueries), ...stats.learned.webQueries.map((q) => q.query)]);
  const tags = (Array.isArray(raw?.hashtags) ? raw?.hashtags as unknown[] : []).map((t) => String(t).replace(/^#/, "").trim().toLowerCase())
    .filter((t) => /^[\p{L}\p{N}_]{3,40}$/u.test(t) && !known.has(t)).slice(0, 3);
  const queries = (Array.isArray(raw?.queries) ? raw?.queries as unknown[] : []).map((q) => {
    const o = (q ?? {}) as Record<string, unknown>;
    return { segment: Number(o.segment), query: String(o.query ?? "").replace(/\s+/g, " ").trim() };
  }).filter((q) => SEGMENTS.some((s) => s.id === q.segment) && q.query.length >= 8 && q.query.length <= 120 && !/[@<>]|https?:/i.test(q.query) && !knownQ.has(q.query))
    .slice(0, 3);
  stats.learned.hashtags = [...stats.learned.hashtags, ...tags].slice(-MAX_LEARNED);
  stats.learned.webQueries = [...stats.learned.webQueries, ...queries].slice(-MAX_LEARNED);
  return { hashtags: tags, queries };
}

export async function strategize(client: Anthropic, model: string, best: Prospect[], stats: Stats): Promise<{ spend: Spend; added: string[]; error?: string }> {
  if (!best.length) return { spend: NO_SPEND, added: [] };
  const examples = best.slice(0, 25).map((p) => `- [${SEGMENTS.find((s) => s.id === p.segment)?.label}] ${p.excerpt.slice(0, 200)}`).join("\n");
  const prompt = `ProHost finds businesses in Lebanon that rent out clinics, therapy rooms, offices, meeting rooms, halls and studios.
These public posts and profiles were this week's best finds:
${examples}

Current hashtags: ${[...SEGMENTS.flatMap((s) => s.hashtags), ...stats.learned.hashtags].join(", ")}
Segments: ${SEGMENTS.map((s) => `${s.id}=${s.label}`).join("; ")}

Propose at most 3 NEW Instagram hashtags (without #, the words Lebanese posters actually use, English or Arabic with underscores) and at most 3 NEW web search queries that would find more businesses like these. A query may use {city} (English city name) or {city_ar} (Arabic city name).
Answer with only JSON: {"hashtags":["..."],"queries":[{"segment":1,"query":"..."}]}`;
  try {
    const res = await client.messages.create({ model, max_tokens: 1500, output_config: { effort: "low" }, messages: [{ role: "user", content: prompt }] });
    const spend = spendOf(model, res.usage);
    if (res.stop_reason === "refusal") return { spend, added: [], error: "refused" };
    const out = acceptProposals(stats, parseJsonObject(textOf(res.content)));
    return { spend, added: [...out.hashtags.map((t) => `#${t}`), ...out.queries.map((q) => q.query)] };
  } catch (e) {
    return { spend: NO_SPEND, added: [], error: String((e as Error)?.message ?? e).slice(0, 160) };
  }
}
