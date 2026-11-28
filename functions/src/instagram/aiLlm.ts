/**
 * Claude call for the DM agent: the Anthropic Messages API (official SDK) with the brand's API key (no Google Cloud involved).
 *
 * Request layout, cheapest first (28 Nov 2026 audit):
 * - `system` = the locked prompt + KNOWLEDGE (breakpoint 1) + the LIVE block shared by every person for minutes: offers, listings
 *   overview (breakpoint 2). Identical for every person of a brand, so different people share the cache.
 * - `messages` = the person's history ending with their new message, which carries breakpoint 3: their next message re-reads it.
 * - the per-person context (state, memory, language, search results) is a mid-conversation `system` message after the history,
 *   so it never breaks the cached prefix (models without that feature get it as the last system block, as before).
 * - no sampling parameters (current models reject them), effort chosen per route, JSON enforced by a schema when one is given.
 */
import Anthropic from "@anthropic-ai/sdk";

export interface LlmMsg { role: "user" | "assistant"; content: string }
export type Effort = "low" | "medium" | "high";
export interface AiConfig {
  provider: "anthropic";
  model: string;
  apiKey?: string;
  /** Anthropic API only: workspace id (wrkspc_…), sent as anthropic-workspace-id when the key is not tied to one workspace. Not a secret. */
  workspaceId?: string;
  /** How hard the model thinks (billed as output). Only sent to models that take it. */
  effort?: Effort;
  /** Lifetime of the cached prompt prefix. 1h costs 2x to write and pays off only when the same prefix is re-read 3+ times an hour. */
  cacheTtl?: "5m" | "1h";
}
export interface LlmResult {
  stopReason?: string; text: string; inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; model: string;
}
export interface CallOptions {
  /** Shared, slowly changing block after the knowledge (offers, listings overview): cached separately. */
  live?: string;
  /** JSON schema the answer must follow (structured outputs). */
  schema?: Record<string, unknown>;
  /** Route the request through Anthropic's server-side fallback when the model declines (Sonnet / Opus routes). */
  fallbacks?: boolean;
  /** Retries on 429/5xx/connection errors (the SDK backs off). */
  maxRetries?: number;
}

type Fetch = typeof fetch;

/** Models that accept `output_config.effort` (Haiku 4.5 and older reject it). */
export const takesEffort = (model: string) => /claude-(?:haiku|sonnet|opus)-5|claude-(?:fable|mythos)|claude-opus-4-[5678]|claude-sonnet-4-6/.test(model);
/** Models that accept a `role: "system"` message inside `messages` (not Sonnet 5, not 4.x before Opus 4.8). */
export const takesMidSystem = (model: string) => /claude-(?:haiku-5-5|sonnet-5-5|opus-5|fable|mythos)|claude-opus-4-8/.test(model);
/** Models with structured outputs. */
export const takesSchema = (model: string) => /claude-(?:haiku|sonnet|opus)-(?:5|4-5|4-6|4-7|4-8)|claude-(?:fable|mythos)|claude-haiku-4-5/.test(model);

const cc = (ttl: AiConfig["cacheTtl"]) => (ttl === "1h" ? { type: "ephemeral" as const, ttl: "1h" as const } : { type: "ephemeral" as const });

/** The request body (pure; unit-tested). `knowledge` is the large, stable part of the prompt and is marked cacheable. */
export function buildBody(cfg: AiConfig, system: string, knowledge: string, messages: LlmMsg[], maxTokens: number, tail = "", opts: CallOptions = {}): Record<string, unknown> {
  const mid = !!tail && messages.length > 0 && takesMidSystem(cfg.model);
  const sys: Array<Record<string, unknown>> = [{ type: "text", text: system }];
  // 1h entries must come before 5m ones: only the knowledge block takes the longer TTL.
  if (knowledge) sys.push({ type: "text", text: knowledge, cache_control: cc(cfg.cacheTtl) });
  if (opts.live) sys.push({ type: "text", text: opts.live, cache_control: cc("5m") });
  if (tail && !mid) sys.push({ type: "text", text: tail });
  const msgs: Array<Record<string, unknown>> = messages.map((m, i) =>
    i === messages.length - 1 && m.role === "user" && knowledge
      ? { role: "user", content: [{ type: "text", text: m.content, cache_control: cc("5m") }] }
      : { role: m.role, content: m.content });
  if (mid) msgs.push({ role: "system", content: tail });
  const body: Record<string, unknown> = { model: cfg.model, max_tokens: maxTokens, system: sys, messages: msgs };
  const output: Record<string, unknown> = {};
  if (cfg.effort && takesEffort(cfg.model)) output.effort = cfg.effort;
  if (opts.schema && takesSchema(cfg.model)) output.format = { type: "json_schema", schema: opts.schema };
  if (Object.keys(output).length) body.output_config = output;
  return body;
}

export class LlmError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function complete(cfg: AiConfig, system: string, knowledge: string, messages: LlmMsg[], maxTokens = 350, f: Fetch = fetch, timeoutMs = 20000, tail = "", opts: CallOptions = {}): Promise<LlmResult> {
  const body = buildBody(cfg, system, knowledge, messages, maxTokens, tail, opts);
  const client = new Anthropic({
    // Explicit base URL: the function must never follow an ANTHROPIC_BASE_URL from its environment.
    apiKey: cfg.apiKey ?? "", baseURL: "https://api.anthropic.com", fetch: f, timeout: timeoutMs, maxRetries: opts.maxRetries ?? 1,
    ...(cfg.workspaceId ? { defaultHeaders: { "anthropic-workspace-id": cfg.workspaceId } } : {}),
  });
  type Usage = { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
  type Reply = { content?: Array<{ type: string; text?: string }>; usage?: Usage; model?: string; stop_reason?: string | null };
  let res: Reply;
  try {
    res = (opts.fallbacks
      ? await client.beta.messages.create({ ...body, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as never)
      : await client.messages.create(body as never)) as unknown as Reply;
  } catch (e) {
    if (e instanceof Anthropic.APIError) throw new LlmError(e.status ?? 0, String(e.message ?? "").slice(0, 300));
    throw e;
  }
  const text = (res.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim();
  const u = res.usage ?? {};
  return {
    text, inputTokens: u.input_tokens ?? 0, outputTokens: u.output_tokens ?? 0, cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0, model: res.model ?? cfg.model, stopReason: res.stop_reason ?? undefined,
  };
}

/** USD per million tokens (list prices, 3 Nov 2026; cache read 0.1x of input except where Anthropic prices it lower, cache write 1.25x). */
const PRICES: Array<[RegExp, { input: number; output: number; cacheRead: number }]> = [
  [/claude-haiku-5-5/, { input: 0.10, output: 0.50, cacheRead: 0.01 }],
  [/claude-sonnet-5-5/, { input: 2, output: 10, cacheRead: 0.10 }],
  [/claude-sonnet-5\b|claude-sonnet-4/, { input: 3, output: 15, cacheRead: 0.30 }],
  [/claude-opus-5-5/, { input: 4, output: 20, cacheRead: 0.20 }],
  [/claude-haiku-4-5/, { input: 1, output: 5, cacheRead: 0.10 }],
];
/** Estimated cost of one call in USD (unknown models are priced like Sonnet 5.5, never as free). Pure; unit-tested. */
export function costUsd(model: string, u: Pick<LlmResult, "inputTokens" | "outputTokens" | "cacheReadTokens" | "cacheWriteTokens">): number {
  const p = PRICES.find(([re]) => re.test(model))?.[1] ?? { input: 2, output: 10, cacheRead: 0.10 };
  return (u.inputTokens * p.input + u.outputTokens * p.output + u.cacheReadTokens * p.cacheRead + u.cacheWriteTokens * p.input * 1.25) / 1e6;
}
