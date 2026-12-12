import * as admin from "firebase-admin";
import { Prospect } from "./prospect";
import { Stats, parseStats } from "./plan";
import { PlanTask } from "./plan";
import { Used } from "./budget";
import { entryId } from "../website/addressBook";

/**
 * Firestore for the research agent. All collections are server-only (firestore.rules deny clients):
 *   research_prospects/{id}  every prospect found (deduped by `keys`), with its sheet status
 *   research_runs/{day}      the day's plan, task progress, budget counters, demand seen, errors
 *   research_queue/{id}      follow-ups: Instagram usernames to look up (disc_…) and websites to read (site_…)
 *   research_seen/{id}       media, pages and result URLs already read (skip next time)
 *   research_stats/main      query yields, hashtag window, segment weights, learned terms
 *   research_requests/{id}   Maintenance → function requests (probe / run / digest), answered in the same doc
 */

const db = () => admin.firestore();
export const PROSPECTS = "research_prospects";
export const RUNS = "research_runs";
export const QUEUE = "research_queue";
export const SEEN = "research_seen";
export const STATS = "research_stats";
export const REQUESTS = "research_requests";

export interface TaskState extends PlanTask { status: "pending" | "done" | "failed" | "skipped"; found?: number; note?: string }

export interface DemandItem { text: string; link: string; city: string; at: string }

export interface RunDoc {
  day: string;
  tasks: TaskState[];
  used: Partial<Used>;
  counts: Record<string, number>;
  demand: DemandItem[];
  errors: string[];
  lockUntil?: number;
  plannedAt?: number;
  lastRunAt?: number;
  digestSentAt?: number;
}

export const runRef = (day: string) => db().collection(RUNS).doc(day);

export async function loadRun(day: string): Promise<RunDoc | null> {
  const s = await runRef(day).get();
  if (!s.exists) return null;
  const d = s.data() ?? {};
  return {
    day, tasks: (d.tasks ?? []) as TaskState[], used: (d.used ?? {}) as Partial<Used>, counts: (d.counts ?? {}) as Record<string, number>,
    demand: (d.demand ?? []) as DemandItem[], errors: (d.errors ?? []) as string[], lockUntil: d.lockUntil as number | undefined,
    plannedAt: d.plannedAt as number | undefined, lastRunAt: d.lastRunAt as number | undefined, digestSentAt: d.digestSentAt as number | undefined,
  };
}

/** One run at a time per day (scheduled hourly runs and a manual `researchrun` must not overlap). */
export async function acquireLock(day: string, ms: number): Promise<boolean> {
  const ref = runRef(day);
  return db().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const until = Number(s.data()?.lockUntil ?? 0);
    if (until > Date.now()) return false;
    tx.set(ref, { day, lockUntil: Date.now() + ms }, { merge: true });
    return true;
  });
}

export async function releaseLock(day: string): Promise<void> {
  await runRef(day).set({ lockUntil: 0 }, { merge: true }).catch(() => undefined);
}

export async function saveRun(run: RunDoc): Promise<void> {
  await runRef(run.day).set({
    day: run.day, tasks: run.tasks, used: run.used, counts: run.counts, demand: run.demand.slice(-40), errors: run.errors.slice(-30),
    lastRunAt: Date.now(), ...(run.plannedAt ? { plannedAt: run.plannedAt } : {}),
  }, { merge: true });
}

export const statsRef = () => db().collection(STATS).doc("main");
export async function loadStats(): Promise<Stats> { return parseStats((await statsRef().get()).data()); }
export async function saveStats(s: Stats): Promise<void> { await statsRef().set(s); }

/** An earlier prospect sharing any identifier (≤ 30 keys per query: Firestore's array-contains-any limit). */
export async function findExisting(keys: string[]): Promise<Prospect | null> {
  for (let i = 0; i < keys.length; i += 30) {
    const q = await db().collection(PROSPECTS).where("keys", "array-contains-any", keys.slice(i, i + 30)).limit(1).get();
    if (!q.empty) return q.docs[0].data() as Prospect;
  }
  return null;
}

export async function saveProspect(p: Prospect): Promise<void> {
  await db().collection(PROSPECTS).doc(p.id).set({ ...p, updatedAt: Date.now() });
}

export async function prospectsFoundOn(day: string): Promise<Prospect[]> {
  const q = await db().collection(PROSPECTS).where("foundDay", "==", day).limit(500).get();
  return q.docs.map((d) => d.data() as Prospect);
}

export async function pendingSheetProspects(): Promise<Prospect[]> {
  const q = await db().collection(PROSPECTS).where("sheet", "==", "pending").limit(200).get();
  return q.docs.map((d) => d.data() as Prospect);
}

export async function markSheet(ids: string[], sheet: Prospect["sheet"], note = ""): Promise<void> {
  const batch = db().batch();
  for (const id of ids) batch.update(db().collection(PROSPECTS).doc(id), { sheet, sheetNote: note, sheetAt: Date.now() });
  if (ids.length) await batch.commit();
}

/** Seen within `days`? (media ids, page ids, search result URLs) */
export async function seenRecently(ids: string[], days: number): Promise<Set<string>> {
  const out = new Set<string>();
  if (!ids.length) return out;
  const refs = ids.map((id) => db().collection(SEEN).doc(id));
  const snaps = await db().getAll(...refs);
  const cutoff = Date.now() - days * 86_400_000;
  snaps.forEach((s, i) => { if (s.exists && Number(s.data()?.at ?? 0) >= cutoff) out.add(ids[i]); });
  return out;
}

export async function markSeen(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 400) {
    const batch = db().batch();
    for (const id of ids.slice(i, i + 400)) batch.set(db().collection(SEEN).doc(id), { at: Date.now() });
    await batch.commit();
  }
}

export interface FollowUp { id: string; kind: "discovery" | "site"; target: string; prio: number; day: string; status: "pending" | "done" | "failed"; prospectId?: string; at: number }

/** Queues an Instagram lookup / website read unless it was done in the last 30 days. Returns true when newly queued. */
export async function enqueue(kind: FollowUp["kind"], target: string, prio: number, day: string, prospectId = ""): Promise<boolean> {
  const id = `${kind === "discovery" ? "disc" : "site"}_${kind === "discovery" ? target.toLowerCase() : Buffer.from(target).toString("base64url").slice(0, 120)}`;
  const ref = db().collection(QUEUE).doc(id);
  return db().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const d = s.data();
    if (s.exists && (d?.status === "pending" || Number(d?.at ?? 0) > Date.now() - 30 * 86_400_000)) {
      if (prospectId && d?.status === "pending" && !d?.prospectId) tx.update(ref, { prospectId });
      return false;
    }
    tx.set(ref, { id, kind, target, prio, day, status: "pending", prospectId, at: Date.now() });
    return true;
  });
}

export async function pendingFollowUps(kind: FollowUp["kind"], limit: number): Promise<FollowUp[]> {
  const q = await db().collection(QUEUE).where("status", "==", "pending").limit(400).get();
  return q.docs.map((d) => d.data() as FollowUp).filter((f) => f.kind === kind).sort((a, b) => b.prio - a.prio || a.at - b.at).slice(0, limit);
}

export async function finishFollowUp(id: string, status: "done" | "failed", note = ""): Promise<void> {
  await db().collection(QUEUE).doc(id).set({ status, note, at: Date.now() }, { merge: true });
}

export async function getProspect(id: string): Promise<Prospect | null> {
  const s = await db().collection(PROSPECTS).doc(id).get();
  return s.exists ? (s.data() as Prospect) : null;
}

/** Unsubscribed or suppressed addresses in the website address book (mailing_list). */
export async function suppressedEmails(emails: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (!emails.length) return out;
  const refs = emails.map((e) => db().collection("mailing_list").doc(entryId(e)));
  const snaps = await db().getAll(...refs);
  snaps.forEach((s, i) => { if (s.exists && s.data()?.subscribed === false) out.add(emails[i]); });
  return out;
}

/** Retention, run daily by researchPlan: prospects that never reached the sheet go after 180 days; read-marks,
 *  finished follow-ups and old run docs after their dedupe windows. Written prospects stay (they are in the sheet). */
export const RETENTION_DAYS = { prospects: 180, seen: 130, queue: 45, runs: 120 } as const;

export async function prune(now = Date.now(), limit = 400): Promise<Record<string, number>> {
  const day = 86_400_000;
  const out: Record<string, number> = {};
  const del = async (key: string, refs: admin.firestore.DocumentReference[]) => {
    for (let i = 0; i < refs.length; i += 400) {
      const batch = db().batch();
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    out[key] = refs.length;
  };
  const old = await db().collection(PROSPECTS).where("foundAt", "<", now - RETENTION_DAYS.prospects * day).limit(limit).get();
  await del("prospects", old.docs.filter((d) => d.get("sheet") !== "written").map((d) => d.ref));
  const seen = await db().collection(SEEN).where("at", "<", now - RETENTION_DAYS.seen * day).limit(limit).get();
  await del("seen", seen.docs.map((d) => d.ref));
  const queue = await db().collection(QUEUE).where("at", "<", now - RETENTION_DAYS.queue * day).limit(limit).get();
  await del("queue", queue.docs.map((d) => d.ref));
  const cutoffDay = new Date(now - RETENTION_DAYS.runs * day).toISOString().slice(0, 10);
  const runs = await db().collection(RUNS).where(admin.firestore.FieldPath.documentId(), "<", cutoffDay).limit(50).get();
  await del("runs", runs.docs.map((d) => d.ref));
  return out;
}
