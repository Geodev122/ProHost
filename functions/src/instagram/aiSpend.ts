/**
 * Spend guard and usage telemetry for the AI agent (28 Nov 2026 audit: the daily cap counted calls with a read-then-increment race,
 * cache writes and retries were never counted, and there was no money cap).
 *
 * One stats document per brand and UTC day (`stats/ai_YYYYMMDD`): totals, an estimated USD figure and the same split per route
 * (dm / search / comment / knowledge / preview) and per model. A call is reserved inside a transaction before the model is asked,
 * so concurrent events cannot slip past either cap.
 */
import { DocumentReference, FieldValue } from "firebase-admin/firestore";
import { costUsd } from "./aiLlm";
import type { Usage } from "./aiAgent";

export type AiRoute = "dm" | "search" | "comment" | "knowledge" | "preview";

export interface SpendLimits { dailyCap: number; dailyUsdCap: number }

/** Why the day's budget refuses another call, or null. Pure; unit-tested. */
export function spendRefusal(day: { calls?: unknown; usd?: unknown } | undefined, limits: SpendLimits): string | null {
  const calls = Number(day?.calls) || 0;
  const usd = Number(day?.usd) || 0;
  if (calls >= limits.dailyCap) return `AI agent: daily cap of ${limits.dailyCap} replies reached`;
  if (usd >= limits.dailyUsdCap) return `AI agent: daily spend cap of $${limits.dailyUsdCap.toFixed(2)} reached (≈ $${usd.toFixed(2)} today)`;
  return null;
}

/** Reserves one call against the day's caps (transaction). Returns the refusal reason, or null when the call may go ahead. */
export async function reserveCall(dayRef: DocumentReference, limits: SpendLimits, day: string): Promise<string | null> {
  return dayRef.firestore.runTransaction(async (tx) => {
    const snap = await tx.get(dayRef);
    const refusal = spendRefusal(snap.data(), limits);
    if (refusal) return refusal;
    tx.set(dayRef, { calls: FieldValue.increment(1), day }, { merge: true });
    return null;
  });
}

/** The increments one finished run adds to the day document (pure; `reserved` calls were already counted). */
export function usageIncrements(route: AiRoute, u: Usage, reserved = 1): Record<string, unknown> {
  const usd = costUsd(u.model, u);
  const inc = FieldValue.increment;
  const fields = { inputTokens: u.inputTokens, outputTokens: u.outputTokens, cacheReadTokens: u.cacheReadTokens, cacheWriteTokens: u.cacheWriteTokens };
  return {
    ...(u.calls > reserved ? { calls: inc(u.calls - reserved) } : {}),
    ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, inc(v)])),
    usd: inc(usd),
    routes: { [route]: { calls: inc(u.calls), usd: inc(usd), ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, inc(v)])) } },
    models: { [u.model.replace(/[^\w-]/g, "_") || "unknown"]: inc(u.calls) },
    ...(u.stopReason && u.stopReason !== "end_turn" ? { stops: { [u.stopReason.replace(/[^\w-]/g, "_")]: inc(1) } } : {}),
  };
}

export async function recordUsage(dayRef: DocumentReference, route: AiRoute, u: Usage, day: string, reserved = 1): Promise<void> {
  await dayRef.set({ ...usageIncrements(route, u, reserved), day }, { merge: true });
}

/** Share of input read from the cache (0-1), for the health line. Pure. */
export function cacheHitRate(day: Record<string, unknown> | undefined): number {
  const read = Number(day?.cacheReadTokens) || 0;
  const total = read + (Number(day?.inputTokens) || 0) + (Number(day?.cacheWriteTokens) || 0);
  return total ? read / total : 0;
}
