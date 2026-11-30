import { FieldValue } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { onRequest } from "firebase-functions/v2/https";
import "../lib/admin";
import { IgConfig, canSend, loadAllConfigs } from "./config";
import { LEGACY_BRAND, brandCol } from "./store";
import { aiDecide, commentDecide } from "./aiRuntime";
import { IN_CONVERSATION, decide } from "./engine";
import { inConversation, seedFromComment } from "./aiMemory";
import { GraphError } from "./graph";
import { senderFor } from "./sender";
import { WaError } from "./whatsapp";
import { LiError } from "./linkedin";
import { platformLabel, supportsStep } from "./platforms";
import { alertAdmin } from "./notify";
import { parseWebhook } from "./parse";
import { brandForVerifyToken, routeEntries } from "./routing";
import { verifySignature } from "./signature";
import { Channel, ContactState, Decision, IgEvent, Rule } from "./types";
import { runAs } from "../lib/runtimeIdentity";
import { PAUSED_STATUS, agentActive } from "./runtimeSwitch";

const HOUR = 3_600_000;
const BREAKER_ERRORS = 5;

/** pro-host.tech/ig-webhook (hosting rewrite). GET = Meta's handshake, POST = events. */
export const igWebhook = onRequest({ ...runAs("ig"), cors: false, memory: "256MiB", timeoutSeconds: 60 }, async (req, res) => {
  if (req.method === "POST" && !(await agentActive())) { res.status(PAUSED_STATUS).set("Retry-After", "120").send("paused"); return; }
  const configs = await loadAllConfigs();
  if (req.method === "GET") {
    // Meta's handshake carries no account id: the verify token tells which brand is being connected.
    const token = String(req.query["hub.verify_token"] ?? "");
    const ok = req.query["hub.mode"] === "subscribe" && !!brandForVerifyToken(configs, token);
    if (ok) res.status(200).type("text/plain").send(String(req.query["hub.challenge"] ?? ""));
    else res.status(403).send("Forbidden");
    return;
  }
  if (req.method !== "POST") { res.status(405).send("Method not allowed"); return; }
  const body = req.body as { entry?: Array<{ id?: unknown }> };
  const entries = Array.isArray(body?.entry) ? body.entry : [];
  const { work, unowned } = routeEntries(configs, entries, req.rawBody, req.get("x-hub-signature-256"));
  for (const account of unowned) logger.warn("ig webhook: no brand owns this account", { account });
  if (!work.length) {
    // No entry matched (or no signature fit): keep the old single-account behaviour for the original brand.
    const legacy = configs.find((c) => c.brandId === LEGACY_BRAND);
    if (!legacy || !verifySignature(req.rawBody, req.get("x-hub-signature-256"), legacy.appSecret)) {
      logger.warn("ig webhook: bad signature");
      res.status(403).send("Bad signature");
      return;
    }
  }
  // Acknowledge-by-completing: events are processed inline (seconds); Meta retries on non-200.
  try {
    for (const { config, entry } of work) for (const event of parseWebhook({ entry: [entry] })) await handleEvent(config, event);
  } catch (e) {
    logger.error("ig webhook: processing failed", { message: (e as Error).message });
  }
  res.status(200).send("EVENT_RECEIVED");
});

async function loadRules(brandId: string): Promise<Rule[]> {
  const snap = await brandCol(brandId, "rules").get();
  return snap.docs.map((d) => ({ ...(d.data() as Rule), id: d.id }));
}

export async function handleEvent(config: IgConfig, event: IgEvent, now = Date.now()): Promise<Decision | null> {
  const bid = config.brandId;
  const channel = event.channel ?? "instagram";
  const eventRef = brandCol(bid, "events").doc(event.id);
  // Dedupe: Meta retries; create() fails if we already stored this event.
  try {
    await eventRef.create({ kind: event.kind, channel, senderId: event.senderId, username: event.username ?? "", text: event.text.slice(0, 500), mediaId: event.mediaId ?? "", status: "processing", createdAt: now, synced: false });
  } catch {
    return null;
  }

  const contactRef = brandCol(bid, "contacts").doc(event.senderId);
  const contact = ((await contactRef.get()).data() ?? {}) as ContactState & { tags?: string[]; username?: string };
  const stats = (await brandCol(bid, "stats").doc("hour_" + Math.floor(now / HOUR)).get()).data();
  const settings = { ...config.settings, sentThisHour: Number(stats?.sent) || 0 };
  const rules = await loadRules(bid);
  // Mid-conversation with the agent (it wrote within 24 h): the reply goes to the agent, not to a keyword rule.
  const conversation = event.kind === "dm" && config.ai.enabled &&
    inConversation((await brandCol(bid, "threads").doc(event.senderId).get()).data(), now);
  let decision = decide(event, rules, contact, settings, now, Math.random, { conversation });
  // The AI agent answers DMs no keyword rule handled, replaces the generic welcome / catch-all DM rules, and owns live conversations.
  if (event.kind === "dm") {
    const generic = decision.kind === "replied" && rules.some((r) => r.id === decision.ruleId && (r.trigger === "dm_welcome" || r.trigger === "dm_default"));
    const live = decision.kind === "ignored" && decision.reason === IN_CONVERSATION;
    if (generic || live || (decision.kind === "ignored" && decision.reason === "no rule matched")) {
      const ai = await aiDecide(config, event, now);
      if (ai && (ai.kind !== "ignored" || decision.kind === "ignored")) decision = ai;
      // The agent could not answer (off, capped, provider down): the keyword rules answer as they would have.
      if (live && (!ai || ai.kind === "ignored")) {
        const fallback = decide(event, rules, contact, settings, now);
        if (fallback.kind !== "ignored") decision = fallback;
      }
    }
  }

  // Public comments no keyword rule handled: the comment agent answers by intent (thanks / question) or flags negatives.
  if (event.kind === "comment" && decision.kind === "ignored" && decision.reason === "no rule matched") {
    const ai = await commentDecide(config, event, now);
    if (ai && (ai.kind !== "ignored" || ai.flag)) decision = ai;
  }

  // A step the platform cannot deliver (an Instagram private reply on LinkedIn, ...) is dropped instead of failing the whole reply.
  const deliverable = decision.steps.filter((st) => supportsStep(channel, st, config.linkedin.dmEnabled));
  if (deliverable.length !== decision.steps.length) {
    decision = deliverable.length ? { ...decision, steps: deliverable } : { ...decision, kind: "ignored", steps: [], reason: `${decision.reason} · nothing ${platformLabel(channel)} can deliver` };
  }
  let status: string = decision.flag ? "flagged" : decision.kind === "ignored" ? "ignored" : canSend(config, channel) ? "sent" : "dry-run";
  let error = "";
  if (decision.steps.length && status === "sent") {
    if (await breakerOpen(bid, channel, now)) {
      status = "paused";
      error = "circuit breaker open: too many recent API errors";
    } else {
      try {
        for (const [i, step] of decision.steps.entries()) {
          if (i > 0 && decision.pauseMs) await new Promise((r) => setTimeout(r, decision.pauseMs));
          await senderFor(config, channel)(step);
        }
        await brandCol(bid, "stats").doc("hour_" + Math.floor(now / HOUR)).set({ sent: FieldValue.increment(decision.steps.length), hour: Math.floor(now / HOUR) }, { merge: true });
      } catch (e) {
        status = "failed";
        error = (e as Error).message.slice(0, 300);
        await recordFailure(config, channel, e, now);
      }
    }
  }

  // A keyword rule's private reply opens a chat too: remember it, so the agent can carry on when the person answers.
  const priv = decision.steps.find((st) => st.type === "private_reply");
  if (event.kind === "comment" && decision.ruleId && priv?.text && (status === "sent" || status === "dry-run")) {
    // A rule tagged "consent-asked" (office-comment) asks "shall I register you?" in its private reply: a yes counts as consent.
    await seedRuleReply(bid, event, priv.text, now, decision.tags.includes("consent-asked")).catch(() => undefined);
  }
  // Same for a DM / story-reply rule tagged "consent-asked" (office-dm, office-story): the answer goes to the agent's intake.
  const firstDm = decision.steps.find((st) => st.type === "dm");
  if ((event.kind === "dm" || event.kind === "story_reply") && decision.ruleId && decision.tags.includes("consent-asked") && firstDm?.text &&
      (status === "sent" || status === "dry-run")) {
    await seedRuleReply(bid, event, firstDm.text, now, true, event.kind === "dm" ? "" : "(reply to our story)").catch(() => undefined);
  }

  if (decision.flag === "negative") {
    await alertAdmin(config, `Negative ${platformLabel(channel)} comment`, `${event.username ? "@" + event.username : event.senderId} wrote under a post: "${event.text.slice(0, 300)}". Nothing was sent or liked. Comment id ${event.commentId ?? ""}.`).catch(() => undefined);
  }
  const sentOrWould = status === "sent" || status === "dry-run";
  const update: Record<string, unknown> = {
    seenBefore: true, lastSeenAt: now, username: event.username ?? contact.username ?? "", lastText: event.text.slice(0, 200),
    ...(decision.kind === "opt_out" && sentOrWould ? { optedOut: true } : {}),
    ...(decision.kind === "handoff" && sentOrWould ? { handoffUntil: now + config.settings.handoffHours * HOUR } : {}),
    ...(decision.ruleId && sentOrWould ? { [`lastRuleAt.${decision.ruleId}`]: now } : {}),
    ...(decision.tags.length && sentOrWould ? { tags: FieldValue.arrayUnion(...decision.tags) } : {}),
  };
  await contactRef.set({ ...flatten(update) }, { merge: true }).catch(() => undefined);
  await eventRef.update({ status, reason: decision.reason, ruleId: decision.ruleId ?? "", ruleName: decision.ruleName ?? "", replies: decision.steps.map((s) => s.text ?? "").filter(Boolean).join(" ‖ ").slice(0, 500), error, synced: false, processedAt: Date.now() });
  return decision;
}

async function seedRuleReply(bid: string, event: IgEvent, reply: string, now: number, consentAsked = false, label?: string): Promise<void> {
  const ref = brandCol(bid, "threads").doc(event.senderId);
  const t = (await ref.get()).data() ?? {};
  const turns = seedFromComment(Array.isArray(t.turns) ? t.turns : [], event.text, reply, now, label);
  await ref.set({ turns, at: now, lastAgentAt: now, closed: false, nudges: 0, state: { ...(t.state ?? {}), awaiting: "reply", ...(consentAsked ? { consentAsked: true } : {}) },
    ...(event.username ? { username: event.username } : {}) }, { merge: true });
}

/** dotted keys in `update` (lastRuleAt.<id>) are written as nested maps so merge keeps siblings. */
function flatten(update: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(update)) {
    const [head, tail] = k.split(".");
    if (tail) out[head] = { ...((out[head] as object) ?? {}), [tail]: v };
    else out[k] = v;
  }
  return out;
}

/** One breaker per platform: WhatsApp or LinkedIn errors no longer pause Instagram (Instagram keeps the original "errors" doc). */
export const errorsDoc = (channel: Channel) => (channel === "instagram" ? "errors" : `errors_${channel}`);

async function breakerOpen(bid: string, channel: Channel, now: number): Promise<boolean> {
  const snap = await brandCol(bid, "stats").doc(errorsDoc(channel)).get();
  const d = snap.data();
  return !!d && Number(d.count) >= BREAKER_ERRORS && now - Number(d.lastAt) < HOUR;
}

async function recordFailure(config: IgConfig, channel: Channel, e: unknown, now: number): Promise<void> {
  const ref = brandCol(config.brandId, "stats").doc(errorsDoc(channel));
  const d = (await ref.get()).data();
  const fresh = d && now - Number(d.lastAt) < HOUR;
  const count = (fresh ? Number(d?.count) : 0) + 1;
  await ref.set({ count, lastAt: now, lastError: (e as Error).message.slice(0, 300) });
  const permanent = ((e instanceof GraphError || e instanceof WaError) && (e.code === 190 || e.status === 401)) || (e instanceof LiError && e.status === 401);
  if (count === BREAKER_ERRORS || permanent) await alertAdmin(config, `${platformLabel(channel)}: ${permanent ? "access token rejected" : "replies paused"}`, (e as Error).message);
}
