/**
 * B6: verified payment events pushed to the sales console (docs/SALES_API.md, "Live payment events").
 *
 * The source is the verified ledger `sales_payments` (paymentsLedger.ts: Play Orders API / RTDN, Apple-signed JWS), never the app.
 *  - A ledger row of an account linked to an agent (`sales_attributions/{uid}`) is queued once in server-only `sales_outbox/{eventId}`
 *    and sent at once: a POST of one event to the console's `pushUrl`, with a Google ID token minted by this function's runtime
 *    account (run-triggers; no key file), audience `pushAudience`.
 *  - Anything but a 2xx is retried every 15 minutes (`salesPushRetry`). After 3 days of failures the admins are alerted once; after
 *    14 days the event is given up (`expired`; Maintenance `salesadapter` shows the counts).
 *  - Linking an account (any way: tagAgent, an invite, a join link, an admin move) queues its payments of this month.
 *  - A Play refund the notification missed is caught by the daily voided-purchases sweep (`salesVoidedSweep`).
 * The console de-duplicates by `event_id`: an event may arrive twice (a retry after a lost answer), never with different content.
 * Store test purchases (Play license testers, App Store sandbox) are not sent unless `pushTest` is on in `app_config/sales_adapter`.
 * Status events (invited, activated, listing published; salesStatusEvents.ts, triggers in salesStatus.ts) use the same queue: their
 * entry holds the event itself (`kind: "status"`), a payment's entry points at its ledger row.
 */
import * as logger from "firebase-functions/logger";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";
import { ONE_INSTANCE, isTooOldToRetry } from "../lib/eventAge";
import { googleApis } from "../lib/googleApis";
import { sendEmail } from "../lib/email";
import { esc } from "../lib/emailTemplates";
import { sendPushToAdmins } from "../lib/push";
import { getPlayPublisher, PACKAGE_NAME } from "../billing/billingHelpers";
import { resolvePurchaseUid } from "../billing/purchaseLinks";
import { beirutMonth, completePlayAmounts, ledgerFromPlayVoided, PAYMENTS, PaymentEvent } from "./paymentsLedger";
import { isPublishedListing, StatusFact, statusEventId, statusFactsAtLink, StatusKind } from "./salesStatusEvents";

export const OUTBOX = "sales_outbox";
const ATTRIBUTIONS = "sales_attributions";
const CONFIG_DOC = "sales_adapter";
export const PUSH_VERSION = 1;
export const RETRY_MS = 15 * 60_000;
export const ALERT_AFTER_MS = 3 * 24 * 3600_000;
export const GIVE_UP_AFTER_MS = 14 * 24 * 3600_000;
/** A row stored before the store gave its amount waits this long for it, then goes with `amount: null`. */
export const AMOUNT_WAIT_MS = 24 * 3600_000;
/** A Play payment waits this long for the store's net amount (the daily sweep reads the order again), then goes with `net: null`. */
export const NET_WAIT_MS = 26 * 3600_000;
const LEASE_MS = 2 * 60_000;
const TRIGGER_MAX_AGE_MS = 24 * 3600_000;
const VOIDED_WINDOW_MS = 3 * 24 * 3600_000;
const DEFAULT_ALERT_TO = "admin@pro-host.tech";

export interface LedgerRow extends PaymentEvent {
  userCode?: string | null;
  recordedAt?: number;
}

export interface Link {
  agentId: string;
  leadId: string;
  userCode: string | null;
  /** Linked with an agent code: the code, and the agent the account had before, if any. */
  code?: string;
  movedFrom?: string | null;
}

export interface OutboxEntry {
  eventId: string;
  uid: string;
  agentId: string;
  leadId: string;
  userCode: string | null;
  state: "pending" | "sent" | "expired";
  attempts: number;
  createdAt: number;
  nextAt: number;
  firstFailAt: number | null;
  lastStatus: number | null;
  lastError: string | null;
  sentAt: number | null;
  alertedAt: number | null;
  leaseUntil: number;
  /** Absent on payment entries (the first kind). A status entry carries the event; a payment entry points at its ledger row. */
  kind?: "payment" | "status";
  status?: StatusKind;
  at?: number;
  inviteId?: string | null;
  channel?: "email" | "phone" | null;
  /** Server-side only: the listing re-checked before sending. Never sent. */
  listingId?: string | null;
  listingCode?: string | null;
  /** The agent code the account was linked with (absent when it wasn't), and the agent it had before. */
  code?: string;
  movedFrom?: string | null;
}

export interface PushSettings {
  pushUrl: string;
  pushAudience: string;
  pushTest: boolean;
  alertTo: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function pushSettingsFrom(d: Record<string, unknown> | undefined): PushSettings {
  const pushUrl = str(d?.pushUrl);
  const alertTo = str(d?.alertTo).toLowerCase();
  return {
    pushUrl: /^https:\/\/[^\s/]+(\/\S*)?$/.test(pushUrl) ? pushUrl : "",
    pushAudience: str(d?.pushAudience) || pushUrl,
    pushTest: d?.pushTest === true,
    alertTo: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(alertTo) ? alertTo : DEFAULT_ALERT_TO,
  };
}

/** The agent an account is linked to, or null (pure). */
export function linkOf(d: Record<string, unknown> | undefined): Link | null {
  const agentId = str(d?.agentId);
  const leadId = str(d?.leadId);
  if (!agentId) return null;
  const code = str(d?.userCode);
  const agentCode = d?.via === "code" ? str(d.code) : "";
  return { agentId, leadId, userCode: code || null, ...(agentCode ? { code: agentCode, movedFrom: str(d?.movedFrom) || null } : {}) };
}

/** Only linked accounts' events go, and store test purchases only while `pushTest` is on (pure). */
export function shouldQueue(row: Pick<PaymentEvent, "test">, link: Link | null, pushTest: boolean): boolean {
  return !!link && (row.test !== true || pushTest);
}

export function newEntry(row: LedgerRow, link: Link, now: number): OutboxEntry {
  return {
    eventId: row.eventId, uid: row.uid, agentId: link.agentId, leadId: link.leadId, userCode: link.userCode ?? row.userCode ?? null,
    state: "pending", attempts: 0, createdAt: now, nextAt: now, firstFailAt: null, lastStatus: null, lastError: null, sentAt: null,
    alertedAt: null, leaseUntil: 0,
  };
}

/** A status event's queue entry (pure). [delayMs] holds the first attempt back (a listing waits for publish validation). */
export function newStatusEntry(fact: StatusFact, uid: string, link: Link, now: number, delayMs = 0): OutboxEntry {
  return {
    eventId: statusEventId(fact, link), uid, agentId: link.agentId, leadId: link.leadId, userCode: link.userCode,
    state: "pending", attempts: 0, createdAt: now, nextAt: now + delayMs, firstFailAt: null, lastStatus: null, lastError: null,
    sentAt: null, alertedAt: null, leaseUntil: 0,
    kind: "status", status: fact.status, at: fact.at, inviteId: fact.inviteId ?? null, channel: fact.channel ?? null,
    listingId: fact.listingId ?? null, listingCode: fact.listingCode ?? null,
    ...(link.code ? { code: link.code, movedFrom: link.movedFrom ?? null } : {}),
  };
}

/**
 * A status event as the console receives it (pure; the contract in docs/SALES_API.md, "Status events"). `user_id` is null only for
 * a phone invite, which has no account yet. No names, contacts or ProHost ids.
 */
export function statusPushBody(entry: OutboxEntry, userCode: string | null): Record<string, unknown> {
  return {
    version: PUSH_VERSION,
    kind: "status",
    event_id: entry.eventId,
    status: entry.status,
    user_id: userCode,
    agent_id: entry.agentId,
    lead_id: entry.leadId,
    invite_id: entry.inviteId ?? null,
    channel: entry.channel ?? null,
    listing_id: entry.listingCode ?? null,
    date: new Date(entry.at ?? entry.createdAt).toISOString(),
    ...(entry.code ? { code: entry.code, previous_agent_id: entry.movedFrom ?? null } : {}),
  };
}

/**
 * The one event the console receives (pure; the contract in docs/SALES_API.md). Amounts are what the store charged or refunded,
 * as a positive number in [currency]; `type` says which. No names, contacts or ProHost ids: `user_id` is the account code.
 */
export function pushBody(row: LedgerRow, entry: Pick<OutboxEntry, "agentId" | "leadId">, userCode: string): Record<string, unknown> {
  const micros = typeof row.amountMicros === "number" && Number.isFinite(row.amountMicros) ? Math.round(row.amountMicros) : null;
  return {
    version: PUSH_VERSION,
    kind: "payment",
    event_id: row.eventId,
    user_id: userCode,
    agent_id: entry.agentId,
    lead_id: entry.leadId,
    store: row.store,
    type: row.type,
    amount: micros === null ? null : micros / 1_000_000,
    amount_micros: micros,
    ...(row.netMicros !== undefined ? { net_micros: row.netMicros } : {}),
    currency: row.currency ?? null,
    plan: row.tier,
    interval: row.interval ?? null,
    product_id: row.productId,
    plan_id: row.planId ?? null,
    date: new Date(row.at).toISOString(),
    month: row.month || beirutMonth(row.at),
    test: row.test === true,
  };
}

export type SendStep = "skip" | "hold" | "drop" | "send";

/** What to do with a queued event now (pure). */
export function beforeSend(entry: OutboxEntry, row: LedgerRow | null, pushUrl: string, now: number): SendStep {
  if (entry.state !== "pending" || entry.leaseUntil > now) return "skip";
  if (!row) return "drop";
  const waitingForAmount = row.amountMicros === null && row.type !== "cancellation" && now - (row.recordedAt ?? row.at) < AMOUNT_WAIT_MS;
  // Google gives our share with the order, sometimes a little later; the console pays agents from it.
  const waitingForNet = row.store === "google_play" && row.netMicros === null && row.type !== "cancellation" && row.type !== "refund" &&
    row.test !== true && now - (row.recordedAt ?? row.at) < NET_WAIT_MS;
  if (waitingForAmount || waitingForNet || !pushUrl) return "hold";
  return "send";
}

/**
 * The same for a status event (pure). [listingLive] is the listing's state now (null for other kinds): a listing that is no longer
 * live is dropped, and its entry deleted so that publishing it again queues it again.
 */
export function beforeSendStatus(entry: OutboxEntry, listingLive: boolean | null, pushUrl: string, now: number): SendStep {
  if (entry.state !== "pending" || entry.leaseUntil > now) return "skip";
  if (entry.status === "listing_published" && listingLive !== true) return "drop";
  return pushUrl ? "send" : "hold";
}

/** A phone invite has no account yet; every other event needs the account code. */
export const needsUserCode = (entry: Pick<OutboxEntry, "kind" | "status">): boolean => !(entry.kind === "status" && entry.status === "invited");

export type PostResult = { status: number } | { error: string };

/** The queue entry's update after one attempt (pure). */
export function afterAttempt(entry: OutboxEntry, result: PostResult, now: number): Partial<OutboxEntry> {
  const attempts = entry.attempts + 1;
  if ("status" in result && result.status >= 200 && result.status < 300) {
    return { state: "sent", sentAt: now, attempts, lastStatus: result.status, lastError: null, leaseUntil: 0 };
  }
  const firstFailAt = entry.firstFailAt ?? now;
  return {
    attempts, firstFailAt, leaseUntil: 0, nextAt: now + RETRY_MS,
    lastStatus: "status" in result ? result.status : null,
    lastError: "status" in result ? `http_${result.status}` : result.error.replace(/\s+/g, " ").slice(0, 120),
    state: now - firstFailAt >= GIVE_UP_AFTER_MS ? "expired" : "pending",
  };
}

/** A queued event that has failed for 3 days and has not been reported yet (pure). */
export function needsAlert(entry: OutboxEntry, now: number): boolean {
  return entry.state === "pending" && entry.firstFailAt !== null && now - entry.firstFailAt >= ALERT_AFTER_MS && !entry.alertedAt;
}

export async function loadSettings(): Promise<PushSettings> {
  return pushSettingsFrom((await getFirestore().collection("app_config").doc(CONFIG_DOC).get()).data());
}

/** POSTs one event with an ID token of the runtime account. Never throws; never logs the token or the body. */
async function postEvent(url: string, audience: string, body: Record<string, unknown>): Promise<PostResult> {
  try {
    const client = await new (googleApis().auth).GoogleAuth().getIdTokenClient(audience);
    const token = await client.idTokenProvider.fetchIdToken(audience);
    const r = await fetch(url, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "ProHost-sales-push/1" },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    await r.arrayBuffer().catch(() => undefined); // the answer's body is not read further
    return { status: r.status };
  } catch (err) {
    const e = err as Error;
    return { error: e.name === "TimeoutError" ? "timeout" : `${e.name}: ${e.message}` };
  }
}

/** Queues the entries once each (create-if-absent); returns the event ids newly queued. */
async function enqueue(entries: OutboxEntry[]): Promise<string[]> {
  const db = getFirestore();
  const created: string[] = [];
  for (const entry of entries) {
    try {
      await db.collection(OUTBOX).doc(entry.eventId).create(entry);
      created.push(entry.eventId);
    } catch (err) {
      if ((err as { code?: number }).code !== 6) throw err; // ALREADY_EXISTS: queued before
    }
  }
  return created;
}

/**
 * Queues one status event of a linked account (or of an invite) and, unless it has to wait, tries it at once. Idempotent: the
 * event id is stable, so a second trigger or a retry queues nothing new.
 */
export async function queueStatus(fact: StatusFact, uid: string, link: Link, opts: { delayMs?: number; now?: number } = {}): Promise<boolean> {
  const now = opts.now ?? Date.now();
  const entry = newStatusEntry(fact, uid, link, now, opts.delayMs ?? 0);
  const created = await enqueue([entry]);
  if (created.length && !opts.delayMs) await deliver(entry.eventId, await loadSettings(), now);
  return created.length > 0;
}

/** One delivery attempt of a queued event. Returns what happened; never throws. */
export async function deliver(eventId: string, s: PushSettings, now = Date.now()): Promise<"sent" | "failed" | SendStep | "missing"> {
  try {
    const db = getFirestore();
    const ref = db.collection(OUTBOX).doc(eventId);
    const claim = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const entry = snap.data() as OutboxEntry;
      if (entry.kind === "status") {
        // A listing is checked again: only one that is still live (and still the account's) goes.
        let listingLive: boolean | null = null;
        if (entry.status === "listing_published") {
          const l = entry.listingId ? await tx.get(db.collection("workspace_listings").doc(entry.listingId)) : null;
          listingLive = !!l?.exists && isPublishedListing(l.data()) && l.get("ownerId") === entry.uid;
        }
        const step = beforeSendStatus(entry, listingLive, s.pushUrl, now);
        if (step === "send") tx.update(ref, { leaseUntil: now + LEASE_MS });
        if (step === "drop") tx.delete(ref);
        return { step, entry, row: null };
      }
      const rowSnap = await tx.get(db.collection(PAYMENTS).doc(eventId));
      const row = rowSnap.exists ? (rowSnap.data() as LedgerRow) : null;
      const step = beforeSend(entry, row, s.pushUrl, now);
      if (step === "send") tx.update(ref, { leaseUntil: now + LEASE_MS });
      // Waiting for the store's amount: look again next round. No push URL yet: nothing is written, the retry job waits.
      if (step === "hold" && s.pushUrl) tx.update(ref, { nextAt: now + RETRY_MS });
      if (step === "drop") tx.update(ref, { state: "expired", lastError: "no_ledger_row", leaseUntil: 0 });
      return { step, entry, row };
    });
    if (!claim) return "missing";
    const { entry, row } = claim;
    if (claim.step !== "send" || (entry.kind !== "status" && !row)) return claim.step;
    let userCode = entry.userCode ?? row?.userCode ?? null;
    if (!userCode && entry.uid) {
      const code = (await db.collection("user_profiles").doc(entry.uid).get()).get("displayCode");
      userCode = typeof code === "string" && code ? code : null;
    }
    const body = entry.kind === "status" ? statusPushBody(entry, userCode) : row && userCode ? pushBody(row, entry, userCode) : null;
    const result: PostResult = body && (userCode || !needsUserCode(entry))
      ? await postEvent(s.pushUrl, s.pushAudience || s.pushUrl, body)
      : { error: "no_user_code" };
    const update = afterAttempt(entry, result, Date.now());
    await ref.update(userCode && !entry.userCode ? { ...update, userCode } : update);
    logger.info("sales_push", {
      kind: entry.kind ?? "payment", ...(row ? { store: row.store, type: row.type } : { status: entry.status }),
      outcome: update.state, attempts: update.attempts, http: update.lastStatus ?? null, error: update.lastError ?? null,
    });
    return update.state === "sent" ? "sent" : "failed";
  } catch (err) {
    logger.warn(`sales_push: ${(err as Error).message.slice(0, 160)}`);
    return "failed";
  }
}

/** A verified ledger row of a linked account: queue it and try at once. Retried (enqueue is idempotent) for a day at most. */
export const salesPaymentToConsole = onDocumentWritten(
  { document: `${PAYMENTS}/{eventId}`, ...runAs("triggers"), retry: true },
  async (event) => {
    if (isTooOldToRetry(event.time, TRIGGER_MAX_AGE_MS)) return;
    const after = event.data?.after;
    if (!after?.exists) return;
    const row = after.data() as LedgerRow;
    if (!row?.uid || !row.eventId) return;
    const db = getFirestore();
    const [s, attr] = await Promise.all([loadSettings(), db.collection(ATTRIBUTIONS).doc(row.uid).get()]);
    const link = linkOf(attr.data());
    if (!shouldQueue(row, link, s.pushTest)) return;
    const now = Date.now();
    await enqueue([newEntry(row, link!, now)]);
    // A new row, or a row that just got its amount from the store: try now (the retry job covers the rest).
    await deliver(row.eventId, s, now);
  }
);

/**
 * An account linked to an agent (or moved to another agent or lead): what it already is (activated, live listings) and its payments
 * of this month go to the console.
 */
export const salesLinkBackfill = onDocumentWritten(
  { document: `${ATTRIBUTIONS}/{uid}`, ...runAs("triggers"), retry: true },
  async (event) => {
    if (isTooOldToRetry(event.time, TRIGGER_MAX_AGE_MS)) return;
    const before = linkOf(event.data?.before?.data());
    const after = linkOf(event.data?.after?.data());
    if (!after || (before && before.agentId === after.agentId && before.leadId === after.leadId)) return;
    const uid = event.params.uid;
    const now = Date.now();
    const db = getFirestore();
    const s = await loadSettings();
    const facts = await statusFactsAtLink(uid, now);
    const statusIds = await enqueue(facts.map((f) => newStatusEntry(f, uid, after, now)));
    // Payments follow the agent: a new lead of the same agent already has them.
    let paymentIds: string[] = [], rows = 0;
    if (!before || before.agentId !== after.agentId) {
      const snap = await db.collection(PAYMENTS).where("uid", "==", uid).where("month", "==", beirutMonth(now)).get();
      rows = snap.size;
      paymentIds = await enqueue(snap.docs.map((d) => d.data() as LedgerRow).filter((r) => shouldQueue(r, after, s.pushTest)).map((r) => newEntry(r, after, now)));
    }
    for (const id of [...statusIds, ...paymentIds]) await deliver(id, s, now);
    logger.info("sales_push_backfill", { status: statusIds.length, rows, queued: paymentIds.length });
  }
);

async function alertAdmins(count: number, lastError: string | null, s: PushSettings): Promise<void> {
  const title = "Sales console: events not delivered";
  const body = `${count} payment or status event(s) could not reach the sales console for 3 days${lastError ? ` (last answer: ${lastError})` : ""}. ProHost keeps retrying for 14 days.`;
  await sendPushToAdmins(title, body, { category: "ADMIN_SUBSCRIPTION" });
  await sendEmail({
    to: s.alertTo,
    subject: title,
    html: `<p>${esc(body)}</p><p>Check the console's push URL and that it accepts ProHost's ID token (Maintenance <code>salesadapter</code> shows the queue).</p>`,
  });
}

/** Every 15 minutes: sends what is due, alerts once per event after 3 days of failures. */
export const salesPushRetry = onSchedule(
  { ...runAs("triggers"), ...ONE_INSTANCE, schedule: "every 15 minutes", timeoutSeconds: 300 },
  async () => {
    const db = getFirestore();
    const snap = await db.collection(OUTBOX).where("state", "==", "pending").limit(500).get();
    if (snap.empty) return;
    const s = await loadSettings();
    if (!s.pushUrl) {
      logger.info("sales_push_waiting", { pending: snap.size, reason: "no push URL" });
      return;
    }
    const now = Date.now();
    const counts: Record<string, number> = {};
    for (const d of snap.docs) {
      const e = d.data() as OutboxEntry;
      if (e.nextAt > now) continue;
      const r = await deliver(d.id, s, now);
      counts[r] = (counts[r] ?? 0) + 1;
    }
    const due = snap.docs.filter((d) => needsAlert(d.data() as OutboxEntry, now));
    if (due.length) {
      await alertAdmins(due.length, (due[0].data() as OutboxEntry).lastError, s);
      const batch = db.batch();
      due.forEach((d) => batch.update(d.ref, { alertedAt: now }));
      await batch.commit();
    }
    logger.info("sales_push_retry", { pending: snap.size, ...counts, alerted: due.length });
  }
);

/**
 * Daily: Play refunds and chargebacks of the last 3 days (voidedpurchases.list), in case a voided-purchase notification was missed.
 * The ledger records a refund only when the order itself says it was refunded, once (paymentsLedger.ts).
 */
export const salesVoidedSweep = onSchedule(
  { ...runAs("billing"), ...ONE_INSTANCE, schedule: "every 24 hours", timeoutSeconds: 300 },
  async () => {
    const db = getFirestore();
    const publisher = await getPlayPublisher();
    const startTime = String(Date.now() - VOIDED_WINDOW_MS);
    let token: string | undefined;
    let seen = 0, linked = 0, known = 0;
    for (let page = 0; page < 5; page++) {
      const r = await publisher.purchases.voidedpurchases.list({ packageName: PACKAGE_NAME, startTime, type: 1, maxResults: 1000, token });
      for (const v of r.data.voidedPurchases ?? []) {
        seen++;
        if (!v.purchaseToken || !v.orderId) continue;
        if ((await db.collection(PAYMENTS).doc(`gp:${v.orderId}:refund`).get()).exists) { known++; continue; }
        const uid = await resolvePurchaseUid(null, v.purchaseToken, null);
        if (!uid) continue;
        linked++;
        await ledgerFromPlayVoided({ uid, orderId: v.orderId, eventMillis: Number(v.voidedTimeMillis) || Date.now(), productId: "", basePlanId: null, isTest: false });
      }
      token = r.data.tokenPagination?.nextPageToken ?? undefined;
      if (!token) break;
    }
    const amounts = await completePlayAmounts(Date.now() - VOIDED_WINDOW_MS);
    logger.info("sales_voided_sweep", { seen, known, checked: linked, amountsWaiting: amounts.waiting, amountsCompleted: amounts.completed });
  }
);
