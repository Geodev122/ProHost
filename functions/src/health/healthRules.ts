/**
 * App health, the rules (pure): what a phone may report, what is kept, and when the admins hear of a failure. The words people write, names,
 * emails, numbers and places never get here: every field is a fixed name, a short machine code or a technical value, and anything else is
 * dropped. The functions are `appHealth.ts`; the phone's side is `shared/.../util/AppHealth.kt`; both are held to `tests/vectors/app-health.json`.
 */
import { createHash } from "crypto";

/** The functions that are watched (the phone's `HealthOp`); an unknown name is dropped. */
export const OPS = [
  "sign_in", "sign_up", "password_reset", "session_restore",
  "explore_load", "explore_check",
  "listing_draft", "listing_publish", "listing_edit", "listing_status", "listing_delete", "photo_upload", "price_change", "blackout", "verification_request",
  "booking_request", "booking_accept", "booking_decline", "booking_cancel", "mark_received", "mark_paid", "undo_received", "undo_paid", "payment_reminder",
  "plans_load", "purchase", "plan_activation", "restore_purchase",
  "profile_save", "push_register", "offline_send", "update_check", "server_call",
  "report_block", "account_delete", "data_export", "other", "crash",
] as const;
export const OUTCOMES = ["started", "ok", "failed", "user", "queued"] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const DAY_MS = 86_400_000;
export const FAILURE_DAYS = 30;
export const COUNT_DAYS = 90;
/** Longer than a phone keeps what it couldn't send, so a batch that is sent twice is always recognised. */
export const BATCH_DAYS = 20;
const LATE_DAYS = 14;
const MAX_FAILURES = 50;
const MAX_COUNTS = 400;

export interface Phone { platform: "android" | "ios"; app: string; build: string; os: string; device: string; lang: string; install: string }
export interface Count { day: string; op: string; outcome: Outcome; n: number }
export interface Failure { id: string; op: string; code: string; detail: string; screen: string; at: number; n: number }
export interface Report { batch: string; phone: Phone; counts: Count[]; failures: Failure[] }

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** A short machine code ("PERMISSION_DENIED", an exception's class). A sentence, an address or a number becomes UNKNOWN. */
export function cleanCode(v: unknown): string {
  const s = text(v).replace(/[-.]/g, "_").toUpperCase();
  return /^[A-Z][A-Z0-9_$]{0,79}$/.test(s) ? s : "UNKNOWN";
}
/** A fixed name of the app's own (a page, a step, a server function): letters, digits and underscores. Anything else is left out. */
export function cleanName(v: unknown): string {
  const s = text(v);
  return /^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(s) ? s : "";
}
const pick = (v: unknown, ok: RegExp, other: string) => { const s = text(v); return ok.test(s) ? s : other; };
const whole = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.min(Math.floor(v), max) : 0);

export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** What a phone sent, cleaned; null when it isn't a report at all. A time outside the last [LATE_DAYS] days is taken as now (a wrong clock). */
export function readReport(data: unknown, now: number): Report | null {
  const d = (data ?? {}) as Record<string, unknown>;
  const p = (d.phone ?? {}) as Record<string, unknown>;
  const batch = pick(d.batch, /^[a-f0-9]{16,40}$/, "");
  const platform = text(p.platform);
  if (!batch || (platform !== "android" && platform !== "ios")) return null;
  const inTime = (ms: unknown) => (typeof ms === "number" && ms > now - LATE_DAYS * DAY_MS && ms <= now ? Math.floor(ms) : now);
  const phone: Phone = {
    platform,
    app: pick(p.app, /^\d{1,3}(\.\d{1,4}){1,3}$/, "unknown"),
    build: p.build === "debug" ? "debug" : "release",
    os: pick(p.os, /^\d{1,3}(\.\d{1,3}){0,3}$/, "unknown"),
    device: pick(p.device, /^[A-Za-z0-9][A-Za-z0-9 ,._()+/-]{0,48}$/, "unknown"),
    lang: pick(p.lang, /^[a-z]{2,3}$/, "unknown"),
    install: pick(p.install, /^[a-f0-9]{16,40}$/, "unknown"),
  };
  const counts: Count[] = [];
  for (const c of (Array.isArray(d.counts) ? d.counts : []).slice(0, MAX_COUNTS) as Record<string, unknown>[]) {
    const n = whole(c?.n, 1000);
    if (!n || !(OPS as readonly string[]).includes(c.op as string) || !(OUTCOMES as readonly string[]).includes(c.outcome as string)) continue;
    counts.push({ day: dayOf(inTime(Date.parse(`${text(c.day)}T12:00:00Z`))), op: c.op as string, outcome: c.outcome as Outcome, n });
  }
  const failures: Failure[] = [];
  for (const f of (Array.isArray(d.failures) ? d.failures : []).slice(0, MAX_FAILURES) as Record<string, unknown>[]) {
    if (!(OPS as readonly string[]).includes(f?.op as string)) continue;
    failures.push({
      id: `${batch}-${failures.length}`, op: f.op as string, code: cleanCode(f.code), detail: cleanName(f.detail), screen: cleanName(f.screen),
      at: inTime(f.at), n: whole(f.n, 1000) || 1,
    });
  }
  return { batch, phone, counts, failures };
}

/** One kind of failure: the same function, step and code on the same system. */
export const issueKey = (platform: string, op: string, detail: string, code: string) =>
  createHash("sha256").update([platform, op, detail, code].join("|")).digest("hex").slice(0, 24);

/** The connection or a busy server rather than a fault of ours, when it happens now and then. */
const WEAK = /^(UNAVAILABLE|DEADLINE_EXCEEDED|TIMEOUT|NETWORK.*|NO_CONNECTION|FIREBASENETWORKEXCEPTION|CANCELLED)$/;
export const isWeak = (code: string) => WEAK.test(code);

export interface Issue { firstAt?: number; lastAt?: number; total?: number; sinceAlert?: number; alertedAt?: number | null }
export const REPEATS = 10;

/**
 * Whether the admins should hear of this failure in the next mail: once when it is new, and again only after [REPEATS] more, a day later at
 * the earliest. A weak code is no news until it has repeated.
 */
export function alertDue(issue: Issue, code: string, now: number): boolean {
  const since = issue.sinceAlert ?? 0;
  if (!issue.alertedAt) return since >= (isWeak(code) ? REPEATS : 1);
  return since >= REPEATS && now - issue.alertedAt >= DAY_MS;
}

export interface DailyDoc { day?: string; platform?: string; app?: string; ops?: Record<string, Partial<Record<Outcome, number>>> }
export interface OpRow { op: string; started: number; ok: number; failed: number; user: number; queued: number; rate: number | null; versions: { app: string; platform: string; ok: number; failed: number; rate: number | null }[] }

/** Of what really ended, how much worked: a wrong password or a cancelled purchase counts for neither side. */
export const successRate = (ok: number, failed: number): number | null => (ok + failed ? Math.round((ok / (ok + failed)) * 1000) / 10 : null);

/** The page's table: each function, the worst first, with every version beside it. */
export function table(days: DailyDoc[]): OpRow[] {
  const rows = new Map<string, OpRow & { by: Map<string, { app: string; platform: string; ok: number; failed: number }> }>();
  for (const d of days) {
    for (const [op, n] of Object.entries(d.ops ?? {})) {
      const row = rows.get(op) ?? { op, started: 0, ok: 0, failed: 0, user: 0, queued: 0, rate: null, versions: [], by: new Map() };
      for (const o of OUTCOMES) row[o] += n[o] ?? 0;
      const key = `${d.platform} ${d.app}`;
      const v = row.by.get(key) ?? { app: d.app ?? "", platform: d.platform ?? "", ok: 0, failed: 0 };
      v.ok += n.ok ?? 0; v.failed += n.failed ?? 0;
      row.by.set(key, v); rows.set(op, row);
    }
  }
  const newest = (a: { app: string }, b: { app: string }) => b.app.localeCompare(a.app, "en", { numeric: true });
  return [...rows.values()].map(({ by, ...r }) => ({
    ...r, rate: successRate(r.ok, r.failed),
    versions: [...by.values()].filter((v) => v.ok + v.failed).map((v) => ({ ...v, rate: successRate(v.ok, v.failed) })).sort(newest),
  })).sort((a, b) => b.failed - a.failed || (a.rate ?? 101) - (b.rate ?? 101) || b.ok - a.ok);
}

// ---- the mails ------------------------------------------------------------------------------------------------------------------------

/** What a function is called in the mails and on the page: Arabic, English. */
export const OP_NAMES: Record<string, [string, string]> = {
  sign_in: ["تسجيل الدخول", "Sign in"], sign_up: ["إنشاء حساب", "New account"], password_reset: ["استعادة كلمة المرور", "Password reset"],
  session_restore: ["فتح التطبيق لمستخدم مسجّل", "Opening the app signed in"],
  explore_load: ["تحميل الاستكشاف", "Explore loads"], explore_check: ["ظهور المكان في الاستكشاف", "A live place shows in Explore"],
  listing_draft: ["حفظ مسودّة مكان", "Saving a place (draft)"], listing_publish: ["نشر مكان", "Publishing a place"], listing_edit: ["تعديل مكان", "Editing a place"],
  listing_status: ["إيقاف مكان أو إعادته", "Pausing or resuming a place"], listing_delete: ["حذف مكان", "Deleting a place"], photo_upload: ["رفع الصور", "Photo upload"],
  price_change: ["تغيير السعر", "Change price"], blackout: ["إغلاق وقت", "Closing a time"], verification_request: ["طلب التوثيق", "Verification request"],
  booking_request: ["إرسال طلب حجز", "Booking request"], booking_accept: ["قبول حجز", "Accepting a booking"], booking_decline: ["رفض حجز", "Declining a booking"],
  booking_cancel: ["إلغاء حجز", "Cancelling a booking"], mark_received: ["تأشير «قُبض»", "Mark as received"], mark_paid: ["تأشير «دُفع»", "Mark as paid"],
  undo_received: ["تراجع عن «قُبض»", "Undo received"], undo_paid: ["تراجع عن «دُفع»", "Undo paid"], payment_reminder: ["تذكير بالدفع", "Payment reminder"],
  plans_load: ["تحميل الخطط", "Plans load"], purchase: ["الاشتراك", "Subscribing"], plan_activation: ["تفعيل الخطة", "Plan activation"],
  restore_purchase: ["استعادة الاشتراك", "Restore purchase"], profile_save: ["حفظ الملف الشخصي", "Saving the profile"], push_register: ["تسجيل الإشعارات", "Notification set-up"],
  offline_send: ["إرسال ما حُفظ بلا إنترنت", "Sending what was saved offline"], update_check: ["فحص التحديث", "Update check"],
  server_call: ["طلب من الخادم", "Server call"], report_block: ["إبلاغ أو حظر", "Report or block"], account_delete: ["حذف الحساب", "Account deletion"],
  data_export: ["تصدير البيانات", "Data export"], other: ["غير ذلك", "Something else"], crash: ["توقّف التطبيق", "App crash"],
};
export const opName = (op: string): string => (OP_NAMES[op] ? `${OP_NAMES[op][1]} / ${OP_NAMES[op][0]}` : op);

export interface IssueRow { platform: string; op: string; detail: string; code: string; total: number; sinceAlert: number; isNew: boolean; versions: string[]; firstAt: number; lastAt: number }
const PLATFORM: Record<string, string> = { android: "Android", ios: "iPhone", server: "Server" };
const issueLine = (i: IssueRow) =>
  `- ${opName(i.op)} · ${PLATFORM[i.platform] ?? i.platform} · ${i.code}${i.detail ? ` · ${i.detail}` : ""} · ${i.isNew ? "NEW" : "again"}, ${i.sinceAlert} time${i.sinceAlert === 1 ? "" : "s"}` +
  `${i.isNew ? "" : ` since the last mail (${i.total} in all)`} · versions: ${i.versions.join(", ") || "-"} · last ${new Date(i.lastAt).toISOString().slice(0, 16)}Z`;

const CONSOLE = "https://pro-host.tech/console";

/** One mail for everything that is due, never one per failure. Technical words only: nothing in it says who. */
export function alertMail(issues: IssueRow[]) {
  const fresh = issues.filter((i) => i.isNew).length;
  const what = fresh === issues.length ? `${fresh} new` : fresh ? `${fresh} new, ${issues.length - fresh} repeating` : `${issues.length} repeating`;
  return {
    subject: `[ProHost health] Alert: ${what}`,
    text: `في خلل بالتطبيق لازم ينشاف. / Something in the app needs a look.\n\n${issues.map(issueLine).join("\n")}\n\nConsole > App health: ${CONSOLE}\nCrash details: Firebase console > Crashlytics.`,
  };
}

export const SUMMARY_DAYS = 3;
export interface SummaryInput { from: string; to: string; rows: OpRow[]; issues: IssueRow[]; phones: number; reports: number }

/**
 * The mail of every [SUMMARY_DAYS] days, read by the one who checks the records. One line per function. It always goes, and it says whether any
 * phone reported at all: no failures and no reports is not the same as "fine".
 */
export function summaryMail(s: SummaryInput) {
  const failed = s.rows.reduce((n, r) => n + r.failed, 0) + s.issues.filter((i) => i.platform === "server").reduce((n, i) => n + i.sinceAlert, 0);
  const verdict = s.reports === 0 ? "NO REPORTS" : failed === 0 ? "ALL FINE" : `${failed} FAILURE${failed === 1 ? "" : "S"}`;
  const head = s.reports === 0
    ? "No phone reported in these days. That does not mean that all is fine: either nobody used a version that records, or the recording is broken."
    : `${s.reports} reports from ${s.phones} phone${s.phones === 1 ? "" : "s"}.${failed ? "" : " Nothing failed."}`;
  const rows = s.rows.filter((r) => r.started || r.ok || r.failed || r.queued).map((r) =>
    `- ${r.op} (${OP_NAMES[r.op]?.[1] ?? r.op}): tries ${Math.max(r.started, r.ok + r.failed + r.user + r.queued)}, failures ${r.failed}, worked ${r.rate === null ? "-" : `${r.rate}%`}` +
    `${r.user ? `, stopped by the person ${r.user}` : ""}${r.queued ? `, waited for internet ${r.queued}` : ""}` +
    `${r.versions.length ? ` · ${r.versions.map((v) => `${PLATFORM[v.platform] ?? v.platform} ${v.app}: ${v.failed} of ${v.ok + v.failed} failed`).join("; ")}` : ""}`);
  const fresh = s.issues.filter((i) => i.isNew);
  const line = (i: IssueRow) => `- ${i.op} · ${i.platform} · ${i.code}${i.detail ? ` · ${i.detail}` : ""} · ${i.total} in all · versions: ${i.versions.join(", ") || "-"} · first ${new Date(i.firstAt).toISOString().slice(0, 10)}`;
  return {
    subject: `[ProHost health] Summary ${s.from} to ${s.to}: ${verdict}`,
    text: [
      `${verdict}. ${head}`,
      ...(rows.length ? ["", "FUNCTIONS", ...rows] : []),
      ...(s.issues.length ? ["", `NEW ERRORS (${fresh.length})`, ...(fresh.length ? fresh.map(line) : ["- none"]), "", "OTHER ERRORS SEEN", ...(s.issues.length > fresh.length ? s.issues.filter((i) => !i.isNew).map(line) : ["- none"])] : []),
      "", `Console > App health: ${CONSOLE}`,
    ].join("\n"),
  };
}

/** Where the mails go: the admin mailbox, and the addresses in the server's own settings (`app_config/app_health`.mailTo), never in the code. */
export function recipients(config: { mailTo?: unknown } | undefined, admin: string): string[] {
  const more = (Array.isArray(config?.mailTo) ? config!.mailTo : []).filter((a): a is string => typeof a === "string" && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(a.trim()));
  return [...new Set([admin, ...more.map((a) => a.trim().toLowerCase())])].slice(0, 4);
}

/** The summary is due at 8 in Beirut, [SUMMARY_DAYS] days after the last one (a run that came late doesn't push the next one back a day). */
export const summaryDue = (lastAt: number | undefined, now: number, hourInBeirut: number): boolean =>
  hourInBeirut >= 8 && hourInBeirut < 20 && (!lastAt || now - lastAt >= SUMMARY_DAYS * DAY_MS - 6 * 3_600_000);
