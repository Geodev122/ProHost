/**
 * Requests to join the incentive program (owner, 1 Jan 2027; docs/SALES_API.md "Requests to join"): the card on the app's Profile page,
 * for professional and host accounts. A request only reaches the admin: it waits in `incentive_requests/{uid}` (server-only), the admins
 * get a push and an email, and the web console (Users › Incentive program requests) marks it accepted or declined. Nothing here sends a
 * contract, makes a code or opens an agent account, whatever the decision; that stays the console's "Add an agent".
 *
 * `app_config/incentive_program.open = false` hides the card in every installed app, without a release.
 */
import * as logger from "firebase-functions/logger";
import { HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { recordAuditLog } from "../lib/auditLog";
import { onCall } from "../lib/callable";
import { sendEmail } from "../lib/email";
import { esc } from "../lib/emailTemplates";
import { sendPushToAdmins } from "../lib/push";
import { runAs } from "../lib/runtimeIdentity";
import { ADMIN_EMAIL } from "../website/mailTemplates";

export const INCENTIVE_REQUESTS = "incentive_requests";
/** The accounts the card is for. */
export const APPLICANT_ROLES = ["SPECIALIST", "PRO_HOST"];

export type RequestStatus = "pending" | "accepted" | "declined";
export const DECISIONS: Record<string, RequestStatus> = { accept: "accepted", decline: "declined", reopen: "pending" };

export interface IncentiveRequest {
  uid: string; name: string; email: string; phone: string; role: string; userCode: string; city: string; lang: "en" | "ar";
  status: RequestStatus; createdAtMillis: number; updatedAtMillis: number;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** The request as it is stored, from the account's own profile (the app sends nothing but "apply"); null when the account can't apply. */
export function requestFromProfile(uid: string, profile: Record<string, unknown> | undefined, tokenEmail: unknown, now: number): IncentiveRequest | null {
  if (!profile || !APPLICANT_ROLES.includes(String(profile.role ?? ""))) return null;
  const name = text(profile.fullName, 100);
  if (!name) return null;
  return {
    uid, name, email: text(tokenEmail, 254) || text(profile.email, 254), phone: text(profile.phone, 30), role: String(profile.role),
    userCode: text(profile.displayCode, 20), city: text(profile.city, 80), lang: profile.appLanguage === "ar" ? "ar" : "en",
    status: "pending", createdAtMillis: now, updatedAtMillis: now,
  };
}

/** What the card shows: `none` until the account applied. */
export function statusOf(doc: Record<string, unknown> | undefined): RequestStatus | "none" {
  const s = doc?.status;
  return s === "pending" || s === "accepted" || s === "declined" ? s : "none";
}

/** The admin's email: who asks, and where to decide. Reply goes to the person. */
export function requestEmail(r: IncentiveRequest) {
  const rows: Array<[string, string]> = [
    ["Name", r.name], ["Email", r.email], ["Phone", r.phone], ["Account", r.role === "PRO_HOST" ? "Pro Host" : "Professional"],
    ["Code", r.userCode], ["City", r.city], ["App language", r.lang === "ar" ? "Arabic" : "English"],
  ];
  const shown = rows.filter(([, v]) => v);
  const table = shown.map(([k, v]) =>
    `<tr><td style="padding:6px 14px 6px 0;color:#5B6B7F;font:600 13px/1.5 Arial,sans-serif;white-space:nowrap">${k}</td><td style="padding:6px 0;color:#14213D;font:14px/1.5 Arial,sans-serif">${esc(v)}</td></tr>`).join("");
  const next = "Accept or decline it in the web admin: Users, Incentive program requests. Nothing was sent to this person, and no account was opened.";
  return {
    subject: `[ProHost Incentive program] ${r.name} asks to join`.slice(0, 140),
    html: `<div style="max-width:560px;margin:0 auto;font-family:Arial,sans-serif">
<h1 style="margin:0 0 14px;color:#14213D;font:800 22px/1.25 Arial,sans-serif">${esc(r.name)} asks to join the incentive program</h1>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px">${table}</table>
<p style="margin:0;color:#5B6B7F;font:14px/1.6 Arial,sans-serif">${next}</p></div>`,
    text: `${r.name} asks to join the incentive program\n\n${shown.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${next}`,
  };
}

/** The app's one call: reads the card's state, and with `apply: true` sends the account's request first. One request per account. */
export const incentiveProgram = onCall<{ apply?: boolean }>({ ...runAs("auth") }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const db = getFirestore();
  const ref = db.collection(INCENTIVE_REQUESTS).doc(uid);
  const [config, existing] = await Promise.all([db.collection("app_config").doc("incentive_program").get(), ref.get()]);
  const open = config.get("open") !== false;
  const status = statusOf(existing.data());
  if (request.data?.apply !== true || status !== "none") return { open, status };
  if (!open) throw new HttpsError("failed-precondition", "Requests are closed for now.");

  const profile = (await db.collection("user_profiles").doc(uid).get()).data();
  const row = requestFromProfile(uid, profile, request.auth?.token.email, Date.now());
  if (!row) throw new HttpsError("failed-precondition", "Finish registering first.");
  // create() fails when a second tap got here first: one request, one alert.
  const created = await ref.create({ ...row }).then(() => true, (e: { code?: number | string }) => {
    if (e?.code === 6 || e?.code === "already-exists") return false;
    throw e;
  });
  if (created) {
    await Promise.all([
      sendPushToAdmins("Incentive program request", `${row.name} asks to join. Decide in the web admin: Users › Incentive program requests.`,
        { category: "ADMIN_LEAD", targetTab: "admin_console" }),
      sendEmail({ to: ADMIN_EMAIL, ...(row.email ? { replyTo: row.email } : {}), ...requestEmail(row) }),
    ]);
    logger.info("incentive_request", { account: row.userCode, role: row.role });
  }
  return { open, status: "pending" };
});

function requireAdmin(request: { auth?: { uid: string; token: Record<string, unknown> } }) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in required.");
  if (request.auth.token.role !== "ADMIN") throw new HttpsError("permission-denied", "Admins only.");
  return request.auth;
}

/** Every request, the waiting ones first, then the newest (web admin). */
export const adminIncentiveRequests = onCall({ ...runAs("admin") }, async (request) => {
  requireAdmin(request);
  const snap = await getFirestore().collection(INCENTIVE_REQUESTS).orderBy("createdAtMillis", "desc").limit(300).get();
  const rows = snap.docs.map((d) => d.data() as IncentiveRequest);
  return { rows: [...rows.filter((r) => r.status === "pending"), ...rows.filter((r) => r.status !== "pending")] };
});

/** The admin's decision: it only marks the request (the person sees it on their card). */
export const resolveIncentiveRequest = onCall<{ uid?: string; decision?: string }>({ ...runAs("admin") }, async (request) => {
  const auth = requireAdmin(request);
  const uid = String(request.data?.uid ?? "");
  const decision = String(request.data?.decision ?? "");
  const status = Object.prototype.hasOwnProperty.call(DECISIONS, decision) ? DECISIONS[decision] : null;
  if (!uid || uid.includes("/") || !status) throw new HttpsError("invalid-argument", "uid and a decision are required.");
  const ref = getFirestore().collection(INCENTIVE_REQUESTS).doc(uid);
  const doc = await ref.get();
  if (!doc.exists) throw new HttpsError("not-found", "This request is gone.");
  await ref.update({ status, updatedAtMillis: Date.now(), decidedBy: auth.uid });
  await recordAuditLog({
    actionType: "INCENTIVE_REQUEST_RESOLVED",
    details: `Incentive program request of ${doc.get("userCode") || uid} marked ${status} by ${auth.token.email ?? auth.uid}.`,
    actorEmail: String(auth.token.email ?? "system@prohost.app"),
    severity: "INFO",
  });
  return { ok: true, status };
});
