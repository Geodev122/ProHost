/**
 * Verified payments ledger for the sales console (sales agent platform, Part B: B2 reads it, B6 pushes it).
 *
 * Every row comes from a store's own verified data, never from what an app reports:
 *  - Google Play: a Real-time Developer Notification, re-read with subscriptionsv2, the amount from the Orders API (`orders.get`),
 *    refunds from REVOKED and voided-purchase notifications checked against the order's state;
 *  - App Store: Apple-signed JWS (notification or the app's verify call), checked with Apple's root certificates; the amount is
 *    the signed transaction's `price` and `currency`.
 * One row per payment, refund or cancellation in server-only `sales_payments/{eventId}` (firestore.rules denies clients). The event
 * id is stable across retries and across the two ways an App Store payment can arrive, so a repeat never counts twice.
 */
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import "../lib/admin";
import { planInterval, tierOf } from "../billing/playCatalog";
import type { PlaySubscription } from "../billing/playSubscription";
import { getPlayOrder, moneyMicros, PlayOrder } from "../billing/playOrders";
import { linkKey } from "../billing/purchaseLinks";

export const PAYMENTS = "sales_payments";

export type PaymentStore = "google_play" | "app_store";
export type PaymentType = "purchase" | "renewal" | "cancellation" | "refund";

export interface PaymentEvent {
  eventId: string;
  uid: string;
  store: PaymentStore;
  type: PaymentType;
  /** Amount in micros of [currency] (1 USD = 1,000,000); 0 for a free period or a cancellation; null while unknown. */
  amountMicros: number | null;
  currency: string | null;
  /**
   * What the store pays us for this payment (after its fee and taxes), in micros of [currency]: Google Play's own figure. Null while
   * unknown and always null for the App Store, whose signed data has the price only. Absent on refunds, cancellations and old rows.
   */
  netMicros?: number | null;
  productId: string;
  /** Play base plan, or the App Store product id. */
  planId: string | null;
  tier: "single" | "unlimited";
  interval: "monthly" | "yearly" | null;
  /** When it happened (UTC millis). */
  at: number;
  /** Calendar month of [at] in Asia/Beirut, "YYYY-MM" (B2's "payments this month"). */
  month: string;
  /** The store's order id or transaction id (not personal data). */
  ref: string;
  /** How it was verified. */
  verifiedBy: "play_orders_api" | "play_rtdn" | "apple_jws";
  /** Store test purchase (Play license tester, App Store sandbox): kept, never counted. */
  test: boolean;
}

/** "YYYY-MM" of [ms] in Asia/Beirut. */
export function beirutMonth(ms: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut", year: "numeric", month: "2-digit" }).formatToParts(new Date(ms));
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  return `${y}-${m}`;
}

const tierName = (id: string | null | undefined): "single" | "unlimited" => (tierOf(id) === "SINGLE" ? "single" : "unlimited");
const parseTime = (s: string | null | undefined): number | null => {
  const t = Date.parse(s ?? "");
  return Number.isFinite(t) && t > 0 ? t : null;
};

// Google Play subscription notification types (DeveloperNotification).
const PLAY_RECOVERED = 1;
const PLAY_RENEWED = 2;
const PLAY_CANCELED = 3;
const PLAY_PURCHASED = 4;
const PLAY_REVOKED = 12;

export interface PlayInput {
  uid: string;
  purchaseToken: string;
  notificationType: number;
  /** The notification's eventTimeMillis. */
  eventMillis: number;
  sub: PlaySubscription;
  /** orders.get of sub.orderId, or null when it could not be read. */
  order: PlayOrder | null;
}

/** Order states in which the order was paid (a refund in progress was still paid first). */
const PAID_STATES = new Set(["PROCESSED", "PENDING_REFUND", "PARTIALLY_REFUNDED", "REFUNDED"]);
const REFUNDED_STATES = new Set(["REFUNDED", "PARTIALLY_REFUNDED"]);

/** Our share of an order as Google Play states it; null once a refund touched it (the refund has its own row), or when not given. */
export function playNet(order: PlayOrder): number | null {
  if (order.state && order.state !== "PROCESSED") return null;
  const total = moneyMicros(order.total);
  if (total === 0) return 0;
  const net = moneyMicros(order.developerRevenueInBuyerCurrency);
  const sameCurrency = order.developerRevenueInBuyerCurrency?.currencyCode === order.total?.currencyCode;
  return net !== null && total !== null && sameCurrency && net > 0 && net <= total ? net : null;
}

/** The ledger rows one verified Play subscription notification makes (pure; unit-tested). */
export function playEvents(p: PlayInput): PaymentEvent[] {
  const { sub, order } = p;
  const orderId = sub.orderId ?? "";
  const planId = sub.basePlanId ?? order?.lineItems?.[0]?.subscriptionDetails?.basePlanId ?? null;
  const base = {
    uid: p.uid, store: "google_play" as const, productId: sub.productId, planId,
    tier: tierName(planId ?? sub.productId), interval: planInterval(planId), test: sub.isTest === true,
  };
  const orderMatches = !!order && !!orderId && order.orderId === orderId;
  switch (p.notificationType) {
    case PLAY_PURCHASED:
    case PLAY_RENEWED:
    case PLAY_RECOVERED: {
      if (!orderId) return [];
      // An order Play has not settled (PENDING) or cancelled is not a payment.
      if (orderMatches && order!.state && !PAID_STATES.has(order!.state)) return [];
      const at = (orderMatches ? parseTime(order!.createTime) : null) ?? p.eventMillis;
      return [{
        ...base, eventId: `gp:${orderId}`, type: p.notificationType === PLAY_PURCHASED ? "purchase" : "renewal",
        amountMicros: orderMatches ? moneyMicros(order!.total) : null,
        currency: orderMatches ? order!.total?.currencyCode ?? null : null,
        netMicros: orderMatches ? playNet(order!) : null,
        at, month: beirutMonth(at), ref: orderId, verifiedBy: orderMatches ? "play_orders_api" : "play_rtdn",
      }];
    }
    case PLAY_CANCELED:
      return [{
        ...base, eventId: `gp:${linkKey(p.purchaseToken)}:cancel:${p.eventMillis}`, type: "cancellation",
        amountMicros: 0, currency: sub.currency, at: p.eventMillis, month: beirutMonth(p.eventMillis), ref: orderId, verifiedBy: "play_rtdn",
      }];
    case PLAY_REVOKED:
      return orderId ? refundEvents({ ...base, orderId, order: orderMatches ? order : null, eventMillis: p.eventMillis }) : [];
    default:
      return [];
  }
}

/** Refund rows for one order: one full refund, or one row per partial refund (pure). */
export function refundEvents(r: {
  uid: string; store: "google_play"; productId: string; planId: string | null; tier: "single" | "unlimited";
  interval: "monthly" | "yearly" | null; test: boolean; orderId: string; order: PlayOrder | null; eventMillis: number;
}): PaymentEvent[] {
  const { order, orderId, eventMillis, ...base } = r;
  const row = (eventId: string, micros: number | null, currency: string | null, at: number, verified: boolean): PaymentEvent => ({
    ...base, eventId, type: "refund", amountMicros: micros, currency, at, month: beirutMonth(at), ref: orderId,
    verifiedBy: verified ? "play_orders_api" : "play_rtdn",
  });
  if (!order) return [row(`gp:${orderId}:refund`, null, null, eventMillis, false)];
  if (!order.state || !REFUNDED_STATES.has(order.state)) return [];
  const partials = order.orderHistory?.partialRefundEvents ?? [];
  if (order.state === "PARTIALLY_REFUNDED" && partials.length) {
    return partials
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => !e.state || e.state === "PROCESSED")
      .map(({ e, i }) => {
        const at = parseTime(e.processTime) ?? parseTime(e.createTime) ?? eventMillis;
        return row(`gp:${orderId}:refund:${i + 1}`, moneyMicros(e.refundDetails?.total), e.refundDetails?.total?.currencyCode ?? null, at, true);
      });
  }
  const refund = order.orderHistory?.refundEvent;
  const total = refund?.refundDetails?.total ?? order.total;
  const at = parseTime(refund?.eventTime) ?? parseTime(order.lastEventTime) ?? eventMillis;
  return [row(`gp:${orderId}:refund`, moneyMicros(total), total?.currencyCode ?? null, at, true)];
}

/** A signed App Store transaction, as Apple's library decodes it (the fields used here). */
export interface AppleTx {
  transactionId?: string;
  originalTransactionId?: string;
  productId?: string;
  purchaseDate?: number;
  revocationDate?: number;
  /** Price × 1000, in [currency]. */
  price?: number;
  currency?: string;
  environment?: string;
}

/**
 * The ledger rows one verified App Store transaction makes (pure). [type] is the notification type ("" for the app's verify
 * call), [subtype] its subtype, [signedMillis] the notification's signedDate.
 */
export function appleEvents(uid: string, tx: AppleTx, type: string, subtype: string, signedMillis: number): PaymentEvent[] {
  const transactionId = tx.transactionId ?? "";
  const productId = tx.productId ?? "";
  if (!transactionId || !productId) return [];
  const base = {
    uid, store: "app_store" as const, productId, planId: productId, tier: tierName(productId), interval: planInterval(productId),
    test: (tx.environment ?? "Production") !== "Production",
  };
  const micros = typeof tx.price === "number" && Number.isFinite(tx.price) ? Math.round(tx.price * 1000) : null;
  const currency = tx.currency ?? null;
  if (type === "REFUND") {
    const at = tx.revocationDate ?? signedMillis;
    return [{ ...base, eventId: `as:${transactionId}:refund`, type: "refund", amountMicros: micros, currency, at, month: beirutMonth(at), ref: transactionId, verifiedBy: "apple_jws" }];
  }
  if (type === "DID_CHANGE_RENEWAL_STATUS" && subtype === "AUTO_RENEW_DISABLED") {
    const ref = tx.originalTransactionId ?? transactionId;
    return [{ ...base, eventId: `as:${ref}:cancel:${signedMillis}`, type: "cancellation", amountMicros: 0, currency, at: signedMillis, month: beirutMonth(signedMillis), ref, verifiedBy: "apple_jws" }];
  }
  // A payment: the verify call (type "") or a notification that carries a new paid period. Keyed by the transaction alone, so
  // the app's verify call and Apple's notification for the same payment are one row.
  const paymentTypes = new Set(["", "SUBSCRIBED", "DID_RENEW", "OFFER_REDEEMED"]);
  if (!paymentTypes.has(type) || tx.revocationDate) return [];
  const at = tx.purchaseDate ?? signedMillis;
  const isFirst = !tx.originalTransactionId || tx.originalTransactionId === transactionId;
  return [{ ...base, eventId: `as:${transactionId}`, type: isFirst ? "purchase" : "renewal", amountMicros: micros, currency, netMicros: micros === 0 ? 0 : null, at, month: beirutMonth(at), ref: transactionId, verifiedBy: "apple_jws" }];
}

/**
 * Stores [e] once. A repeat changes nothing, except that a row stored without its amount (Orders API unreachable) takes the
 * amount when a later, verified copy has it. Returns true when the row was created or completed.
 */
export async function recordPayment(e: PaymentEvent, now = Date.now()): Promise<boolean> {
  const db = getFirestore();
  const ref = db.collection(PAYMENTS).doc(e.eventId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      const code = (await tx.get(db.collection("user_profiles").doc(e.uid))).get("displayCode");
      tx.create(ref, { ...e, userCode: typeof code === "string" ? code : null, recordedAt: now });
      return true;
    }
    const net = typeof e.netMicros === "number" && typeof snap.get("netMicros") !== "number" ? { netMicros: e.netMicros } : {};
    if (snap.get("amountMicros") === null && e.amountMicros !== null) {
      tx.update(ref, { amountMicros: e.amountMicros, currency: e.currency, verifiedBy: e.verifiedBy, ...net, completedAt: now });
      return true;
    }
    if ("netMicros" in net && snap.get("currency") === e.currency) {
      tx.update(ref, { ...net, completedAt: now });
      return true;
    }
    return false;
  });
}

async function recordAll(events: PaymentEvent[], where: string): Promise<void> {
  for (const e of events) {
    try {
      await recordPayment(e);
    } catch (err) {
      // The ledger never blocks billing: log and carry on (the next notification or sweep completes it).
      logger.warn(`sales ledger (${where}): ${e.eventId.split(":")[0]} ${e.type} not recorded: ${(err as Error).message.slice(0, 160)}`);
    }
  }
}

async function readOrder(orderId: string | null): Promise<PlayOrder | null> {
  if (!orderId) return null;
  try {
    return await getPlayOrder(orderId);
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    logger.warn(`sales ledger: Play order not readable (${status ?? (err as Error).message.slice(0, 80)})`);
    return null;
  }
}

/** Called by playBillingRtdn after it verified the subscription and found its account. Never throws. */
export async function ledgerFromPlayNotification(p: Omit<PlayInput, "order">): Promise<void> {
  try {
    const needsOrder = [PLAY_PURCHASED, PLAY_RENEWED, PLAY_RECOVERED, PLAY_REVOKED].includes(p.notificationType);
    const order = needsOrder ? await readOrder(p.sub.orderId) : null;
    await recordAll(playEvents({ ...p, order }), "play");
  } catch (err) {
    logger.warn(`sales ledger (play): ${(err as Error).message.slice(0, 160)}`);
  }
}

/**
 * Reads again the Play orders of the last days whose amount or net amount the store had not given yet, and completes their rows.
 * Run by the daily sweep (salesPush.ts). Returns how many rows were completed.
 */
export async function completePlayAmounts(since: number, now = Date.now()): Promise<{ waiting: number; completed: number }> {
  const db = getFirestore();
  const snap = await db.collection(PAYMENTS).where("at", ">=", since).limit(500).get();
  let waiting = 0, completed = 0;
  for (const d of snap.docs) {
    const row = d.data() as PaymentEvent;
    if (row.store !== "google_play" || (row.type !== "purchase" && row.type !== "renewal")) continue;
    if (row.amountMicros !== null && row.netMicros !== null) continue;
    waiting++;
    const order = await readOrder(row.ref);
    if (!order || order.orderId !== row.ref || (order.state && !PAID_STATES.has(order.state))) continue;
    const amountMicros = moneyMicros(order.total);
    if (amountMicros === null) continue;
    const next: PaymentEvent = { ...row, amountMicros, currency: order.total?.currencyCode ?? null, netMicros: playNet(order), verifiedBy: "play_orders_api" };
    if (await recordPayment(next, now)) completed++;
  }
  return { waiting, completed };
}

/** A Play voided-purchase notification: the refund is recorded only if the order itself says it was refunded. Never throws. */
export async function ledgerFromPlayVoided(p: { uid: string; orderId: string; eventMillis: number; productId: string; basePlanId: string | null; isTest: boolean }): Promise<void> {
  try {
    const order = await readOrder(p.orderId);
    if (!order) return; // unverifiable: the daily voided-purchases sweep (step 3) catches it
    const planId = p.basePlanId ?? order.lineItems?.[0]?.subscriptionDetails?.basePlanId ?? null;
    await recordAll(refundEvents({
      uid: p.uid, store: "google_play", productId: p.productId || order.lineItems?.[0]?.productId || "", planId,
      tier: tierName(planId ?? p.productId), interval: planInterval(planId), test: p.isTest, orderId: p.orderId, order, eventMillis: p.eventMillis,
    }), "play voided");
  } catch (err) {
    logger.warn(`sales ledger (play voided): ${(err as Error).message.slice(0, 160)}`);
  }
}

/** Called after an Apple-signed transaction was verified and its account found. Never throws. */
export async function ledgerFromApple(uid: string, tx: AppleTx, type: string, subtype: string, signedMillis: number): Promise<void> {
  await recordAll(appleEvents(uid, tx, type, subtype, signedMillis), "apple");
}
