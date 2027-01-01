/**
 * salesAdapter: the app side of the ProHost sales agent platform (spec "ProHost sales agent platform: developer spec", Part B;
 * contract in docs/SALES_API.md). The sales console (Part A, in the social agent's Google project) calls
 * POST { op, args } with a Google ID token in `Authorization: Bearer`, issued for this function's URL to the console's runtime
 * service account; both are kept in server-only `app_config/sales_adapter` (no key files anywhere).
 *
 * Rules it keeps:
 *  - Accounts are named by display code (`U-XXXXXX`), never by UID.
 *  - Every call carries `agent_id` and `lead_id` and is logged (`sales_api_log`, server-only).
 *  - It never publishes, deletes or changes a price, and never reads an account that isn't linked to an agent, except B1's
 *    masked pre-link lookup.
 *  - Payment fields come only from the verified ledger (`sales/paymentsLedger.ts`).
 */
import * as logger from "firebase-functions/logger";
import { onRequest } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";
import { bearerClaims, callerRefusal, CallerClaims, emailList } from "../lib/serviceCaller";
import { PAYMENTS, PaymentEvent } from "./paymentsLedger";
import { AccountFacts, ListingCounts, lookupView, statusView, userCodeOf } from "./salesView";
import {
  EmailInviteOutcome, InviteRequest, inviteByEmail, inviteById, inviteRequestOf, InviteRow, inviteView, INVITES_PER_HOUR, joinedUids,
  inviteByPhone, listInvites, PhoneInviteOutcome, resendEmailInvite, resendPhoneInvite, SENDS_PER_DAY, sendsToday,
} from "./salesInvites";
import { DISPLAY_CODES_COLLECTION } from "../lib/displayCode";
import { CodeAsk, CodeRow, codeView, ensureAgentCode, setCodeActive } from "./agentCodes";
import { JoinPerson, personOfPass, RequestStatus, setRequestStatus } from "./incentiveProgram";
import { mailPaper, PaperMailKind, PaperMailRequest, paperMailOf, takePaperMailSlot } from "./paperMail";
import { createDraft, DraftFields, draftFieldsOf, DRAFTS_PER_ACCOUNT_PER_DAY, PhotoKind, photosOf, recentDrafts, todayUtc } from "./salesDrafts";

export const SALES_DOC = "sales_adapter";
export const SALES_API_VERSION = 1;
export const ATTRIBUTIONS = "sales_attributions";
export const API_LOG = "sales_api_log";
const RATE = "sales_rate";
/** Most accounts one getStatus call may ask about. */
export const STATUS_MAX = 100;
/** B1 lookups one agent may make per hour (account codes are not meant to be guessed). */
export const LOOKUPS_PER_HOUR = 120;

export interface SalesSettings {
  audience: string;
  callers: string[];
  /** B6: where verified payment events are POSTed, and the audience of the ID token ProHost sends with them. */
  pushUrl: string;
  pushAudience: string;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function salesSettingsFrom(d: Record<string, unknown> | undefined): SalesSettings {
  return { audience: str(d?.audience), callers: emailList(d?.callers), pushUrl: str(d?.pushUrl), pushAudience: str(d?.pushAudience) };
}

export function salesRefusal(claims: CallerClaims, s: SalesSettings): string | null {
  return callerRefusal(claims, s);
}

export class SalesError extends Error {
  constructor(public status: number, public code: string, message?: string) { super(message ?? code); }
}

/** The console's agent and lead ids: opaque, short, safe as document-id parts. */
const ID = /^[A-Za-z0-9._:-]{1,80}$/;
/** What a code is reserved under before its agent has an account: only such a code can be handed on. */
const RESERVED = /^N-[A-Z0-9]{8}$/;

export interface CallContext { agentId: string; leadId: string; asAdmin: boolean }

/** [leadOptional]: calls about an agent, not a lead (agent codes; moving an account that came with a code). */
export function contextOf(args: Record<string, unknown>, leadOptional = false): CallContext {
  const agentId = str(args.agent_id);
  const leadId = str(args.lead_id);
  if (!ID.test(agentId)) throw new SalesError(400, "agent_id_required", "agent_id required (1-80 of A-Z a-z 0-9 . _ : -)");
  if (!ID.test(leadId) && !(leadOptional && leadId === "")) throw new SalesError(400, "lead_id_required", "lead_id required (1-80 of A-Z a-z 0-9 . _ : -)");
  return { agentId, leadId, asAdmin: args.as_admin === true };
}

/** `via`: how the account came to the agent ("code": its person used the agent's own code). */
export interface Attribution { agentId: string; leadId: string; via?: string }

export type TagDecision = "create" | "same" | "conflict" | "reassign";

/** B5: one agent per account. The same agent again changes nothing; another agent is a conflict unless an admin reassigns. */
export function tagDecision(existing: Attribution | null, toAgent: string, reassign: boolean): TagDecision {
  if (!existing) return "create";
  if (existing.agentId === toAgent) return "same";
  return reassign ? "reassign" : "conflict";
}

/** What tagging writes (or would write) for one account. */
export interface TagRequest { uid: string; code: string; agentId: string; leadId: string; via: "tag" | "admin_reassign"; reason: string | null }

export interface UserRow extends AccountFacts { uid: string }

export interface SalesDeps {
  /** The accounts behind these codes (codes not found are absent). */
  usersByCode: (codes: string[]) => Promise<Map<string, UserRow>>;
  attributions: (uids: string[]) => Promise<Map<string, Attribution>>;
  listingCounts: (uid: string) => Promise<ListingCounts>;
  payments: (uid: string) => Promise<PaymentEvent[]>;
  /** False when the agent used up this hour's lookups. */
  takeLookupSlot: (agentId: string, now: number) => Promise<boolean>;
  /** False when the agent used up this hour's invites. */
  takeInviteSlot: (agentId: string, now: number) => Promise<boolean>;
  inviteByEmail: (req: InviteRequest & { email: string }, ctx: CallContext, now: number) => Promise<EmailInviteOutcome>;
  invites: (agentId: string | null) => Promise<InviteRow[]>;
  inviteById: (inviteId: string) => Promise<InviteRow | null>;
  joinedUids: (uids: string[]) => Promise<Set<string>>;
  resendEmailInvite: (row: InviteRow, now: number) => Promise<{ expiresAt: number; mailQueued: boolean }>;
  inviteByPhone: (req: InviteRequest & { phone: string }, ctx: CallContext, now: number) => Promise<PhoneInviteOutcome>;
  resendPhoneInvite: (row: InviteRow, now: number) => Promise<{ expiresAt: number; joinUrl: string }>;
  /** B4: agent drafts made for this account by this agent in the last day. */
  recentDrafts: (uid: string, agentId: string, now: number) => Promise<number>;
  /** B4: writes the photos and a new DRAFT listing; returns its L- code. */
  createDraft: (uid: string, ownerName: string, fields: DraftFields, photos: Array<{ bytes: Buffer; kind: PhotoKind }>, agent: Attribution, now: number) => Promise<string>;
  log: (entry: { op: string; ctx: CallContext | null; codes: string[]; outcome: string; now: number }) => Promise<void>;
  /** Agent codes (agentCodes.ts): the agent's code, made now when they have none; and switching it on or off. */
  ensureCode: (agentId: string, name: string, now: number, ask?: CodeAsk) => Promise<{ row: CodeRow; created: boolean }>;
  setCodeActive: (agentId: string, active: boolean, now: number) => Promise<CodeRow | null>;
  /** Agent papers (paperMail.ts): counts one email (false: enough for now), and queues it (false: it wasn't). */
  takePaperMailSlot: (to: string, now: number, kind?: PaperMailKind) => Promise<boolean>;
  mailPaper: (r: PaperMailRequest) => Promise<boolean>;
  /** Requests to join (incentiveProgram.ts): who pressed the app's button, by its pass; and where an account's request stands. */
  joinPass: (pass: string, now: number) => Promise<JoinPerson | null>;
  joinStatus: (r: { email: string; userCode: string; status: RequestStatus; number: string }, now: number) => Promise<boolean>;
  /** B5: links the account in one transaction (tagDecision) and returns the decision and the attribution that holds now. */
  tag: (req: TagRequest, reassign: boolean, now: number) => Promise<{ decision: TagDecision; holder: Attribution }>;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export const OPS = ["version", "lookupUser", "getStatus", "tagAgent", "retagAgent", "inviteAccount", "resendInvite", "getInvites", "createDraftListing", "ensureAgentCode", "setAgentCode", "sendPaperMail", "joinPass", "joinStatus"] as const;
/** Ops about an agent rather than one lead: `lead_id` may be left out. */
const LEAD_OPTIONAL = new Set<unknown>(["ensureAgentCode", "setAgentCode", "retagAgent", "sendPaperMail", "joinPass", "joinStatus"]);

/** Runs one operation (pure dispatch; unit-tested with fakes). Returns the result and the account codes it touched. */
export async function runSalesOp(op: unknown, rawArgs: unknown, deps: SalesDeps, now: number): Promise<{ result: unknown; codes: string[]; ctx: CallContext | null }> {
  const args = obj(rawArgs);
  if (op === "version") return { result: { version: SALES_API_VERSION, ops: OPS }, codes: [], ctx: null };
  const ctx = contextOf(args, LEAD_OPTIONAL.has(op));
  switch (op) {
    // B1: masked pre-link lookup, rate-limited per agent.
    case "lookupUser": {
      const code = userCodeOf(args.user_id);
      if (!code) throw new SalesError(400, "bad_user_id", "user_id must be an account code like U-7K3Q9P");
      if (!(await deps.takeLookupSlot(ctx.agentId, now))) throw new SalesError(429, "rate_limited", `at most ${LOOKUPS_PER_HOUR} lookups per hour`);
      const user = (await deps.usersByCode([code])).get(code);
      if (!user) return { result: { user_id: code, exists: false }, codes: [code], ctx };
      const attr = (await deps.attributions([user.uid])).get(user.uid);
      const named = ctx.asAdmin || (attr?.agentId === ctx.agentId && attr.via === "code");
      return { result: lookupView(user, !!attr, named), codes: [code], ctx };
    }
    // B2: status of accounts linked to this agent (an admin call: any linked account). Never an unlinked one.
    case "getStatus": {
      const raw = Array.isArray(args.user_ids) ? args.user_ids : [];
      const codes = [...new Set(raw.map(userCodeOf).filter((c): c is string => !!c))];
      if (!codes.length) throw new SalesError(400, "user_ids_required", "user_ids: account codes like U-7K3Q9P");
      if (codes.length > STATUS_MAX) throw new SalesError(400, "too_many", `at most ${STATUS_MAX} user_ids`);
      const users = await deps.usersByCode(codes);
      const attrs = await deps.attributions([...users.values()].map((u) => u.uid));
      const results = await Promise.all(codes.map(async (code) => {
        const user = users.get(code);
        const attr = user ? attrs.get(user.uid) : undefined;
        // Unknown and unlinked look the same: getStatus never tells whether an unlinked code exists.
        if (!user || !attr || (!ctx.asAdmin && attr.agentId !== ctx.agentId)) return { user_id: code, status: "not_linked" as const };
        const [listings, payments] = await Promise.all([deps.listingCounts(user.uid), deps.payments(user.uid)]);
        return { ...statusView(user, listings, payments, now), agent_id: attr.agentId, lead_id: attr.leadId };
      }));
      return { result: { users: results }, codes, ctx };
    }
    // B5, admin only: link an account by its code. An agent's people come by their own code or link, never by a typed account code.
    case "tagAgent":
    // Admin only: move an account to another agent, with a reason (logged).
    case "retagAgent": {
      const code = userCodeOf(args.user_id);
      if (!code) throw new SalesError(400, "bad_user_id", "user_id must be an account code like U-7K3Q9P");
      const reassign = op === "retagAgent";
      if (!ctx.asAdmin) throw new SalesError(403, "admin_only", `${String(op)} needs as_admin`);
      let toAgent = ctx.agentId, toLead = ctx.leadId, reason: string | null = null;
      if (reassign) {
        toAgent = str(args.to_agent_id); toLead = str(args.to_lead_id); reason = str(args.reason).slice(0, 200);
        // An account that came with a code has no lead: it may move without one.
        if (!ID.test(toAgent) || (toLead !== "" && !ID.test(toLead))) throw new SalesError(400, "bad_target", "to_agent_id required, to_lead_id optional (1-80 of A-Z a-z 0-9 . _ : -)");
        if (!reason) throw new SalesError(400, "reason_required");
      }
      const user = (await deps.usersByCode([code])).get(code);
      if (!user) throw new SalesError(404, "not_found", "no account with this code");
      const { decision, holder } = await deps.tag({ uid: user.uid, code, agentId: toAgent, leadId: toLead, via: reassign ? "admin_reassign" : "tag", reason }, reassign, now);
      // Never names the other agent.
      if (decision === "conflict") throw new SalesError(409, "conflict", "this account is already linked to another agent");
      return { result: { user_id: code, tagged: true, agent_id: holder.agentId, lead_id: holder.leadId, already: decision === "same", reassigned: decision === "reassign" }, codes: [code], ctx };
    }
    // B3: invite someone who has no account yet. Email: account without a password + a 24 h set-password mail.
    // Phone: a 24 h WhatsApp join link and no account (the person signs up in the app; claimJoinLink links them).
    case "inviteAccount": {
      let req: InviteRequest;
      try { req = inviteRequestOf(args); } catch (e) { throw new SalesError(400, "bad_request", (e as Error).message); }
      if (!(await deps.takeInviteSlot(ctx.agentId, now))) throw new SalesError(429, "rate_limited", `at most ${INVITES_PER_HOUR} invites per hour`);
      if (req.channel === "phone") {
        const out = await deps.inviteByPhone(req as InviteRequest & { phone: string }, ctx, now);
        if (out.status === "already_exists") return { result: { status: "already_exists" }, codes: [], ctx };
        return { result: { status: "invited", user_id: null, invite_id: out.inviteId, join_url: out.joinUrl, expires_at: new Date(out.expiresAt).toISOString() }, codes: [], ctx };
      }
      const out = await deps.inviteByEmail(req as InviteRequest & { email: string }, ctx, now);
      if (out.status === "already_exists") return { result: { status: "already_exists" }, codes: [], ctx };
      return {
        result: { status: "invited", user_id: out.userCode, invite_id: out.inviteId, expires_at: new Date(out.expiresAt).toISOString(), mail_queued: out.mailQueued },
        codes: [out.userCode], ctx,
      };
    }
    // B3: a new 24 h link for this agent's invite (at most 3 mails a day; never after the person registered).
    case "resendInvite": {
      const row = await deps.inviteById(str(args.invite_id));
      if (!row || (!ctx.asAdmin && row.agentId !== ctx.agentId)) throw new SalesError(404, "not_found", "no such invite for this agent");
      const codes = row.userCode ? [row.userCode] : [];
      if (row.uid && (await deps.joinedUids([row.uid])).has(row.uid)) throw new SalesError(409, "already_joined", "this person already registered");
      if (sendsToday(row.sends, now) >= SENDS_PER_DAY) throw new SalesError(429, "rate_limited", `at most ${SENDS_PER_DAY} sends per invite per day`);
      if (row.channel === "phone") {
        const fresh = await deps.resendPhoneInvite(row, now);
        return { result: { invite_id: row.inviteId, user_id: row.userCode, join_url: fresh.joinUrl, expires_at: new Date(fresh.expiresAt).toISOString() }, codes, ctx };
      }
      const sent = await deps.resendEmailInvite(row, now);
      return { result: { invite_id: row.inviteId, user_id: row.userCode, expires_at: new Date(sent.expiresAt).toISOString(), mail_queued: sent.mailQueued }, codes, ctx };
    }
    // B3: this agent's invites (an admin call: everyone's), newest first.
    case "getInvites": {
      const rows = await deps.invites(ctx.asAdmin ? null : ctx.agentId);
      const joined = await deps.joinedUids(rows.map((r) => r.uid).filter((u): u is string => !!u));
      const list = rows.map((r) => ({ ...inviteView(r, !!r.uid && joined.has(r.uid), now), ...(ctx.asAdmin ? { agent_id: r.agentId } : {}) }));
      return { result: { invites: list }, codes: rows.map((r) => r.userCode).filter((c): c is string => !!c).slice(0, STATUS_MAX), ctx };
    }
    // B4: a NEW draft listing for an account linked to this agent. Never updates, publishes or prices an existing listing.
    case "createDraftListing": {
      const code = userCodeOf(args.user_id);
      if (!code) throw new SalesError(400, "bad_user_id", "user_id must be an account code like U-7K3Q9P");
      let fields: DraftFields;
      let photos: Array<{ bytes: Buffer; kind: PhotoKind }>;
      try {
        fields = draftFieldsOf(args.fields, todayUtc(now));
        photos = photosOf(args.photos);
      } catch (e) {
        throw new SalesError(400, "bad_request", (e as Error).message);
      }
      const user = (await deps.usersByCode([code])).get(code);
      const attr = user ? (await deps.attributions([user.uid])).get(user.uid) : undefined;
      if (!user || !attr || (!ctx.asAdmin && attr.agentId !== ctx.agentId)) throw new SalesError(404, "not_linked", "this account is not linked to this agent");
      if (user.disabled || user.profile?.isSuspended === true) throw new SalesError(409, "account_inactive");
      if ((await deps.recentDrafts(user.uid, attr.agentId, now)) >= DRAFTS_PER_ACCOUNT_PER_DAY) {
        throw new SalesError(429, "rate_limited", `at most ${DRAFTS_PER_ACCOUNT_PER_DAY} drafts per account per day`);
      }
      const ownerName = typeof user.profile?.fullName === "string" && user.profile.fullName.trim() ? user.profile.fullName.trim() : (user.authName ?? "");
      const listingCode = await deps.createDraft(user.uid, ownerName, fields, photos, attr, now);
      return { result: { user_id: code, listing_id: listingCode, status: "DRAFT", photos: photos.length }, codes: [code], ctx };
    }
    // The agent's personal code and link. The console calls it when it creates an agent; again answers the same code. `active: false`
    // reserves one, switched off, for papers whose marketer has no account yet; `reserved_by` hands it to the account that opened.
    case "ensureAgentCode": {
      if (!ctx.asAdmin) throw new SalesError(403, "admin_only", "ensureAgentCode needs as_admin");
      const name = str(args.name).replace(/\s+/g, " ").slice(0, 100);
      if (name.length < 2) throw new SalesError(400, "bad_request", "name: 2-100 characters");
      const reservedBy = str(args.reserved_by);
      if (reservedBy && !RESERVED.test(reservedBy)) throw new SalesError(400, "bad_request", "reserved_by: a key like N-7K3Q9PWX");
      const { row, created } = await deps.ensureCode(ctx.agentId, name, now, { active: args.active !== false, reservedBy: reservedBy || null });
      return { result: codeView(row, created), codes: [], ctx };
    }
    // Off: the code takes nobody new (an agent whose work ended). Accounts already linked stay.
    case "setAgentCode": {
      if (!ctx.asAdmin) throw new SalesError(403, "admin_only", "setAgentCode needs as_admin");
      if (typeof args.active !== "boolean") throw new SalesError(400, "bad_request", "active: true or false");
      const row = await deps.setCodeActive(ctx.agentId, args.active, now);
      if (!row) throw new SalesError(404, "not_found", "this agent has no code");
      return { result: codeView(row, false), codes: [], ctx };
    }
    // The console's online signing: one of four fixed emails, to the person the admin named or an address that person gave.
    case "sendPaperMail": {
      if (!ctx.asAdmin) throw new SalesError(403, "admin_only", "sendPaperMail needs as_admin");
      let req: PaperMailRequest;
      try { req = paperMailOf(args, now); } catch (e) { throw new SalesError(400, "bad_request", (e as Error).message); }
      if (!(await deps.takePaperMailSlot(req.to, now, req.kind))) throw new SalesError(429, "rate_limited", "too many of these emails for now");
      if (!(await deps.mailPaper(req))) throw new SalesError(502, "mail_not_queued", "the email could not be queued");
      return { result: { queued: true }, codes: [], ctx };
    }
    // Requests to join, signed in the console's own system: the app's pass opens the form filled in, and the app's card shows the answer.
    case "joinPass": {
      if (!ctx.asAdmin) throw new SalesError(403, "admin_only", "joinPass needs as_admin");
      if (!/^[A-Za-z0-9_-]{43}$/.test(str(args.pass))) throw new SalesError(400, "bad_request", "pass: 43 characters");
      const person = await deps.joinPass(str(args.pass), now);
      if (!person) throw new SalesError(404, "not_found", "this pass is over");
      return { result: person, codes: [], ctx };
    }
    case "joinStatus": {
      if (!ctx.asAdmin) throw new SalesError(403, "admin_only", "joinStatus needs as_admin");
      const status = str(args.status), email = str(args.email).toLowerCase(), number = str(args.number);
      if (!["pending", "accepted", "declined"].includes(status) || !email.includes("@") || !/^PH-[0-9]{4,8}$/.test(number)) throw new SalesError(400, "bad_request", "email, status (pending, accepted, declined) and number (PH-1001)");
      const userCode = str(args.user_code).toUpperCase();
      if (userCode && !/^U-[A-Z0-9]{4,12}$/.test(userCode)) throw new SalesError(400, "bad_request", "user_code: a code like U-AB12CD");
      return { result: { in_app: await deps.joinStatus({ email, userCode, status: status as RequestStatus, number }, now) }, codes: userCode ? [userCode] : [], ctx };
    }
    default:
      throw new SalesError(400, "unknown_op");
  }
}

// ---- live dependencies ----

const chunks = <T>(a: T[], n: number): T[][] => Array.from({ length: Math.ceil(a.length / n) }, (_v, i) => a.slice(i * n, i * n + n));

/** One per-agent hourly counter doc holds every kind; read first, then a plain set in the same transaction. */
async function takeSlot(agentId: string, kind: "lookups" | "invites", limit: number, now: number): Promise<boolean> {
  const db = getFirestore();
  const ref = db.collection(RATE).doc(`${agentId.replace(/[^A-Za-z0-9._-]/g, "_")}_${Math.floor(now / 3_600_000)}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const n = Number(snap.get(kind) ?? 0);
    if (n >= limit) return false;
    tx.set(ref, { ...(snap.data() ?? {}), [kind]: n + 1, expiresAt: now + 2 * 3_600_000 });
    return true;
  });
}

export const LIVE_SALES_DEPS: SalesDeps = {
  usersByCode: async (codes) => {
    const db = getFirestore();
    const out = new Map<string, UserRow>();
    const profiles: Array<{ uid: string; code: string; data: Record<string, unknown> | null }> = [];
    for (const part of chunks(codes, 30)) {
      const snap = await db.collection("user_profiles").where("displayCode", "in", part).get();
      snap.docs.forEach((d) => profiles.push({ uid: d.id, code: String(d.get("displayCode")), data: d.data() }));
    }
    // Invited accounts that haven't registered yet have no profile: their code is reserved for the profile-to-be.
    const found = new Set(profiles.map((p) => p.code));
    const missing = codes.filter((c) => !found.has(c));
    if (missing.length) {
      const regs = await db.getAll(...missing.map((c) => db.collection(DISPLAY_CODES_COLLECTION).doc(c)));
      regs.forEach((r) => {
        const target = String(r.get("targetPath") ?? "");
        if (r.exists && r.get("kind") === "U" && r.get("reserved") === true && /^user_profiles\/[^/]+$/.test(target)) {
          profiles.push({ uid: target.slice("user_profiles/".length), code: r.id, data: null });
        }
      });
    }
    if (!profiles.length) return out;
    const auth = await getAuth().getUsers(profiles.map((p) => ({ uid: p.uid })));
    const byUid = new Map(auth.users.map((u) => [u.uid, u]));
    for (const p of profiles) {
      const u = byUid.get(p.uid);
      if (!u) continue; // a profile without an account (deleted): not an account
      out.set(p.code, { uid: p.uid, code: p.code, profile: p.data, disabled: u.disabled, email: u.email ?? null, authName: u.displayName ?? null });
    }
    return out;
  },
  attributions: async (uids) => {
    const out = new Map<string, Attribution>();
    if (!uids.length) return out;
    const db = getFirestore();
    const snaps = await db.getAll(...uids.map((u) => db.collection(ATTRIBUTIONS).doc(u)));
    snaps.forEach((s) => {
      if (s.exists) out.set(s.id, { agentId: String(s.get("agentId") ?? ""), leadId: String(s.get("leadId") ?? ""), via: String(s.get("via") ?? "") });
    });
    return out;
  },
  listingCounts: async (uid) => {
    const snap = await getFirestore().collection("workspace_listings").where("ownerId", "==", uid).select("status").get();
    const c: ListingCounts = { draft: 0, published: 0, paused: 0 };
    snap.docs.forEach((d) => {
      const s = String(d.get("status") ?? "ACTIVE");
      if (s === "DRAFT") c.draft++;
      else if (s === "PAUSED") c.paused++;
      else c.published++;
    });
    return c;
  },
  payments: async (uid) => {
    const snap = await getFirestore().collection(PAYMENTS).where("uid", "==", uid).limit(500).get();
    return snap.docs.map((d) => d.data() as PaymentEvent);
  },
  takeLookupSlot: (agentId, now) => takeSlot(agentId, "lookups", LOOKUPS_PER_HOUR, now),
  takeInviteSlot: (agentId, now) => takeSlot(agentId, "invites", INVITES_PER_HOUR, now),
  inviteByEmail: (req, ctx, now) => inviteByEmail(req, ctx.agentId, ctx.leadId, now),
  invites: listInvites,
  inviteById,
  joinedUids,
  resendEmailInvite,
  inviteByPhone: (req, ctx, now) => inviteByPhone(req, ctx.agentId, ctx.leadId, now),
  resendPhoneInvite,
  recentDrafts,
  createDraft,
  ensureCode: (agentId, name, now, ask) => ensureAgentCode(agentId, name, now, getFirestore(), ask),
  takePaperMailSlot,
  mailPaper,
  joinPass: personOfPass,
  joinStatus: setRequestStatus,
  setCodeActive: (agentId, active, now) => setCodeActive(agentId, active, now),
  tag: async (req, reassign, now) => {
    const db = getFirestore();
    const ref = db.collection(ATTRIBUTIONS).doc(req.uid);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existing: Attribution | null = snap.exists ? { agentId: String(snap.get("agentId") ?? ""), leadId: String(snap.get("leadId") ?? "") } : null;
      const decision = tagDecision(existing, req.agentId, reassign);
      const next = { agentId: req.agentId, leadId: req.leadId, userCode: req.code, via: req.via, at: now };
      if (decision === "create") tx.create(ref, next);
      if (decision === "reassign") {
        tx.update(ref, { ...next, reason: req.reason, previous: FieldValue.arrayUnion({ agentId: existing!.agentId, leadId: existing!.leadId, until: now }) });
      }
      return { decision, holder: decision === "create" || decision === "reassign" ? { agentId: req.agentId, leadId: req.leadId } : existing! };
    });
  },
  log: async ({ op, ctx, codes, outcome, now }) => {
    // Codes and the console's own ids only: no names, contacts or UIDs.
    logger.info("sales_api_call", { op, agent: ctx?.agentId ?? "-", lead: ctx?.leadId ?? "-", admin: ctx?.asAdmin === true, accounts: codes.length, outcome });
    if (op === "version") return;
    await getFirestore().collection(API_LOG).add({
      op, agentId: ctx?.agentId ?? null, leadId: ctx?.leadId ?? null, asAdmin: ctx?.asAdmin === true,
      userCodes: codes.slice(0, STATUS_MAX), outcome: outcome.slice(0, 120), at: now, createdAt: FieldValue.serverTimestamp(),
    });
  },
};

let cached: { at: number; s: SalesSettings } | null = null;
async function settings(now: number): Promise<SalesSettings> {
  if (cached && now - cached.at < 60_000) return cached.s;
  const s = salesSettingsFrom((await getFirestore().collection("app_config").doc(SALES_DOC).get()).data());
  cached = { at: now, s };
  return s;
}

/** Best-effort context for the log of a refused or failed call. */
const ctxForLog = (args: unknown): CallContext | null => {
  try { return contextOf(obj(args), true); } catch { return null; }
};

export const salesAdapter = onRequest({ ...runAs("admin"), cors: false, memory: "512MiB", timeoutSeconds: 60 }, async (req, res) => {
  const now = Date.now();
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ error: "method_not_allowed" }); return; }
  const s = await settings(now);
  const why = salesRefusal(await bearerClaims(req.get("authorization"), s.audience), s);
  if (why) {
    logger.warn("sales_api_refused", { why });
    res.status(why === "adapter not configured" ? 503 : 401).json({ error: why.replace(/ /g, "_") });
    return;
  }
  const body = obj(req.body);
  const op = typeof body.op === "string" ? body.op.slice(0, 40) : "?";
  try {
    const { result, codes, ctx } = await runSalesOp(body.op, body.args, LIVE_SALES_DEPS, now);
    await LIVE_SALES_DEPS.log({ op, ctx, codes, outcome: "ok", now }).catch((e) => logger.error("sales_api_log_failed", { message: (e as Error).message.slice(0, 120) }));
    res.status(200).json({ ok: true, result });
  } catch (e) {
    const status = e instanceof SalesError ? e.status : 500;
    const code = e instanceof SalesError ? e.code : "failed";
    if (status >= 500) logger.error("sales_api_failed", { op, message: (e as Error).message.slice(0, 200) });
    await LIVE_SALES_DEPS.log({ op, ctx: ctxForLog(body.args), codes: [], outcome: `error:${code}`, now }).catch(() => undefined);
    res.status(status).json({ error: code, ...(status < 500 && e instanceof SalesError && e.message !== code ? { message: e.message } : {}) });
  }
});
