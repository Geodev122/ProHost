/** App health's three collections, all server-only and deleted by themselves (TTL on `expireAt`): see docs/claude/app-health.md. */
import { FieldValue, Firestore, Timestamp } from "firebase-admin/firestore";
import { alertDue, COUNT_DAYS, Count, DAY_MS, Failure, FAILURE_DAYS, Issue, issueKey, IssueRow } from "./healthRules";

export const FAILURES = "app_health_failures";
export const ISSUES = "app_health_issues";
export const DAILY = "app_health_daily";
export const BATCHES = "app_health_batches";

export interface Source { platform: string; app: string; build: string; os: string; device: string; lang: string; install: string }
export const expires = (now: number, days: number) => Timestamp.fromMillis(now + days * DAY_MS);

/** The day's counters for this version, added up in one write. */
export async function addCounts(db: Firestore, phone: Source, counts: Count[], now: number): Promise<void> {
  const days = new Map<string, Record<string, Record<string, number>>>();
  for (const c of counts) {
    const ops = days.get(c.day) ?? {}; const op = (ops[c.op] ??= {});
    op[c.outcome] = (op[c.outcome] ?? 0) + c.n;
    days.set(c.day, ops);
  }
  await Promise.all([...days].map(([day, ops]) => db.collection(DAILY).doc(`${day}_${phone.platform}_${phone.app}_${phone.build}`).set({
    day, platform: phone.platform, app: phone.app, build: phone.build, reports: FieldValue.increment(1),
    ...(phone.install ? { phones: FieldValue.arrayUnion(phone.install.slice(0, 12)) } : {}),
    ops: Object.fromEntries(Object.entries(ops).map(([op, o]) => [op, Object.fromEntries(Object.entries(o).map(([k, n]) => [k, FieldValue.increment(n)]))])),
    expireAt: expires(now, COUNT_DAYS),
  }, { merge: true })));
}

/** Each failure as it was, and its kind (the issue) with how often, in which versions, and whether the admins should hear of it. */
export async function addFailures(db: Firestore, from: Source, failures: Failure[], now: number): Promise<void> {
  if (!failures.length) return;
  const batch = db.batch();
  const kinds = new Map<string, Failure[]>();
  for (const f of failures) {
    const key = issueKey(from.platform, f.op, f.detail, f.code);
    kinds.set(key, [...(kinds.get(key) ?? []), f]);
    batch.set(db.collection(FAILURES).doc(f.id), {
      at: f.at, op: f.op, code: f.code, detail: f.detail, screen: f.screen, n: f.n, issue: key,
      platform: from.platform, app: from.app, build: from.build, os: from.os, device: from.device, lang: from.lang, install: from.install,
      expireAt: expires(now, FAILURE_DAYS),
    });
  }
  await batch.commit();
  for (const [key, list] of kinds) {
    const ref = db.collection(ISSUES).doc(key);
    const f = list[0], n = list.reduce((s, x) => s + x.n, 0), last = Math.max(...list.map((x) => x.at));
    await db.runTransaction(async (tx) => {
      const old = (await tx.get(ref)).data() as (Issue & { versions?: string[] }) | undefined;
      const issue = { firstAt: old?.firstAt ?? last, lastAt: Math.max(old?.lastAt ?? 0, last), total: (old?.total ?? 0) + n, sinceAlert: (old?.sinceAlert ?? 0) + n, alertedAt: old?.alertedAt ?? null };
      tx.set(ref, {
        ...issue, platform: from.platform, op: f.op, detail: f.detail, code: f.code,
        versions: [...new Set([...(old?.versions ?? []), from.app])].slice(-12),
        // A tester's build is kept and shown, but never rings.
        due: from.build !== "debug" && alertDue(issue, f.code, now),
        expireAt: expires(now, COUNT_DAYS),
      });
    });
  }
}

export const issueRow = (d: FirebaseFirestore.DocumentData): IssueRow => ({
  platform: d.platform ?? "", op: d.op ?? "", detail: d.detail ?? "", code: d.code ?? "", total: d.total ?? 0, sinceAlert: d.sinceAlert ?? 0,
  isNew: !d.alertedAt, versions: d.versions ?? [], firstAt: d.firstAt ?? 0, lastAt: d.lastAt ?? 0,
});
