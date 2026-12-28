/**
 * Agent codes (docs/SALES_API.md, "Agent codes"): every sales agent has one personal code and link, made by this server when the
 * console creates the agent (`salesAdapter` op `ensureAgentCode`); nobody types or picks one. A person who opens the link
 * (https://pro-host.tech/c/<CODE>) or types the code before their first subscription is linked to the code's agent
 * (`sales_attributions/{uid}`, via "code"), and the app then offers them the stores' new-customer offer.
 *
 * Rules (pure functions, unit-tested; the callable is `claimAgentCode`):
 *  - The code's owner gets the account, also when another agent had it: the earlier link is kept in the account's history.
 *  - One code per account: the first code stays (only a console admin can move the account, `retagAgent`).
 *  - Only before the first subscription: an account that ever subscribed through a store can't take a code.
 *  - The code never carries a price or a discount: those live only in Google Play and App Store Connect.
 */
import { randomInt } from "crypto";
import * as logger from "firebase-functions/logger";
import { HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { onCall } from "../lib/callable";
import { runAs } from "../lib/runtimeIdentity";
import { SUBSCRIPTIONS } from "../billing/subscriptionService";
import { PAYMENTS } from "./paymentsLedger";

export const SALES_CODES = "sales_codes";
const ATTRIBUTIONS = "sales_attributions";
const RATE = "sales_rate";
/** Where an agent's link points; the app opens it (App Links / Universal Links), otherwise the website's page. */
export const CODE_LINK_BASE = "https://pro-host.tech/c/";
/** Codes one account may try per hour. */
export const CLAIMS_PER_HOUR = 20;

const CODE = /^[A-Z]{2,10}[0-9]{2,5}$/;

/** "MAYA27" from "maya 27", "MAYA-27" or the pasted link; null when it can't be an agent code. */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const link = /\/c\/([^/?#\s]+)/i.exec(raw);
  const s = (link ? link[1] : raw).toUpperCase().replace(/[\s_-]/g, "");
  return CODE.test(s) ? s : null;
}

/** Arabic letters in Latin, so a name written in Arabic still gives a readable code. */
const ARABIC: Record<string, string> = {
  "ا": "A", "أ": "A", "إ": "I", "آ": "A", "ب": "B", "ت": "T", "ث": "TH", "ج": "J", "ح": "H", "خ": "KH", "د": "D", "ذ": "Z", "ر": "R", "ز": "Z",
  "س": "S", "ش": "SH", "ص": "S", "ض": "D", "ط": "T", "ظ": "Z", "ع": "A", "غ": "GH", "ف": "F", "ق": "K", "ك": "K", "ل": "L", "م": "M", "ن": "N",
  "ه": "H", "ة": "A", "و": "W", "ي": "Y", "ى": "A", "ئ": "E", "ؤ": "O",
};

/** The letters a code starts with: the first name (first word with two or more letters), at most 8; "PRO" when there are none. */
export function codeBase(name: string): string {
  for (const word of name.normalize("NFD").split(/[\s.,_-]+/)) {
    const latin = [...word.normalize("NFC")].map((c) => ARABIC[c] ?? c).join("").normalize("NFD").toUpperCase().replace(/[^A-Z]/g, "");
    if (latin.length >= 2) return latin.slice(0, 8);
  }
  return "PRO";
}

/** What the buyer sees beside the code: the agent's first name only. */
export function codeLabel(name: string): string {
  return (name.trim().split(/\s+/)[0] ?? "").slice(0, 30);
}

/** The [attempt]-th candidate: two digits first, more once those are taken. */
export function candidateCode(base: string, attempt: number, rnd: (max: number) => number = randomInt): string {
  const digits = attempt < 6 ? 2 : attempt < 12 ? 3 : 4;
  const low = 10 ** (digits - 1);
  return `${base}${low + rnd(9 * low)}`;
}

export interface CodeRow { code: string; agentId: string; label: string; active: boolean; createdAt: number; updatedAt: number }

export const codeView = (r: CodeRow, created: boolean) => ({
  code: r.code, url: CODE_LINK_BASE + r.code, label: r.label, active: r.active, created, created_at: new Date(r.createdAt).toISOString(),
});

export interface CodeLink { agentId: string; leadId: string; via: string; code: string | null }

export type CodeOutcome = "linked" | "already_linked" | "locked" | "not_new" | "invalid";

/** What a claim does (pure). [found] is the typed code's row, [link] the account's agent now, [subscribed] whether it ever subscribed. */
export function codeDecision(found: Pick<CodeRow, "code" | "active"> | null, link: CodeLink | null, subscribed: boolean): CodeOutcome {
  if (link?.code) return found?.code === link.code ? "already_linked" : "locked";
  if (subscribed) return "not_new";
  return found?.active ? "linked" : "invalid";
}

/** The attribution a linked claim writes (pure). The same agent keeps the lead; another agent's lead is not theirs. */
export function linkedAttribution(row: Pick<CodeRow, "code" | "agentId">, link: CodeLink | null, userCode: string | null, source: CodeSource, now: number) {
  const same = link?.agentId === row.agentId;
  return {
    next: { agentId: row.agentId, leadId: same ? link!.leadId : "", userCode, via: "code", code: row.code, source, at: now },
    previous: link && !same ? { agentId: link.agentId, leadId: link.leadId, until: now } : null,
  };
}

export type CodeSource = "link" | "typed" | "agent";
const sourceOf = (v: unknown): CodeSource => (v === "link" || v === "agent" ? v : "typed");

/** What the app shows on the Premium page. `eligible`: the new-customer offer may be shown; `locked`: a code was already used. */
export interface CodeState { code: string | null; label: string; eligible: boolean; locked: boolean }
export const NO_CODE: CodeState = { code: null, label: "", eligible: false, locked: false };

/** The account's state (pure). An account its agent linked by hand gets that agent's active code without typing it. */
export function codeState(link: CodeLink | null, own: CodeRow | null, agentCode: CodeRow | null, subscribed: boolean): CodeState {
  if (!link || subscribed) return NO_CODE;
  if (link.code) return { code: link.code, label: own?.label ?? "", eligible: true, locked: true };
  return agentCode?.active ? { code: agentCode.code, label: agentCode.label, eligible: true, locked: false } : NO_CODE;
}

// ---- Firestore ----

type Db = FirebaseFirestore.Firestore;

export function rowOf(d: Record<string, unknown> | undefined): CodeRow | null {
  if (!d || typeof d.code !== "string" || typeof d.agentId !== "string") return null;
  return { code: d.code, agentId: d.agentId, label: String(d.label ?? ""), active: d.active !== false, createdAt: Number(d.createdAt ?? 0), updatedAt: Number(d.updatedAt ?? 0) };
}

function linkOfDoc(d: Record<string, unknown> | undefined): CodeLink | null {
  const agentId = typeof d?.agentId === "string" ? d.agentId : "";
  if (!agentId) return null;
  return { agentId, leadId: String(d?.leadId ?? ""), via: String(d?.via ?? ""), code: d?.via === "code" && typeof d.code === "string" ? d.code : null };
}

export async function codeOfAgent(agentId: string, db: Db = getFirestore()): Promise<CodeRow | null> {
  const s = await db.collection(SALES_CODES).where("agentId", "==", agentId).limit(1).get();
  return rowOf(s.docs[0]?.data());
}

/**
 * How a code is asked for. `active: false` makes it switched off: the console reserves it for a marketer's papers before they have an account
 * (their contract and certificate carry it), under the papers' own key, and nobody else ever gets it. `reservedBy` is that key, once the
 * account opens: the reserved code becomes the agent's, still off until the console switches it on.
 */
export interface CodeAsk { active?: boolean; reservedBy?: string | null }

/** The agent's code, made now if they have none. Safe to call again and at the same time (read and create in one transaction). */
export async function ensureAgentCode(agentId: string, name: string, now: number, db: Db = getFirestore(), ask: CodeAsk = {}): Promise<{ row: CodeRow; created: boolean }> {
  const base = codeBase(name);
  const of = (id: string) => db.collection(SALES_CODES).where("agentId", "==", id).limit(1);
  for (let attempt = 0; attempt < 18; attempt++) {
    const code = candidateCode(base, attempt);
    const ref = db.collection(SALES_CODES).doc(code);
    const got = await db.runTransaction(async (tx) => {
      const existing = rowOf((await tx.get(of(agentId))).docs[0]?.data());
      if (existing) return { row: existing, created: false };
      const kept = ask.reservedBy ? rowOf((await tx.get(of(ask.reservedBy))).docs[0]?.data()) : null;
      if (kept) {
        const row: CodeRow = { ...kept, agentId, label: codeLabel(name), updatedAt: now };
        tx.set(db.collection(SALES_CODES).doc(kept.code), row);
        return { row, created: false };
      }
      if ((await tx.get(ref)).exists) return null;
      const row: CodeRow = { code, agentId, label: codeLabel(name), active: ask.active !== false, createdAt: now, updatedAt: now };
      tx.create(ref, row);
      return { row, created: true };
    });
    if (got) {
      if (got.created) logger.info("sales_code_created", { agent: agentId, code });
      return got;
    }
  }
  throw new Error("ensureAgentCode: no free code");
}

/** Switches an agent's code on or off for new people; accounts already linked keep their agent. Null when they have no code. */
export async function setCodeActive(agentId: string, active: boolean, now: number, db: Db = getFirestore()): Promise<CodeRow | null> {
  const row = await codeOfAgent(agentId, db);
  if (!row) return null;
  if (row.active !== active) await db.collection(SALES_CODES).doc(row.code).update({ active, updatedAt: now });
  return { ...row, active, updatedAt: row.active === active ? row.updatedAt : now };
}

/** Whether the account ever subscribed through a store (test purchases don't count): the stores' offers are for new customers only. */
export async function everSubscribed(uid: string, db: Db = getFirestore()): Promise<boolean> {
  const paid = await db.collection(PAYMENTS).where("uid", "==", uid).limit(20).get();
  if (paid.docs.some((d) => d.get("test") !== true && ["purchase", "renewal"].includes(String(d.get("type"))))) return true;
  const subs = await db.collection(SUBSCRIPTIONS).where("userId", "==", uid).limit(10).get();
  return subs.docs.some((d) => String(d.get("environment") ?? "Production").toLowerCase() !== "sandbox" && d.get("isTest") !== true);
}

export async function readCodeState(uid: string, db: Db = getFirestore()): Promise<CodeState> {
  const link = linkOfDoc((await db.collection(ATTRIBUTIONS).doc(uid).get()).data());
  if (!link) return NO_CODE;
  const [own, agentCode, subscribed] = await Promise.all([
    link.code ? db.collection(SALES_CODES).doc(link.code).get().then((s) => rowOf(s.data())) : null,
    link.code ? null : codeOfAgent(link.agentId, db),
    everSubscribed(uid, db),
  ]);
  return codeState(link, own, agentCode, subscribed);
}

export async function claimCode(uid: string, code: string | null, source: CodeSource, now: number, db: Db = getFirestore()): Promise<CodeOutcome> {
  const profile = await db.collection("user_profiles").doc(uid).get();
  if (!profile.exists) throw new HttpsError("failed-precondition", "Finish registering first.");
  const userCode = typeof profile.get("displayCode") === "string" ? (profile.get("displayCode") as string) : null;
  const subscribed = await everSubscribed(uid, db);
  const attrRef = db.collection(ATTRIBUTIONS).doc(uid);
  const outcome = await db.runTransaction(async (tx) => {
    const found = code ? rowOf((await tx.get(db.collection(SALES_CODES).doc(code))).data()) : null;
    const link = linkOfDoc((await tx.get(attrRef)).data());
    const decided = codeDecision(found, link, subscribed);
    if (decided === "linked" && found) {
      const { next, previous } = linkedAttribution(found, link, userCode, source, now);
      if (link) tx.update(attrRef, { ...next, ...(previous ? { previous: FieldValue.arrayUnion(previous), movedFrom: previous.agentId } : {}) });
      else tx.create(attrRef, next);
    }
    return decided;
  });
  logger.info("sales_code_claim", { outcome, source, account: userCode });
  return outcome;
}

/** False when the account used up this hour's tries (codes are not meant to be guessed). */
async function takeClaimSlot(uid: string, now: number, db: Db = getFirestore()): Promise<boolean> {
  const ref = db.collection(RATE).doc(`code_${uid}_${Math.floor(now / 3_600_000)}`);
  return db.runTransaction(async (tx) => {
    const n = Number((await tx.get(ref)).get("claims") ?? 0);
    if (n >= CLAIMS_PER_HOUR) return false;
    tx.set(ref, { claims: n + 1, expiresAt: now + 2 * 3_600_000 });
    return true;
  });
}

/**
 * The app's one call: with `code`, claims it; without, only reads. Answers the outcome (null when only reading) and what the Premium
 * page shows now. It never says which agent an account belongs to beyond the first name on the code itself.
 */
export const claimAgentCode = onCall({ ...runAs("auth") }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const data = (request.data ?? {}) as { code?: unknown; source?: unknown };
  let outcome: CodeOutcome | null = null;
  if (typeof data.code === "string" && data.code.trim()) {
    const now = Date.now();
    if (!(await takeClaimSlot(uid, now))) throw new HttpsError("resource-exhausted", "Too many tries. Please try again later.");
    outcome = await claimCode(uid, normalizeCode(data.code), sourceOf(data.source), now);
  }
  return { outcome, ...(await readCodeState(uid)) };
});
