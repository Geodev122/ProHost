import Anthropic from "@anthropic-ai/sdk";

/**
 * Claude for the research agent, through the Anthropic API (never Vertex: docs/GEMINI_USE.md keeps research off Google
 * generative AI). Haiku 5.5 is cheap enough to run daily inside the owner's $15/month budget.
 */

/** US dollars per million tokens (prompts under 100K tokens) and per web search. */
export const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};
export const WEB_SEARCH_USD = 0.01;

export interface Spend { inputTokens: number; outputTokens: number; webSearches: number; usd: number }

export const NO_SPEND: Spend = { inputTokens: 0, outputTokens: 0, webSearches: 0, usd: 0 };

export function costOf(model: string, inputTokens: number, outputTokens: number, webSearches = 0): number {
  const p = PRICES[model] ?? PRICES["claude-haiku-5-5"];
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000 + webSearches * WEB_SEARCH_USD;
}

export function addSpend(a: Spend, b: Spend): Spend {
  return { inputTokens: a.inputTokens + b.inputTokens, outputTokens: a.outputTokens + b.outputTokens, webSearches: a.webSearches + b.webSearches, usd: a.usd + b.usd };
}

/** Spend of one response (cache reads/writes are billed as input here: a small overestimate, on the safe side). */
export function spendOf(model: string, usage: Anthropic.Usage | undefined): Spend {
  const input = (usage?.input_tokens ?? 0) + (usage?.cache_read_input_tokens ?? 0) + (usage?.cache_creation_input_tokens ?? 0);
  const output = usage?.output_tokens ?? 0;
  const searches = usage?.server_tool_use?.web_search_requests ?? 0;
  return { inputTokens: input, outputTokens: output, webSearches: searches, usd: costOf(model, input, output, searches) };
}

export function makeClient(apiKey: string, workspaceId = ""): Anthropic {
  return new Anthropic({
    apiKey,
    maxRetries: 2,
    timeout: 120_000,
    ...(workspaceId ? { defaultHeaders: { "anthropic-workspace-id": workspaceId } } : {}),
  });
}

/** The first JSON object in a model's text (code fences and prose around it tolerated). */
export function parseJsonObject(text: string): Record<string, unknown> | null {
  const s = String(text ?? "");
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidates = [fenced?.[1], s];
  for (const c of candidates) {
    if (!c) continue;
    const start = c.indexOf("{");
    const end = c.lastIndexOf("}");
    if (start < 0 || end <= start) continue;
    try {
      const v = JSON.parse(c.slice(start, end + 1));
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch { /* try the next candidate */ }
  }
  return null;
}

export function textOf(content: Anthropic.ContentBlock[]): string {
  return content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n");
}
