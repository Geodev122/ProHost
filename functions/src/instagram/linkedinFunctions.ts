/**
 * LinkedIn's three functions (docs/INSTAGRAM.md "LinkedIn"):
 * - `liCommentPoll` (every minute, adaptive like Instagram's: every 5 minutes after 30 quiet minutes) reads the Page's latest posts'
 *   comments and runs new ones through the same pipeline (`handleEvent`, deduped by `li_<comment urn>`). The first run only sets a
 *   baseline: old comments are never answered.
 * - `liWebhook` (`/li-webhook`): LinkedIn's validation challenge, and signed push notifications, which only WAKE the poller for the
 *   brand whose client secret signed them. The poller stays the single source of truth, so the webhook's payload shape never matters.
 * - `liOauth` (`/li-oauth/start|callback`): "Connect LinkedIn" from the console. The console writes a one-time code to its Status tab
 *   (`li_connect`), the sheet sync stores it server-side, the link carries it; the callback exchanges LinkedIn's code for tokens and
 *   stores them with the brand's secrets (never in the sheet).
 */
import * as logger from "firebase-functions/logger";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { FieldValue } from "firebase-admin/firestore";
import "../lib/admin";
import { IgConfig, clearConfigCache, isConnected, loadAllConfigs, loadConfig } from "./config";
import { brandCol, brandRef, brandSecretsRef, LEGACY_BRAND } from "./store";
import { handleEvent } from "./webhook";
import { pollDue } from "./commentPoller";
import { adminOrganizations, authorizeUrl, challengeResponse, exchangeToken, freshLiComments, liCommentEvent, listComments, recentPosts, verifyLiSignature } from "./linkedin";
import { runAs } from "../lib/runtimeIdentity";
import { PAUSED_STATUS, agentActive } from "./runtimeSwitch";

export const LI_REDIRECT = "https://pro-host.tech/li-oauth/callback";
export const CONNECT_TTL_MS = 30 * 60_000;

export interface LiPollDeps { recentPosts: typeof recentPosts; listComments: typeof listComments; handleEvent: typeof handleEvent }
const DEPS: LiPollDeps = { recentPosts, listComments, handleEvent };

/** One brand's poll. `force` = a webhook said something happened (skip the idle back-off). Returns comments processed. */
export async function pollLinkedIn(config: IgConfig, now: number, force = false, deps: LiPollDeps = DEPS): Promise<number> {
  const ref = brandCol(config.brandId, "stats").doc("li_comment_poll");
  const state = (await ref.get()).data();
  if (!state?.since) { await ref.set({ since: now, lastRun: now, lastError: "", processed: 0 }); return 0; }
  if (!force && !pollDue(state, now)) return 0;
  const creds = { token: config.linkedin.accessToken, organizationId: config.linkedin.organizationId };
  let newest = Number(state.since);
  let processed = 0;
  try {
    for (const post of await deps.recentPosts(creds, 5)) {
      for (const c of freshLiComments(await deps.listComments(creds, post), Number(state.since), creds.organizationId)) {
        await deps.handleEvent(config, liCommentEvent(c), now);
        newest = Math.max(newest, c.created);
        processed++;
      }
    }
    await ref.set({ since: newest, lastRun: now, lastError: "", processed: Number(state.processed || 0) + processed, ...(processed || force ? { lastActivityAt: now } : {}) }, { merge: true });
  } catch (e) {
    await ref.set({ lastRun: now, lastError: (e as Error).message.slice(0, 300) }, { merge: true });
    throw e;
  }
  return processed;
}

export const liCommentPoll = onSchedule({ ...runAs("ig"), schedule: "every 1 minutes", timeoutSeconds: 120, memory: "256MiB" }, async () => {
  if (!(await agentActive())) return;
  for (const config of await loadAllConfigs()) {
    if (!isConnected(config, "linkedin")) continue;
    try {
      const n = await pollLinkedIn(config, Date.now());
      if (n) logger.info("liCommentPoll", { brand: config.brandId, processed: n });
    } catch (e) {
      logger.error("liCommentPoll failed", { brand: config.brandId, message: (e as Error).message });
    }
  }
});

export const liWebhook = onRequest({ ...runAs("ig"), cors: false, timeoutSeconds: 60, memory: "256MiB" }, async (req, res) => {
  if (req.method === "POST" && !(await agentActive())) { res.status(PAUSED_STATUS).set("Retry-After", "120").send("paused"); return; }
  const configs = (await loadAllConfigs()).filter((c) => c.linkedin.clientSecret);
  if (req.method === "GET") {
    // Validation: answer the challenge with the app's client secret (the app id, when sent, picks the brand).
    const code = String(req.query.challengeCode ?? "");
    const app = String(req.query.applicationId ?? "");
    const config = configs.find((c) => app && c.linkedin.clientId === app) ?? (configs.length === 1 ? configs[0] : undefined);
    if (!code || !config) { res.status(400).send("unknown application"); return; }
    res.status(200).json({ challengeCode: code, challengeResponse: challengeResponse(code, config.linkedin.clientSecret) });
    return;
  }
  if (req.method !== "POST") { res.status(405).send(""); return; }
  const sig = req.get("x-li-signature") ?? "";
  const owners = configs.filter((c) => verifyLiSignature(req.rawBody, sig, c.linkedin.clientSecret));
  if (!owners.length) { logger.warn("liWebhook: bad signature"); res.status(401).send("bad signature"); return; }
  res.status(200).send("ok");
  for (const config of owners.filter((c) => isConnected(c, "linkedin"))) {
    await pollLinkedIn(config, Date.now(), true).catch((e) => logger.error("liWebhook poll failed", { brand: config.brandId, message: (e as Error).message }));
  }
});

/** Whether the code in a connect link is the one the console asked for, and still fresh (pure; unit-tested). */
export function connectValid(stored: { nonce?: unknown; at?: unknown } | undefined, nonce: string, now: number): boolean {
  return !!stored && typeof stored.nonce === "string" && stored.nonce.length >= 20 && stored.nonce === nonce && now - Number(stored.at) < CONNECT_TTL_MS;
}

const page = (title: string, body: string) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><body style="font-family:system-ui,sans-serif;max-width:520px;margin:48px auto;padding:0 16px;line-height:1.5"><h1 style="font-size:22px">${title}</h1><p>${body}</p></body>`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const liOauth = onRequest({ ...runAs("ig"), cors: false, timeoutSeconds: 60, memory: "256MiB" }, async (req, res) => {
  if (!(await agentActive())) { res.status(PAUSED_STATUS).set("Retry-After", "600").send(page("Paused for a few minutes", "The assistant is moving to its new home. Please try again in 10 minutes.")); return; }
  const now = Date.now();
  res.set("Cache-Control", "no-store");
  try {
    if (req.path.endsWith("/start")) {
      const brandId = String(req.query.brand ?? LEGACY_BRAND).toLowerCase().replace(/[^a-z0-9_-]/g, "");
      const nonce = String(req.query.nonce ?? "");
      const config = await loadConfig(brandId, true);
      const stored = (await brandRef(brandId).get()).data()?.linkedinConnect as { nonce?: string; at?: number } | undefined;
      if (!connectValid(stored, nonce, now)) { res.status(400).send(page("Link expired", "Press “Connect LinkedIn” in the Control Room again (links work for 30 minutes).")); return; }
      if (!config.linkedin.clientId) { res.status(400).send(page("Client ID missing", "Add the LinkedIn app's Client ID on the Platforms page first.")); return; }
      res.redirect(302, authorizeUrl(config.linkedin.clientId, LI_REDIRECT, `${brandId}.${nonce}`));
      return;
    }
    if (req.path.endsWith("/callback")) {
      const [brandId, nonce] = String(req.query.state ?? "").split(".");
      if (req.query.error) { res.status(400).send(page("LinkedIn said no", esc(String(req.query.error_description ?? req.query.error)))); return; }
      const ref = brandRef(brandId || LEGACY_BRAND);
      const stored = (await ref.get()).data()?.linkedinConnect as { nonce?: string; at?: number } | undefined;
      if (!brandId || !connectValid(stored, nonce ?? "", now)) { res.status(400).send(page("Link expired", "Press “Connect LinkedIn” in the Control Room again.")); return; }
      const config = await loadConfig(brandId, true);
      if (!config.linkedin.clientSecret) { res.status(400).send(page("Client secret missing", "Paste the LinkedIn app's Client Secret in the Control Room (Secrets) first.")); return; }
      const tokens = await exchangeToken({ grant_type: "authorization_code", code: String(req.query.code ?? ""), redirect_uri: LI_REDIRECT, client_id: config.linkedin.clientId, client_secret: config.linkedin.clientSecret }, now);
      const orgs = await adminOrganizations(tokens.accessToken).catch(() => [] as string[]);
      const org = config.linkedin.organizationId || (orgs.length === 1 ? orgs[0] : "");
      if (org && orgs.length && !orgs.includes(org)) { res.status(403).send(page("Not a Page admin", `This LinkedIn account does not administer organization ${esc(org)}. Sign in with an admin of the ProHost Page.`)); return; }
      await brandSecretsRef(brandId).set({ linkedin: { accessToken: tokens.accessToken, tokenExpiresAt: tokens.expiresAt, refreshToken: tokens.refreshToken, refreshExpiresAt: tokens.refreshExpiresAt } }, { merge: true });
      await ref.set({ linkedinConnect: FieldValue.delete(), platforms: { linkedin: { ...(org ? { organizationId: org } : {}), connectedAt: now } } }, { merge: true });
      clearConfigCache(brandId);
      logger.info("liOauth connected", { brand: brandId, org, refresh: !!tokens.refreshToken });
      res.status(200).send(page("LinkedIn connected", `ProHost's agent can now read and answer comments on the Page${org ? ` (organization ${esc(org)})` : ""}. You can close this tab; the Control Room shows the new status within a minute.`));
      return;
    }
    res.status(404).send("");
  } catch (e) {
    logger.error("liOauth failed", { message: (e as Error).message.slice(0, 200) });
    res.status(500).send(page("Could not connect", esc((e as Error).message.slice(0, 200))));
  }
});
