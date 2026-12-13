/**
 * agentAdapter: the HTTPS side of the AI agent's AppAdapter (plan G1, 30 Nov 2026). After the agent moves to its own Google project
 * ("social-agent"), this is the only way it reaches ProHost: POST { op, args } with a Google ID token in `Authorization: Bearer`.
 * The token must be issued for this function's URL (`audience`) to a caller on the allow-list (the agent's runtime account), both
 * kept in `app_config/agent_adapter` (server-only). Runs as run-ig, which already has the Play catalogue, Firestore and FCM access
 * these operations need. Read-only on ProHost data apart from the mail queue and the lead recording ProHost already does today.
 */
import { readAgentOffers } from "./agentOffers";
import * as logger from "firebase-functions/logger";
import { onRequest } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { googleApis } from "../lib/googleApis";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";
import { sendEmail } from "../lib/email";
import { whatsAppStatusLine, WA_DOC } from "../lib/whatsappAlerts";
import { lookupAccountInsight } from "./accountInsight";
import { loadListingRows } from "./listingRows";
import { leadFromDoc, needsRecording } from "../website/officeLeadSync";
import { ownerAlertText, recordOfficeLead } from "../website/officeLeads";
import { RELEASE_KNOWLEDGE } from "./releaseKnowledge.generated";
import { readContentKnowledge } from "./agentContent";
import { entryId } from "../website/addressBook";

export const ADAPTER_DOC = "agent_adapter";
// 2 (13 Dec 2026): `suppressed`, for the prospect research agent that moved to the agent's project.
export const ADAPTER_VERSION = 2;
/** Most addresses one `suppressed` call may ask about. */
export const SUPPRESSED_MAX = 200;

export interface AdapterSettings {
  /** The URL the agent asks Google to issue its ID token for (this function's Cloud Run URL). */
  audience: string;
  /** Service-account emails allowed to call (the agent project's runtime account). */
  callers: string[];
  /** Addresses sendAdminMail may write to (ProHost's admin inbox). */
  mailTo: string[];
}

export function settingsFrom(d: Record<string, unknown> | undefined): AdapterSettings {
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().toLowerCase()) : []);
  const mailTo = list(d?.mailTo);
  return { audience: typeof d?.audience === "string" ? d.audience.trim() : "", callers: list(d?.callers), mailTo: mailTo.length ? mailTo : ["admin@pro-host.tech"] };
}

/** Why a verified token's claims may not call, or null when they may (pure; unit-tested). */
export function refusal(claims: { email?: unknown; email_verified?: unknown } | undefined, s: AdapterSettings): string | null {
  if (!s.audience || !s.callers.length) return "adapter not configured";
  if (!claims) return "no token";
  const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
  if (!email || claims.email_verified !== true) return "token has no verified email";
  if (!s.callers.includes(email)) return "caller not allowed";
  return null;
}

export interface AdapterDeps {
  readOffers: () => Promise<unknown>;
  loadListings: () => Promise<unknown>;
  lookupInsight: (email: string, now: number) => Promise<unknown>;
  sendMail: (mail: { to: string; subject: string; html: string; headers?: Record<string, string> }) => Promise<unknown>;
  recordLead: (doc: Record<string, unknown>, now: number) => Promise<unknown>;
  health: () => Promise<unknown>;
  knowledge: () => Promise<unknown>;
  /** Stores the agent's renewed Instagram token as ProHost's copy (the content studio's igmedia / iginsights / igpublish). */
  setStudioToken: (t: { accessToken: string; tokenExpiresAt: number; igUserId: string }, now: number) => Promise<unknown>;
  /** Of these (normalised) addresses, the ones the address book marks unsubscribed. */
  suppressedEmails: (emails: string[]) => Promise<string[]>;
}

export class AdapterError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Runs one operation (pure dispatch; unit-tested with fakes). */
export async function runOp(op: unknown, rawArgs: unknown, s: AdapterSettings, deps: AdapterDeps, now: number): Promise<unknown> {
  const args = obj(rawArgs);
  switch (op) {
    case "version": return { version: ADAPTER_VERSION };
    case "readOffers": return deps.readOffers();
    case "loadListings": return deps.loadListings();
    case "lookupInsight": {
      const email = typeof args.email === "string" ? args.email.trim().slice(0, 254) : "";
      if (!email) throw new AdapterError(400, "email required");
      return deps.lookupInsight(email, now);
    }
    case "sendAdminMail": {
      const to = typeof args.to === "string" ? args.to.trim().toLowerCase() : "";
      if (!s.mailTo.includes(to)) throw new AdapterError(403, "recipient not allowed");
      const subject = typeof args.subject === "string" ? args.subject.slice(0, 300) : "";
      const html = typeof args.html === "string" ? args.html.slice(0, 200_000) : "";
      if (!subject || !html) throw new AdapterError(400, "subject and html required");
      const headers = Object.fromEntries(Object.entries(obj(args.headers)).filter(([, v]) => typeof v === "string").slice(0, 10)) as Record<string, string>;
      await deps.sendMail({ to, subject, html, ...(Object.keys(headers).length ? { headers } : {}) });
      return { queued: true };
    }
    case "recordLead": {
      const doc = obj(args.lead);
      if (!needsRecording({ ...doc, recordedFor: undefined })) throw new AdapterError(400, "lead incomplete");
      return deps.recordLead(doc, now);
    }
    case "health": return deps.health();
    case "knowledge": return deps.knowledge();
    // 10 Dec 2026 (G4): the agent is the only one that renews @prohost.app's Instagram token (two renewals of one token could cut
    // each other off); it hands each renewed token to ProHost for the content studio. Never logged or returned.
    case "studioToken": {
      const accessToken = typeof args.accessToken === "string" ? args.accessToken.trim() : "";
      const igUserId = typeof args.igUserId === "string" ? args.igUserId.trim() : "";
      const tokenExpiresAt = Number(args.tokenExpiresAt) || 0;
      if (accessToken.length < 20 || accessToken.length > 2000 || /\s/.test(accessToken) || !igUserId) throw new AdapterError(400, "token and account required");
      if (tokenExpiresAt <= now) throw new AdapterError(400, "token already expired");
      return deps.setStudioToken({ accessToken, tokenExpiresAt, igUserId }, now);
    }
    // 13 Dec 2026: the prospect research agent (now in the agent's project) drops public addresses that unsubscribed from ProHost's
    // mail. It only learns which of the addresses it already holds are unsubscribed; nothing else about the address book.
    case "suppressed": {
      if (!Array.isArray(args.emails)) throw new AdapterError(400, "emails required");
      const emails = [...new Set(args.emails.filter((e): e is string => typeof e === "string")
        .map((e) => e.trim().toLowerCase()).filter((e) => e.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))];
      if (emails.length > SUPPRESSED_MAX) throw new AdapterError(400, `at most ${SUPPRESSED_MAX} addresses`);
      if (!emails.length) return { suppressed: [] };
      const hit = new Set(await deps.suppressedEmails(emails));
      return { suppressed: emails.filter((e) => hit.has(e)) };
    }
    default: throw new AdapterError(400, "unknown op");
  }
}

const LIVE_DEPS: AdapterDeps = {
  readOffers: () => readAgentOffers(),
  loadListings: loadListingRows,
  lookupInsight: lookupAccountInsight,
  sendMail: (mail) => sendEmail(mail),
  // The agent claims the lead in its own project and sends the owner's Instagram DM itself with `alert`.
  recordLead: async (doc, now) => {
    const lead = leadFromDoc(doc);
    return { ...(await recordOfficeLead(lead, now)), alert: ownerAlertText(lead) };
  },
  health: async () => ({ whatsappAlerts: whatsAppStatusLine((await getFirestore().collection("app_config").doc(WA_DOC).get()).data()) }),
  // Release notes plus what ProHost has published (agentContent.ts); the agent folds `release` into every brand prompt.
  knowledge: async () => ({ release: [RELEASE_KNOWLEDGE, await readContentKnowledge()].filter(Boolean).join("\n\n") }),
  setStudioToken: async (t, now) => {
    const ref = getFirestore().collection("app_config").doc("instagram");
    const cur = String((await ref.get()).get("igUserId") ?? "");
    // Only for the same Instagram account the studio publishes to.
    if (cur && cur !== t.igUserId) throw new AdapterError(403, "different Instagram account");
    await ref.set({ accessToken: t.accessToken, tokenExpiresAt: t.tokenExpiresAt, tokenRefreshedAt: now, tokenFrom: "social-agent", ...(cur ? {} : { igUserId: t.igUserId }) }, { merge: true });
    return { stored: true, daysLeft: Math.floor((t.tokenExpiresAt - now) / 86_400_000) };
  },
  suppressedEmails: async (emails) => {
    const db = getFirestore();
    const snaps = await db.getAll(...emails.map((e) => db.collection("mailing_list").doc(entryId(e))));
    return emails.filter((_e, i) => snaps[i].exists && snaps[i].get("subscribed") === false);
  },
};

let cached: { at: number; s: AdapterSettings } | null = null;
async function settings(now: number): Promise<AdapterSettings> {
  if (cached && now - cached.at < 60_000) return cached.s;
  const s = settingsFrom((await getFirestore().collection("app_config").doc(ADAPTER_DOC).get()).data());
  cached = { at: now, s };
  return s;
}

let oauthClient: InstanceType<ReturnType<typeof googleApis>["auth"]["OAuth2"]> | null = null;
const oauth = () => (oauthClient ??= new (googleApis().auth).OAuth2());

export const agentAdapter = onRequest({ ...runAs("ig"), cors: false, memory: "512MiB", timeoutSeconds: 120 }, async (req, res) => {
  const now = Date.now();
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ error: "method not allowed" }); return; }
  const s = await settings(now);
  const bearer = String(req.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  let claims: { email?: unknown; email_verified?: unknown } | undefined;
  if (bearer && s.audience) {
    try { claims = (await oauth().verifyIdToken({ idToken: bearer, audience: s.audience })).getPayload(); } catch { claims = undefined; }
  }
  const why = refusal(claims, s);
  if (why) { logger.warn("agent_adapter_refused", { why }); res.status(why === "adapter not configured" ? 503 : 401).json({ error: why }); return; }
  const body = obj(req.body);
  try {
    res.status(200).json({ ok: true, result: await runOp(body.op, body.args, s, LIVE_DEPS, now) });
  } catch (e) {
    const status = e instanceof AdapterError ? e.status : 500;
    logger[status >= 500 ? "error" : "warn"]("agent_adapter_op_failed", { op: String(body.op).slice(0, 40), status, message: (e as Error).message.slice(0, 200) });
    res.status(status).json({ error: status >= 500 ? "failed" : (e as Error).message });
  }
});
