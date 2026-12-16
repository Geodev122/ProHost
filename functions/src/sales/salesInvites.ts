/**
 * B3 inviteAccount for the sales console (docs/SALES_API.md). An email invite creates the account without a password, reserves its
 * U- code, links it to the agent and mails a 24 h "choose your password" button (passwordSetupLink: confirm on GET, act on POST,
 * then Firebase's own reset page, so no password passes through our code). The person then signs in and registers in the app as
 * usual, which records their consent. A phone invite (owner, 14 Dec 2026: a WhatsApp join link, no SMS, no phone sign-in) creates
 * no account: it returns a 24 h link https://pro-host.tech/join/<token> that the agent sends on WhatsApp. The person installs the app
 * and signs up with email, Google or Apple; once registered, the app hands the token to `claimJoinLink` (joinLink.ts), which links the
 * account to the agent. Only the token's hash is stored.
 */
import { createHash, randomBytes } from "crypto";
import * as logger from "firebase-functions/logger";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { maskEmail, sendEmail } from "../lib/email";
import { salesInviteTemplate } from "../lib/emailTemplates";
import { isPlausibleEmail } from "../lib/emailRateLimit";
import { reserveDisplayCode } from "../lib/displayCode";
import { INVITES, inviteUrl, isNoAccountError } from "../auth/passwordReset";
import { emailHint, phoneHint } from "./salesView";

export const SALES_INVITES = "sales_invites";
export const SALES_INVITE_TTL_MS = 24 * 3600 * 1000;
/** Invites one agent may send per hour, and mails per invite per day. */
export const INVITES_PER_HOUR = 30;
export const SENDS_PER_DAY = 3;

export type InviteChannel = "email" | "phone";
export interface InviteRequest { name: string; channel: InviteChannel; email: string | null; phone: string | null }

/** "+96170123456" from "+961 70-123 456" or "0096170123456"; null unless it is an international number of 8-15 digits. */
export function normalizePhone(raw: unknown): string | null {
  const s = typeof raw === "string" ? raw.trim().replace(/[\s().-]/g, "") : "";
  const intl = s.startsWith("00") ? `+${s.slice(2)}` : s;
  return /^\+[1-9][0-9]{7,14}$/.test(intl) ? intl : null;
}

/** Validates the console's invite arguments (pure; unit-tested). Throws a message for the API's 400. */
export function inviteRequestOf(args: Record<string, unknown>): InviteRequest {
  const name = (typeof args.name === "string" ? args.name : "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 100) throw new Error("name: 2-100 characters");
  const hasEmail = typeof args.email === "string" && args.email.trim() !== "";
  const hasPhone = typeof args.phone === "string" && args.phone.trim() !== "";
  if (hasEmail === hasPhone) throw new Error("give exactly one of email or phone");
  if (hasEmail) {
    const email = String(args.email).trim().toLowerCase();
    if (!isPlausibleEmail(email)) throw new Error("email is not valid");
    return { name, channel: "email", email, phone: null };
  }
  const phone = normalizePhone(args.phone);
  if (!phone) throw new Error("phone: international format, e.g. +96170123456");
  return { name, channel: "phone", email: null, phone };
}

export interface InviteRow {
  inviteId: string;
  channel: InviteChannel;
  uid: string | null;
  userCode: string | null;
  agentId: string;
  leadId: string;
  hint: string | null;
  createdAt: number;
  expiresAt: number;
  sends: number[];
}

export type InviteState = "sent" | "expired" | "joined";

/** Joined = the person has a profile (registered in the app); otherwise sent until the link expires. */
export function inviteState(row: Pick<InviteRow, "expiresAt">, joined: boolean, now: number): InviteState {
  if (joined) return "joined";
  return now > row.expiresAt ? "expired" : "sent";
}

/** Mails in the last 24 h, for the resend limit. */
export function sendsToday(sends: number[], now: number): number {
  return sends.filter((t) => now - t < 24 * 3600 * 1000).length;
}

export function inviteView(row: InviteRow, joined: boolean, now: number) {
  return {
    invite_id: row.inviteId,
    user_id: row.userCode,
    channel: row.channel,
    hint: row.hint,
    lead_id: row.leadId,
    created_at: new Date(row.createdAt).toISOString(),
    expires_at: new Date(row.expiresAt).toISOString(),
    status: inviteState(row, joined, now),
    sends: row.sends.length,
  };
}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export type EmailInviteOutcome =
  | { status: "already_exists" }
  | { status: "invited"; userCode: string; inviteId: string; expiresAt: number; mailQueued: boolean };

/** Writes a fresh 24 h set-password invite for [uid] and mails it. */
async function mailEmailInvite(uid: string, email: string, name: string, now: number, base?: string): Promise<{ expiresAt: number; queued: boolean }> {
  const token = randomBytes(24).toString("base64url");
  const expiresAt = now + SALES_INVITE_TTL_MS;
  await getFirestore().collection(INVITES).doc(uid).set({
    tokenHash: sha256(token), email, category: "sales_invite", createdAt: now, expiresAt, sentAt: now, uses: 0,
  });
  const queued = await sendEmail({ to: email, ...salesInviteTemplate(name, email, base ? inviteUrl(uid, token, base) : inviteUrl(uid, token)) });
  return { expiresAt, queued };
}

/** B3 by email. An existing account (any sign-in method) answers already_exists and is never touched. */
export async function inviteByEmail(req: InviteRequest & { email: string }, agentId: string, leadId: string, now: number, base?: string): Promise<EmailInviteOutcome> {
  const auth = getAuth();
  try {
    await auth.getUserByEmail(req.email);
    return { status: "already_exists" };
  } catch (e) {
    if (!isNoAccountError(e)) throw e;
  }
  let uid: string;
  try {
    uid = (await auth.createUser({ email: req.email, displayName: req.name, emailVerified: false })).uid;
  } catch (e) {
    if ((e as { code?: string }).code === "auth/email-already-exists") return { status: "already_exists" };
    throw e;
  }
  const db = getFirestore();
  let userCode: string;
  try {
    userCode = await reserveDisplayCode("U", `user_profiles/${uid}`);
    await db.collection("sales_attributions").doc(uid).create({ agentId, leadId, userCode, via: "invite_email", at: now });
  } catch (e) {
    // Nothing was mailed yet: remove the half-made account so the agent can simply try again.
    await auth.deleteUser(uid).catch(() => undefined);
    throw e;
  }
  const inviteId = `inv_${randomBytes(9).toString("base64url")}`;
  const { expiresAt, queued } = await mailEmailInvite(uid, req.email, req.name, now, base);
  await db.collection(SALES_INVITES).doc(inviteId).create({
    inviteId, channel: "email", uid, userCode, agentId, leadId, hint: emailHint(req.email), createdAt: now, expiresAt, sends: [now],
  });
  logger.info("sales_invite_sent", { channel: "email", agent: agentId, code: userCode, email: maskEmail(req.email), queued });
  return { status: "invited", userCode, inviteId, expiresAt, mailQueued: queued };
}

/** The invites of one agent (an admin call: every agent's), newest first, at most 200. */
export async function listInvites(agentId: string | null): Promise<InviteRow[]> {
  const col = getFirestore().collection(SALES_INVITES);
  const snap = await (agentId ? col.where("agentId", "==", agentId) : col).limit(500).get();
  return snap.docs.map((d) => d.data() as InviteRow).sort((a, b) => b.createdAt - a.createdAt).slice(0, 200);
}

/** Which of these accounts have registered (have a profile). */
export async function joinedUids(uids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (!uids.length) return out;
  const db = getFirestore();
  const snaps = await db.getAll(...uids.map((u) => db.collection("user_profiles").doc(u)));
  snaps.forEach((s) => { if (s.exists) out.add(s.id); });
  return out;
}

export async function inviteById(inviteId: string): Promise<InviteRow | null> {
  if (!/^inv_[A-Za-z0-9_-]{6,40}$/.test(inviteId)) return null;
  const snap = await getFirestore().collection(SALES_INVITES).doc(inviteId).get();
  return snap.exists ? (snap.data() as InviteRow) : null;
}

/** Where a phone invite's link points; the app opens it (App Links / Universal Links), otherwise the website's join page. */
export const JOIN_BASE = "https://pro-host.tech/join/";
const JOIN_TOKEN = /^[A-Za-z0-9_-]{20,64}$/;
export const isJoinToken = (t: unknown): t is string => typeof t === "string" && JOIN_TOKEN.test(t);
export const joinTokenHash = (token: string) => sha256(token);

export type PhoneInviteOutcome =
  | { status: "already_exists" }
  | { status: "invited"; inviteId: string; joinUrl: string; expiresAt: number };

/** B3 by phone: a WhatsApp number already on a profile answers already_exists; otherwise a 24 h join link, and no account. */
export async function inviteByPhone(req: InviteRequest & { phone: string }, agentId: string, leadId: string, now: number): Promise<PhoneInviteOutcome> {
  const db = getFirestore();
  const taken = await db.collection("user_profiles").where("phone", "==", req.phone).limit(1).get();
  if (!taken.empty) return { status: "already_exists" };
  const token = randomBytes(18).toString("base64url");
  const inviteId = `inv_${randomBytes(9).toString("base64url")}`;
  const expiresAt = now + SALES_INVITE_TTL_MS;
  await db.collection(SALES_INVITES).doc(inviteId).create({
    inviteId, channel: "phone", uid: null, userCode: null, agentId, leadId, hint: phoneHint(req.phone), tokenHash: sha256(token),
    createdAt: now, expiresAt, sends: [now],
  });
  logger.info("sales_invite_sent", { channel: "phone", agent: agentId, invite: inviteId });
  return { status: "invited", inviteId, joinUrl: JOIN_BASE + token, expiresAt };
}

/** A new 24 h join link for a phone invite (the old link stops working); the agent sends it again. */
export async function resendPhoneInvite(row: InviteRow, now: number): Promise<{ expiresAt: number; joinUrl: string }> {
  const token = randomBytes(18).toString("base64url");
  const expiresAt = now + SALES_INVITE_TTL_MS;
  await getFirestore().collection(SALES_INVITES).doc(row.inviteId).update({ tokenHash: sha256(token), expiresAt, sends: [...row.sends, now].slice(-20) });
  logger.info("sales_invite_resent", { channel: "phone", agent: row.agentId, invite: row.inviteId });
  return { expiresAt, joinUrl: JOIN_BASE + token };
}

export type ClaimOutcome = "linked" | "already_linked" | "expired" | "invalid";

/**
 * What a join-link claim does (pure; unit-tested). One agent per account: an account that already has an agent stays with it, and
 * the answer never says which. A link already used by someone else is invalid; the same person again is idempotent.
 */
export function claimDecision(invite: { channel: string; uid: string | null; expiresAt: number } | null, claimer: string, hasAgent: boolean, now: number): ClaimOutcome {
  if (!invite || invite.channel !== "phone") return "invalid";
  if (invite.uid) return invite.uid === claimer ? "already_linked" : "invalid";
  if (now > invite.expiresAt) return "expired";
  return hasAgent ? "already_linked" : "linked";
}

/** Mails a new 24 h link for an email invite (the old link stops working). */
export async function resendEmailInvite(row: InviteRow, now: number): Promise<{ expiresAt: number; mailQueued: boolean }> {
  if (!row.uid) throw new Error("invite has no account");
  const user = await getAuth().getUser(row.uid);
  if (!user.email) throw new Error("account has no email");
  const { expiresAt, queued } = await mailEmailInvite(row.uid, user.email, user.displayName || "", now);
  await getFirestore().collection(SALES_INVITES).doc(row.inviteId).update({ expiresAt, sends: [...row.sends, now].slice(-20) });
  logger.info("sales_invite_resent", { channel: "email", agent: row.agentId, code: row.userCode, queued });
  return { expiresAt, mailQueued: queued };
}
