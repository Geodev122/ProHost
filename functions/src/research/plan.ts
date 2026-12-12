import { SEGMENTS, Segment } from "./signals";
import { SEARCH_CITIES } from "./gazetteer";
import { Caps, ResearchConfig, segmentPriority, sourceOn } from "./config";

/**
 * The daily plan (the agent's "brain"): which searches to run today. Pure and deterministic for a given random source.
 *
 * - Target segments get 85 % of the web searches and Pages searches, low-priority segments 15 %.
 * - Every query has a yield (new sheet-worthy prospects per try). Epsilon-greedy: 80 % of picks take the best
 *   smoothed yield ((new + 1) / (tries + 2)), 20 % explore. A query that found nothing in 5 tries retires.
 * - Owner feedback (sheet Status: Replied / Code sent / Premium vs Declined / Bounced) scales segment weights.
 * - Instagram hashtags stay under Meta's 30 unique per rolling 7 days (a tag used in the window is free to reuse).
 */

export type TaskKind = "web" | "hashtag" | "pages";

export interface PlanTask { kind: TaskKind; segment: number; query: string; city: string; key: string }

export interface QueryStat { tries: number; found: number; lastDay: string }

export interface Stats {
  queries: Record<string, QueryStat>;
  /** Hashtag → last day it was queried (YYYY-MM-DD). */
  hashtags: Record<string, string>;
  /** Segment id → weight multiplier from owner feedback (default 1). */
  segmentWeights: Record<string, number>;
  /** Extra hashtags/phrases proposed by the weekly strategist, on probation. */
  learned: { hashtags: string[]; webQueries: Array<{ segment: number; query: string }> };
}

export const EMPTY_STATS: Stats = { queries: {}, hashtags: {}, segmentWeights: {}, learned: { hashtags: [], webQueries: [] } };

export const EPSILON = 0.2;
export const RETIRE_AFTER = 5;
export const TARGET_SHARE = 0.85;
export const HASHTAG_WINDOW_DAYS = 7;
export const HASHTAG_LIMIT = 28; // Meta allows 30; keep 2 for the probe and manual runs

export function parseStats(d: Record<string, unknown> | undefined): Stats {
  const x = d ?? {};
  const learned = (x.learned ?? {}) as Partial<Stats["learned"]>;
  return {
    queries: (x.queries ?? {}) as Stats["queries"],
    hashtags: (x.hashtags ?? {}) as Stats["hashtags"],
    segmentWeights: (x.segmentWeights ?? {}) as Stats["segmentWeights"],
    learned: { hashtags: Array.isArray(learned.hashtags) ? learned.hashtags : [], webQueries: Array.isArray(learned.webQueries) ? learned.webQueries : [] },
  };
}

export const smoothedYield = (s?: QueryStat) => ((s?.found ?? 0) + 1) / ((s?.tries ?? 0) + 2);
export const isRetired = (s?: QueryStat) => (s?.tries ?? 0) >= RETIRE_AFTER && (s?.found ?? 0) === 0;

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function fillTemplate(t: string, city: { en: string; ar: string }): string {
  return t.replace(/\{city\}/g, city.en).replace(/\{city_ar\}/g, city.ar).replace(/\s+/g, " ").trim();
}

function weightedPick<T>(items: T[], weight: (t: T) => number, rnd: () => number): T | undefined {
  const total = items.reduce((s, t) => s + Math.max(0, weight(t)), 0);
  if (total <= 0) return items[0];
  let r = rnd() * total;
  for (const t of items) { r -= Math.max(0, weight(t)); if (r <= 0) return t; }
  return items[items.length - 1];
}

/** How many of `n` slots go to target vs low-priority segments. */
export function splitSlots(n: number, hasLow: boolean): { target: number; low: number } {
  if (!hasLow) return { target: n, low: 0 };
  const low = n <= 1 ? 0 : Math.max(1, Math.round(n * (1 - TARGET_SHARE)));
  return { target: n - low, low };
}

interface Candidate { segment: Segment; query: string; city: string; key: string }

/** Picks `n` distinct candidates: exploit the best yield, explore with probability EPSILON, skip retired and recently tried. */
export function pickQueries(cands: Candidate[], n: number, stats: Stats, day: string, rnd: () => number): Candidate[] {
  const pool = cands.filter((c) => !isRetired(stats.queries[c.key]));
  const chosen: Candidate[] = [];
  const used = new Set<string>();
  const notRecent = (c: Candidate) => { const last = stats.queries[c.key]?.lastDay; return !last || daysBetween(last, day) >= 3; };
  while (chosen.length < n) {
    const left = pool.filter((c) => !used.has(c.key));
    if (!left.length) break;
    const fresh = left.filter(notRecent);
    const from = fresh.length ? fresh : left;
    let pick: Candidate | undefined;
    if (rnd() < EPSILON) pick = from[Math.floor(rnd() * from.length)];
    else {
      const best = Math.max(...from.map((c) => smoothedYield(stats.queries[c.key])));
      const top = from.filter((c) => smoothedYield(stats.queries[c.key]) === best);
      pick = top[Math.floor(rnd() * top.length)];
    }
    if (!pick) break;
    used.add(pick.key);
    chosen.push(pick);
  }
  return chosen;
}

function segmentsByPriority(cfg: ResearchConfig, stats: Stats) {
  const on = SEGMENTS.map((s) => ({ s, p: segmentPriority(cfg, s.id), w: stats.segmentWeights[String(s.id)] ?? 1 })).filter((x) => x.p !== null && x.w > 0);
  return { target: on.filter((x) => x.p === "target"), low: on.filter((x) => x.p === "low") };
}

/** Web-search candidates for one segment: every template × city (+ the strategist's learned queries on probation). */
function webCandidates(seg: Segment, stats: Stats, linkedin: boolean): Candidate[] {
  const templates = [...seg.webQueries, ...stats.learned.webQueries.filter((q) => q.segment === seg.id).map((q) => q.query)]
    .filter((t) => linkedin || !/linkedin\.com/i.test(t));
  const out: Candidate[] = [];
  for (const t of templates) {
    const cities = /\{city(_ar)?\}/.test(t) ? SEARCH_CITIES : [{ en: "", ar: "", weight: 1 }];
    for (const c of cities) {
      const query = fillTemplate(t, c);
      out.push({ segment: seg, query, city: c.en, key: `web|${query}` });
    }
  }
  return out;
}

function pagesCandidates(seg: Segment): Candidate[] {
  return seg.pageQueries.flatMap((q) => SEARCH_CITIES.filter((c) => c.en !== "Lebanon").map((c) => ({
    segment: seg, query: `${q} ${/[؀-ۿ]/.test(q) ? c.ar : c.en}`, city: c.en, key: `pages|${q}|${c.en}`,
  })));
}

/** Spread `n` picks over segments in proportion to their weight, then pick the best queries inside each. */
function allocate(group: Array<{ s: Segment; w: number }>, n: number, make: (s: Segment) => Candidate[], stats: Stats, day: string, rnd: () => number): Candidate[] {
  const out: Candidate[] = [];
  const perSeg = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const g = weightedPick(group, (x) => x.w, rnd);
    if (g) perSeg.set(g.s.id, (perSeg.get(g.s.id) ?? 0) + 1);
  }
  for (const g of group) {
    const k = perSeg.get(g.s.id) ?? 0;
    if (k) out.push(...pickQueries(make(g.s), k, stats, day, rnd));
  }
  return out;
}

/** Hashtags for today: reuse tags already in Meta's 7-day window first if they yield, never exceed the unique limit. */
export function pickHashtags(cfg: ResearchConfig, stats: Stats, day: string, n: number, rnd: () => number): Array<{ tag: string; segment: number }> {
  const all: Array<{ tag: string; segment: number }> = [];
  for (const s of SEGMENTS) if (segmentPriority(cfg, s.id)) for (const tag of s.hashtags) all.push({ tag, segment: s.id });
  for (const tag of stats.learned.hashtags) if (!all.some((a) => a.tag === tag)) all.push({ tag, segment: 0 });
  const inWindow = new Set(Object.entries(stats.hashtags).filter(([, d]) => daysBetween(d, day) < HASHTAG_WINDOW_DAYS).map(([t]) => t));
  const cands: Candidate[] = all.map((a) => ({ segment: SEGMENTS.find((s) => s.id === a.segment) ?? SEGMENTS[0], query: a.tag, city: "", key: `tag|${a.tag}` }));
  const out: Array<{ tag: string; segment: number }> = [];
  let unique = inWindow.size;
  for (const c of pickQueries(cands, cands.length, stats, day, rnd)) {
    if (out.length >= n) break;
    const isNew = !inWindow.has(c.query);
    if (isNew && unique >= HASHTAG_LIMIT) continue;
    if (isNew) unique++;
    out.push({ tag: c.query, segment: all.find((a) => a.tag === c.query)?.segment ?? 0 });
  }
  return out;
}

/** Today's tasks. Business Discovery and website reads are not planned: they follow the usernames and sites found. */
export function buildPlan(cfg: ResearchConfig, stats: Stats, day: string, rnd: () => number = Math.random): PlanTask[] {
  const caps: Caps = cfg.caps;
  const { target, low } = segmentsByPriority(cfg, stats);
  const tasks: PlanTask[] = [];
  const toTask = (kind: TaskKind) => (c: Candidate): PlanTask => ({ kind, segment: c.segment.id, query: c.query, city: c.city, key: c.key });

  if (cfg.sources.web && caps.webSearches > 0) {
    const sl = splitSlots(caps.webSearches, low.length > 0);
    tasks.push(...allocate(target, sl.target, (s) => webCandidates(s, stats, cfg.sources.linkedin), stats, day, rnd).map(toTask("web")));
    tasks.push(...allocate(low, sl.low, (s) => webCandidates(s, stats, cfg.sources.linkedin), stats, day, rnd).map(toTask("web")));
  }
  if (sourceOn(cfg, "pages") && caps.pageSearches > 0) {
    const withPages = (g: typeof target) => g.filter((x) => x.s.pageQueries.length);
    const sl = splitSlots(caps.pageSearches, withPages(low).length > 0);
    tasks.push(...allocate(withPages(target), sl.target, pagesCandidates, stats, day, rnd).map(toTask("pages")));
    tasks.push(...allocate(withPages(low), sl.low, pagesCandidates, stats, day, rnd).map(toTask("pages")));
  }
  if (sourceOn(cfg, "hashtags") && caps.hashtags > 0) {
    for (const h of pickHashtags(cfg, stats, day, caps.hashtags, rnd)) tasks.push({ kind: "hashtag", segment: h.segment, query: h.tag, city: "", key: `tag|${h.tag}` });
  }
  // Interleave sources so a short run still touches each of them.
  const byKind = (k: TaskKind) => tasks.filter((t) => t.kind === k);
  const queues = [byKind("hashtag"), byKind("pages"), byKind("web")];
  const mixed: PlanTask[] = [];
  while (queues.some((q) => q.length)) for (const q of queues) { const t = q.shift(); if (t) mixed.push(t); }
  return mixed;
}

/** Owner feedback from the sheet's Status column → segment weight (0.5 … 2). */
export function feedbackWeights(rows: Array<{ segmentLabel: string; status: string }>): Record<string, number> {
  const good = new Set(["Replied", "Code sent", "Premium"]);
  const bad = new Set(["Declined", "Bounced"]);
  const score = new Map<number, { good: number; bad: number }>();
  for (const r of rows) {
    const m = r.segmentLabel.match(/^\[([^\]]+)\]/);
    const seg = SEGMENTS.find((s) => s.label === m?.[1]);
    if (!seg) continue;
    const cur = score.get(seg.id) ?? { good: 0, bad: 0 };
    if (good.has(r.status)) cur.good++;
    else if (bad.has(r.status)) cur.bad++;
    score.set(seg.id, cur);
  }
  const out: Record<string, number> = {};
  for (const [id, s] of score) {
    if (s.good + s.bad < 3) continue;
    const w = (s.good + 1) / (s.bad + 1);
    out[String(id)] = Math.min(2, Math.max(0.5, Math.round(w * 100) / 100));
  }
  return out;
}

/** Records one try of a query and how many new sheet-worthy prospects it gave. */
export function recordYield(stats: Stats, key: string, found: number, day: string): void {
  const s = stats.queries[key] ?? { tries: 0, found: 0, lastDay: "" };
  stats.queries[key] = { tries: s.tries + 1, found: s.found + found, lastDay: day };
}
