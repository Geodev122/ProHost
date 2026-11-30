import * as logger from "firebase-functions/logger";
import { onSchedule } from "firebase-functions/v2/scheduler";
import "../lib/admin";
import { IgConfig, loadAllConfigs } from "./config";
import { brandCol } from "./store";
import { listComments, listRecentMedia } from "./graph";
import { freshComments, toEvent } from "./commentFeed";
import { handleEvent } from "./webhook";
import { runAs } from "../lib/runtimeIdentity";
import { agentActive } from "./runtimeSwitch";

/**
 * Fetches new comments straight from Instagram and runs them through the same pipeline as webhook comments
 * (ig_events dedupes by comment id, so a comment seen by both is answered once). The first run only sets a
 * baseline: old comments are never answered. Returns how many comments were processed.
 */
/** Comments are fetched every minute while people are active; after QUIET_MS without a new comment, every IDLE_EVERY_MS. */
export const QUIET_MS = 30 * 60_000;
export const IDLE_EVERY_MS = 5 * 60_000;

/**
 * Whether this minute's run should call Instagram (pure; unit-tested). Six Graph calls a minute per brand added up to ~8,600 a day
 * even when nobody commented (audit 28 Nov 2026). A run that failed is always retried the next minute.
 */
export function pollDue(state: { lastRun?: unknown; lastActivityAt?: unknown; lastError?: unknown } | undefined, now: number): boolean {
  if (!state || state.lastError) return true;
  const lastRun = Number(state.lastRun) || 0;
  const active = Number(state.lastActivityAt) || 0;
  if (now - active < QUIET_MS) return true;
  return now - lastRun >= IDLE_EVERY_MS - 5_000; // a few seconds of scheduler jitter
}

export async function pollComments(config: IgConfig, now: number, deps = { listRecentMedia, listComments, handleEvent }): Promise<number> {
  const ref = brandCol(config.brandId, "stats").doc("comment_poll");
  const state = (await ref.get()).data();
  if (!state?.since) { await ref.set({ since: now, lastRun: now, lastError: "", processed: 0 }); return 0; }
  if (!pollDue(state, now)) return 0;
  const creds = { igUserId: config.igUserId, token: config.accessToken };
  let newest = Number(state.since);
  let processed = 0;
  try {
    for (const mediaId of await deps.listRecentMedia(creds, 5)) {
      const comments = freshComments(await deps.listComments(creds, mediaId), Number(state.since), { id: config.igUserId, username: config.username });
      for (const c of comments) {
        await deps.handleEvent(config, toEvent(c, mediaId), now);
        newest = Math.max(newest, c.timestamp);
        processed++;
      }
    }
    await ref.set({ since: newest, lastRun: now, lastError: "", processed: Number(state.processed || 0) + processed, ...(processed ? { lastActivityAt: now } : {}) }, { merge: true });
  } catch (e) {
    await ref.set({ lastRun: now, lastError: (e as Error).message.slice(0, 300) }, { merge: true });
    throw e;
  }
  return processed;
}

export const igCommentPoll = onSchedule({ ...runAs("ig"), schedule: "every 1 minutes", timeoutSeconds: 120, memory: "256MiB" }, async () => {
  if (!(await agentActive())) return;
  for (const config of await loadAllConfigs()) {
    if (!config.accessToken || !config.igUserId) continue;
    try {
      const n = await pollComments(config, Date.now());
      if (n) logger.info("igCommentPoll", { brand: config.brandId, processed: n });
    } catch (e) {
      logger.error("igCommentPoll failed", { brand: config.brandId, message: (e as Error).message });
    }
  }
});
