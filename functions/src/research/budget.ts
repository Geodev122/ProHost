import { Caps } from "./config";
import { Spend } from "./llm";

/**
 * Daily budget guard. Counters live in `research_runs/{day}.used` and are loaded at the start of every run, so the
 * hourly runs share one day's caps. Paid calls (Claude tokens + web searches) also stop once the day's estimated spend
 * reaches `caps.dollars`.
 */

export type Meter = "webSearches" | "judgeItems" | "hashtags" | "discovery" | "pageSearches" | "siteFetches";

export interface Used extends Record<Meter, number> { usd: number; inputTokens: number; outputTokens: number }

export const EMPTY_USED: Used = { webSearches: 0, judgeItems: 0, hashtags: 0, discovery: 0, pageSearches: 0, siteFetches: 0, usd: 0, inputTokens: 0, outputTokens: 0 };

const PAID: ReadonlySet<Meter> = new Set(["webSearches", "judgeItems"]);

export class Budget {
  readonly used: Used;
  constructor(readonly caps: Caps, used?: Partial<Used>) {
    this.used = { ...EMPTY_USED, ...(used ?? {}) };
  }

  /** Can `n` more units of `m` be spent today? */
  can(m: Meter, n = 1): boolean {
    if (PAID.has(m) && this.used.usd >= this.caps.dollars) return false;
    return this.used[m] + n <= this.caps[m];
  }

  take(m: Meter, n = 1): void {
    this.used[m] += n;
  }

  spend(s: Spend): void {
    this.used.usd += s.usd;
    this.used.inputTokens += s.inputTokens;
    this.used.outputTokens += s.outputTokens;
  }

  /** Room left in the dollar cap (never negative). */
  dollarsLeft(): number {
    return Math.max(0, this.caps.dollars - this.used.usd);
  }

  summary(): string {
    const c = this.caps;
    const u = this.used;
    return `web ${u.webSearches}/${c.webSearches} · judge ${u.judgeItems}/${c.judgeItems} · hashtags ${u.hashtags}/${c.hashtags} · ` +
      `IG lookups ${u.discovery}/${c.discovery} · FB searches ${u.pageSearches}/${c.pageSearches} · site pages ${u.siteFetches}/${c.siteFetches} · ` +
      `$${u.usd.toFixed(3)} of $${c.dollars.toFixed(2)}`;
  }
}
