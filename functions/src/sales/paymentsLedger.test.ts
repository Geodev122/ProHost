import { test } from "node:test";
import assert from "node:assert/strict";
import { appleEvents, beirutMonth, playEvents, playNet, refundEvents } from "./paymentsLedger";
import { moneyMicros, PlayOrder } from "../billing/playOrders";
import type { PlaySubscription } from "../billing/playSubscription";

const SUB: PlaySubscription = {
  productId: "package_single_mrr", basePlanId: "single-yearly", autoRenewing: true, expiryMillis: 0, state: "ACTIVE", isPending: false,
  acknowledged: true, obfuscatedAccountId: null, linkedPurchaseToken: null, orderId: "GPA.1111-2222-3333-44444", priceMicros: 44_990_000, currency: "USD",
};
const T = Date.UTC(2026, 11, 14, 12, 0, 0);
const ORDER: PlayOrder = { orderId: SUB.orderId!, state: "PROCESSED", total: { currencyCode: "USD", units: "44", nanos: 990_000_000 }, createTime: "2026-12-14T11:59:00Z" };

test("money in micros; null without a currency", () => {
  assert.equal(moneyMicros({ currencyCode: "USD", units: "17", nanos: 990_000_000 }), 17_990_000);
  assert.equal(moneyMicros({ currencyCode: "USD", units: "0" }), 0);
  assert.equal(moneyMicros({ units: "3" }), null);
  assert.equal(moneyMicros(null), null);
});

test("Beirut month: UTC 22:30 on 31 Dec is already January in Beirut", () => {
  assert.equal(beirutMonth(Date.UTC(2026, 11, 31, 22, 30)), "2027-01");
  assert.equal(beirutMonth(Date.UTC(2026, 11, 31, 21, 30)), "2026-12");
});

test("Play purchase: amount from the order, keyed by order id", () => {
  const [e] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 4, eventMillis: T, sub: SUB, order: ORDER });
  assert.equal(e.eventId, "gp:GPA.1111-2222-3333-44444");
  assert.equal(e.type, "purchase");
  assert.equal(e.amountMicros, 44_990_000);
  assert.equal(e.currency, "USD");
  assert.equal(e.store, "google_play");
  assert.equal(e.tier, "single");
  assert.equal(e.interval, "yearly");
  assert.equal(e.verifiedBy, "play_orders_api");
  assert.equal(e.at, Date.parse("2026-12-14T11:59:00Z"));
});

test("Play renewal and recovery are renewals; free year is amount 0; same order id → same event id", () => {
  const free = { ...ORDER, total: { currencyCode: "USD", units: "0", nanos: 0 } };
  const [r] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 2, eventMillis: T, sub: SUB, order: free });
  assert.equal(r.type, "renewal");
  assert.equal(r.amountMicros, 0);
  const [again] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 1, eventMillis: T + 5, sub: SUB, order: free });
  assert.equal(again.eventId, r.eventId);
});

test("Play: without a readable order the row waits for its amount; a pending order is no payment", () => {
  const [e] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 4, eventMillis: T, sub: SUB, order: null });
  assert.equal(e.amountMicros, null);
  assert.equal(e.verifiedBy, "play_rtdn");
  assert.deepEqual(playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 4, eventMillis: T, sub: SUB, order: { ...ORDER, state: "PENDING" } }), []);
  assert.deepEqual(playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 4, eventMillis: T, sub: { ...SUB, orderId: null }, order: null }), []);
});

test("Play cancellation: amount 0, keyed by token and time; other notification types record nothing", () => {
  const [c] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 3, eventMillis: T, sub: SUB, order: null });
  assert.equal(c.type, "cancellation");
  assert.equal(c.amountMicros, 0);
  assert.match(c.eventId, /^gp:.+:cancel:\d+$/);
  for (const n of [5, 6, 7, 10, 13, 20]) assert.deepEqual(playEvents({ uid: "u1", purchaseToken: "tok", notificationType: n, eventMillis: T, sub: SUB, order: ORDER }), []);
});

test("Play refund: only when the order says refunded; partial refunds one row each", () => {
  const base = { uid: "u1", store: "google_play" as const, productId: "p", planId: "single-yearly", tier: "single" as const, interval: "yearly" as const, test: false, orderId: "GPA.9", eventMillis: T };
  assert.deepEqual(refundEvents({ ...base, order: { ...ORDER, orderId: "GPA.9", state: "PROCESSED" } }), []);
  const [full] = refundEvents({ ...base, order: { ...ORDER, orderId: "GPA.9", state: "REFUNDED", orderHistory: { refundEvent: { eventTime: "2026-12-15T10:00:00Z", refundDetails: { total: { currencyCode: "USD", units: "44", nanos: 990_000_000 } } } } } });
  assert.equal(full.eventId, "gp:GPA.9:refund");
  assert.equal(full.amountMicros, 44_990_000);
  const parts = refundEvents({ ...base, order: { ...ORDER, orderId: "GPA.9", state: "PARTIALLY_REFUNDED", orderHistory: { partialRefundEvents: [
    { state: "PROCESSED", processTime: "2026-12-15T10:00:00Z", refundDetails: { total: { currencyCode: "USD", units: "10" } } },
    { state: "PENDING", refundDetails: { total: { currencyCode: "USD", units: "5" } } },
  ] } } });
  assert.deepEqual(parts.map((p) => [p.eventId, p.amountMicros]), [["gp:GPA.9:refund:1", 10_000_000]]);
  const [unverified] = refundEvents({ ...base, order: null });
  assert.equal(unverified.amountMicros, null);
});

test("App Store: first transaction is a purchase, later ones renewals; verify call and notification share the id", () => {
  const tx = { transactionId: "2000001", originalTransactionId: "2000001", productId: "prohost.premium.monthly", purchaseDate: T, price: 17990, currency: "USD", environment: "Production" };
  const [viaApp] = appleEvents("u1", tx, "", "", T);
  const [viaNote] = appleEvents("u1", tx, "SUBSCRIBED", "INITIAL_BUY", T + 1000);
  assert.equal(viaApp.eventId, "as:2000001");
  assert.equal(viaNote.eventId, viaApp.eventId);
  assert.equal(viaApp.type, "purchase");
  assert.equal(viaApp.amountMicros, 17_990_000);
  assert.equal(viaApp.tier, "unlimited");
  assert.equal(viaApp.interval, "monthly");
  const [renewal] = appleEvents("u1", { ...tx, transactionId: "2000002" }, "DID_RENEW", "", T);
  assert.equal(renewal.type, "renewal");
});

test("App Store refund, cancellation, sandbox and non-payment notifications", () => {
  const tx = { transactionId: "2000002", originalTransactionId: "2000001", productId: "prohost.single.yearly", purchaseDate: T, price: 44990, currency: "USD", revocationDate: T + 9 };
  const [refund] = appleEvents("u1", tx, "REFUND", "", T + 10);
  assert.equal(refund.eventId, "as:2000002:refund");
  assert.equal(refund.amountMicros, 44_990_000);
  assert.equal(refund.at, T + 9);
  const [cancel] = appleEvents("u1", { ...tx, revocationDate: undefined }, "DID_CHANGE_RENEWAL_STATUS", "AUTO_RENEW_DISABLED", T + 20);
  assert.equal(cancel.eventId, `as:2000001:cancel:${T + 20}`);
  assert.equal(cancel.amountMicros, 0);
  assert.deepEqual(appleEvents("u1", { ...tx, revocationDate: undefined }, "DID_CHANGE_RENEWAL_STATUS", "AUTO_RENEW_ENABLED", T), []);
  assert.deepEqual(appleEvents("u1", { ...tx, revocationDate: undefined }, "EXPIRED", "VOLUNTARY", T), []);
  assert.deepEqual(appleEvents("u1", tx, "DID_RENEW", "", T), [], "a revoked transaction is no payment");
  const [sandbox] = appleEvents("u1", { ...tx, revocationDate: undefined, environment: "Sandbox" }, "", "", T);
  assert.equal(sandbox.test, true);
  const [freeYear] = appleEvents("u1", { ...tx, revocationDate: undefined, price: 0 }, "OFFER_REDEEMED", "", T);
  assert.equal(freeYear.amountMicros, 0);
});

test("net amount: Google Play's own figure, never a guess", () => {
  const usd = (units: string, nanos = 0) => ({ currencyCode: "USD", units, nanos });
  const net = { ...ORDER, developerRevenueInBuyerCurrency: usd("38", 241_500_000) };
  assert.equal(playNet(net), 38_241_500);
  const [e] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 4, eventMillis: T, sub: SUB, order: net });
  assert.equal(e.netMicros, 38_241_500);
  assert.equal(playNet(ORDER), null, "not given yet");
  assert.equal(playNet({ ...net, state: "PARTIALLY_REFUNDED" }), null, "already less a refund that has its own row");
  assert.equal(playNet({ ...net, developerRevenueInBuyerCurrency: { currencyCode: "EUR", units: "30" } }), null);
  assert.equal(playNet({ ...net, developerRevenueInBuyerCurrency: usd("45") }), null, "never more than was paid");
  assert.equal(playNet({ ...ORDER, total: usd("0") }), 0, "a free period");
  const [waiting] = playEvents({ uid: "u1", purchaseToken: "tok", notificationType: 4, eventMillis: T, sub: SUB, order: null });
  assert.equal(waiting.netMicros, null);
  const [a] = appleEvents("u1", { transactionId: "1", originalTransactionId: "1", productId: "prohost.single.yearly", purchaseDate: T, price: 44990, currency: "USD" }, "", "", T);
  assert.equal(a.netMicros, null, "Apple's signed data has the price only");
});
