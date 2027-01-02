/**
 * App health (owner, 2 Jan 2027: "any crash, anything that happens in the app, any malfunction, all recorded"): what the phones and the server
 * functions report, one page in the console (Admin > App health), one mail when a failure is new or repeats, and a summary every three days for
 * whoever checks the records. Technical only: no account, name, email, number, place or word a person typed (`healthRules.ts` drops the rest).
 * docs/claude/app-health.md.
 */
import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import "../lib/admin";
import { onCall } from "../lib/callable";
import { onSchedule } from "../lib/triggers";
import { runAs } from "../lib/runtimeIdentity";
import { ONE_INSTANCE } from "../lib/eventAge";
import { sendEmail } from "../lib/email";
import { ADMIN_EMAIL } from "../website/mailTemplates";
import { beirut } from "../notifications/noticeRules";
import { alertMail, BATCH_DAYS, DailyDoc, DAY_MS, dayOf, issueKey, readReport, recipients, SUMMARY_DAYS, summaryDue, summaryMail, table } from "./healthRules";
import { addCounts, addFailures, BATCHES, DAILY, expires, FAILURES, ISSUES, issueRow } from "./healthStore";

export const CONFIG = "app_config/app_health";
const PAGE_FAILURES = 200;

/** One address may send this many reports a minute to one instance: a phone sends one every minute at the most. */
const PER_MINUTE = 30;
const seen = new Map<string, number>();
let minute = 0;
function tooMany(ip: string): boolean {
  const m = Math.floor(Date.now() / 60_000);
  if (m !== minute) { minute = m; seen.clear(); }
  const n = (seen.get(ip) ?? 0) + 1;
  seen.set(ip, n);
  return n > PER_MINUTE;
}

/**
 * What a phone recorded since its last report. Signed out too: a sign-in that fails is the first thing worth knowing. The account is never read
 * or kept. The same batch twice (the answer was lost on the way) counts once.
 */
export const recordAppHealth = onCall({ ...runAs("triggers"), maxInstances: 3 }, async (request: CallableRequest<unknown>) => {
  if (tooMany(request.rawRequest?.ip ?? "")) throw new HttpsError("resource-exhausted", "Too many reports.");
  const now = Date.now();
  const report = readReport(request.data, now);
  if (!report) throw new HttpsError("invalid-argument", "Not a report.");
  const db = getFirestore();
  try {
    await db.collection(BATCHES).doc(report.batch).create({ expireAt: expires(now, BATCH_DAYS) });
  } catch (e) {
    if ((e as { code?: unknown }).code === 6) return { ok: true }; // ALREADY_EXISTS
    throw e;
  }
  await Promise.all([addCounts(db, report.phone, report.counts, now), addFailures(db, report.phone, report.failures, now)]);
  return { ok: true };
});

/** Places that are live but that Explore's query can't return, because a flag it asks for is missing (the fault of December 2026). */
async function hiddenPlaces(db: Firestore): Promise<number> {
  const live = await db.collection("workspace_listings").where("status", "==", "ACTIVE").select("ownerId", "isOwnerSuspended", "isOwnerPackageLapsed").get();
  return live.docs.filter((d) => d.data().ownerId && (typeof d.data().isOwnerSuspended !== "boolean" || typeof d.data().isOwnerPackageLapsed !== "boolean")).length;
}

/** The admins' own mailboxes (`mailAdmins` in the settings): read from their accounts, so no address is written in the code or in a log. */
async function adminAddresses(db: Firestore): Promise<unknown[]> {
  return (await db.collection("user_profiles").where("role", "==", "ADMIN").select("email").get()).docs.map((d) => d.data().email);
}

async function mailAll(to: string[], mail: { subject: string; text: string }): Promise<boolean> {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = `<pre style="font:14px/1.6 Menlo,Consolas,monospace;white-space:pre-wrap;margin:0">${esc(mail.text)}</pre>`;
  const sent = await Promise.all(to.map((address) => sendEmail({ to: address, subject: mail.subject, text: mail.text, html, headers: { "X-ProHost-Tags": "app-health" } })));
  return sent.some(Boolean);
}

/** The hourly round: what is due goes in one mail, and every third day the summary. */
export async function healthRound(db: Firestore, now: number): Promise<{ alerts: number; summary: boolean }> {
  const ref = db.doc(CONFIG);
  const config = (await ref.get()).data() ?? {};
  const to = recipients({ mailTo: [...(Array.isArray(config.mailTo) ? config.mailTo : []), ...(config.mailAdmins === true ? await adminAddresses(db) : [])] }, ADMIN_EMAIL);
  const { hour } = beirut(now);

  if (config.exploreCheckedDay !== dayOf(now)) {
    const hidden = await hiddenPlaces(db);
    const server = { platform: "server", app: "server", build: "release", os: "", device: "", lang: "", install: "" };
    if (hidden) await addFailures(db, server, [{ id: `explore-${dayOf(now)}`, op: "explore_check", code: "MISSING_FIELDS", detail: "", screen: "", at: now, n: hidden }], now);
    await ref.set({ exploreCheckedDay: dayOf(now) }, { merge: true });
  }

  const due = await db.collection(ISSUES).where("due", "==", true).limit(50).get();
  if (!due.empty) {
    const rows = due.docs.map((d) => issueRow(d.data())).sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.sinceAlert - a.sinceAlert);
    // Marked only once the mail is queued: a mail that couldn't be queued is tried again in an hour.
    if (await mailAll(to, alertMail(rows))) {
      const batch = db.batch();
      for (const d of due.docs) batch.update(d.ref, { due: false, alertedAt: now, sinceAlert: 0 });
      await batch.commit();
    }
  }

  let summary = false;
  if (summaryDue(config.lastSummaryAt as number | undefined, now, hour)) {
    const from = dayOf(now - SUMMARY_DAYS * DAY_MS), until = dayOf(now);
    const days = (await db.collection(DAILY).where("day", ">=", from).get()).docs.map((d) => d.data()).filter((d) => d.build !== "debug");
    const since = now - SUMMARY_DAYS * DAY_MS;
    const issues = (await db.collection(ISSUES).where("lastAt", ">=", since).get()).docs
      .map((d) => ({ ...issueRow(d.data()), isNew: (d.data().firstAt ?? 0) >= since })).sort((a, b) => b.total - a.total);
    const serverFailures = (await db.collection(FAILURES).where("at", ">=", since).get()).docs.map((d) => d.data()).filter((d) => d.platform === "server");
    const count = (key: string) => serverFailures.filter((f) => f.issue === key).reduce((n, f) => n + (f.n ?? 1), 0);
    summary = await mailAll(to, summaryMail({
      from, to: until, rows: table(days as DailyDoc[]),
      issues: issues.map((i) => ({ ...i, sinceAlert: i.platform === "server" ? count(issueKey(i.platform, i.op, i.detail, i.code)) : i.sinceAlert })),
      phones: new Set(days.flatMap((d) => (d.phones as string[] | undefined) ?? [])).size, reports: days.reduce((n, d) => n + ((d.reports as number) ?? 0), 0),
    }));
    if (summary) await ref.set({ lastSummaryAt: now }, { merge: true });
  }
  return { alerts: due.size, summary };
}

export const appHealthRound = onSchedule({ schedule: "20 * * * *", timeZone: "Asia/Beirut", ...runAs("triggers"), ...ONE_INSTANCE }, async () => {
  const done = await healthRound(getFirestore(), Date.now());
  if (done.alerts || done.summary) logger.info("app_health_round", done);
});

/** The console's page: the functions' table, the kinds of failure and the newest failures of the last [days] days. */
export const adminAppHealth = onCall({ ...runAs("admin") }, async (request: CallableRequest<{ days?: number; build?: string }>) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in required.");
  if (request.auth.token.role !== "ADMIN") throw new HttpsError("permission-denied", "Admins only.");
  const db = getFirestore(), now = Date.now();
  const days = [1, 3, 7, 30].includes(Number(request.data?.days)) ? Number(request.data?.days) : 7;
  const debug = request.data?.build === "debug";
  const since = now - days * DAY_MS;
  const [daily, failures, issues] = await Promise.all([
    db.collection(DAILY).where("day", ">=", dayOf(since + (days === 1 ? DAY_MS : 0))).get(),
    db.collection(FAILURES).where("at", ">=", since).orderBy("at", "desc").limit(PAGE_FAILURES).get(),
    db.collection(ISSUES).where("lastAt", ">=", since).orderBy("lastAt", "desc").limit(100).get(),
  ]);
  const mine = daily.docs.map((d) => d.data()).filter((d) => (d.build === "debug") === debug);
  const rows = failures.docs.map((d) => d.data()).filter((d) => (d.build === "debug") === debug);
  const shown = new Set(rows.map((r) => r.issue));
  return {
    days, reports: mine.reduce((n, d) => n + (d.reports ?? 0), 0), phones: new Set(mine.flatMap((d) => d.phones ?? [])).size,
    functions: table(mine as DailyDoc[]),
    issues: issues.docs.filter((d) => shown.has(d.id)).map((d) => ({
      ...issueRow(d.data()), phones: new Set(rows.filter((r) => r.issue === d.id).map((r) => r.install).filter(Boolean)).size,
    })),
    failures: rows.map(({ at, op, code, detail, screen, n, platform, app, os, device, lang }) => ({ at, op, code, detail, screen, n, platform, app, os, device, lang })),
  };
});
