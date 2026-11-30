import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";

/**
 * Which project runs the agent (plan G1, 30 Nov 2026: the agent moves to its own project "social-agent"). Exactly one copy may be
 * active: an inactive copy answers webhook deliveries with 503 (Meta and LinkedIn retry them later, so nothing is lost while the
 * traffic is switched) and its pollers, sheet sync, follow-ups and token jobs do nothing.
 *
 * `app_config/instagram_runtime` { active: boolean }. With no document, ProHost's copy keeps running as before
 * ([ACTIVE_WHEN_MISSING] = true); the social-agent project's bootstrap writes `active: false` until the switch.
 */
export const RUNTIME_DOC = "instagram_runtime";
export const ACTIVE_WHEN_MISSING = true;
export const PAUSED_STATUS = 503;
const CACHE_MS = 15_000;

/** Whether the switch document says this copy runs (pure; unit-tested). */
export function activeFrom(d: Record<string, unknown> | undefined, whenMissing = ACTIVE_WHEN_MISSING): boolean {
  if (!d || typeof d.active !== "boolean") return whenMissing;
  return d.active;
}

let cache: { at: number; active: boolean } | null = null;

/** The switch, cached for 15 s per instance; a failed read keeps the last known value (or the default). */
export async function agentActive(now = Date.now()): Promise<boolean> {
  if (cache && now - cache.at < CACHE_MS) return cache.active;
  try {
    const active = activeFrom((await getFirestore().collection("app_config").doc(RUNTIME_DOC).get()).data());
    cache = { at: now, active };
    return active;
  } catch {
    return cache?.active ?? ACTIVE_WHEN_MISSING;
  }
}
