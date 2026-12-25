import { test } from "node:test";
import assert from "node:assert/strict";
import {
  afterAttempt, ALERT_AFTER_MS, AMOUNT_WAIT_MS, beforeSend, beforeSendStatus, GIVE_UP_AFTER_MS, LedgerRow, linkOf, needsAlert, NET_WAIT_MS,
  needsUserCode, newEntry, newStatusEntry, OutboxEntry, pushBody, pushSettingsFrom, RETRY_MS, shouldQueue, statusPushBody,
} from "./salesPush";
import { LISTING_SETTLE_MS } from "./salesStatusEvents";

const T = Date.UTC(2026, 11, 14, 19, 0, 0);
const row = (over: Partial<LedgerRow> = {}): LedgerRow => ({
  eventId: "gp:GPA.3301-2233-4455-66778", uid: "uid-1", store: "google_play", type: "purchase", amountMicros: 4_490_000, currency: "USD",
  productId: "package_single_mrr", planId: "single-monthly", tier: "single", interval: "monthly", at: T, month: "2026-12",
  ref: "GPA.3301-2233-4455-66778", verifiedBy: "play_orders_api", test: false, userCode: "U-AB12CD", recordedAt: T, ...over,
});
const link = { agentId: "agent-7", leadId: "lead-42", userCode: "U-AB12CD" };
const entry = (over: Partial<OutboxEntry> = {}): OutboxEntry => ({ ...newEntry(row(), link, T), ...over });

test("settings: an https push URL, its audience by default, test pushes off, admin alerts to the admin inbox", () => {
  assert.deepEqual(pushSettingsFrom(undefined), { pushUrl: "", pushAudience: "", pushTest: false, alertTo: "admin@pro-host.tech" });
  assert.deepEqual(pushSettingsFrom({ pushUrl: " https://console.example.run.app/b6 " }), {
    pushUrl: "https://console.example.run.app/b6", pushAudience: "https://console.example.run.app/b6", pushTest: false, alertTo: "admin@pro-host.tech",
  });
  assert.equal(pushSettingsFrom({ pushUrl: "http://console.example/b6" }).pushUrl, "", "never plain http");
  assert.equal(pushSettingsFrom({ pushUrl: "https://x.example/b6", pushAudience: "https://x.example" }).pushAudience, "https://x.example");
  assert.equal(pushSettingsFrom({ pushTest: "yes" }).pushTest, false, "only a real true turns test pushes on");
});

test("only linked accounts' events are queued, store test purchases only while pushTest is on", () => {
  assert.deepEqual(linkOf({ agentId: "agent-7", leadId: "lead-42", userCode: "U-AB12CD", via: "tag" }), link);
  assert.equal(linkOf({ leadId: "lead-42" }), null);
  assert.equal(linkOf(undefined), null);
  assert.equal(shouldQueue(row(), link, false), true);
  assert.equal(shouldQueue(row(), null, true), false);
  assert.equal(shouldQueue(row({ test: true }), link, false), false);
  assert.equal(shouldQueue(row({ test: true }), link, true), true);
});

test("the console's event: the store's own amount and currency, the account code, never a ProHost id", () => {
  const body = pushBody(row(), entry(), "U-AB12CD");
  assert.deepEqual(body, {
    version: 1, kind: "payment", event_id: "gp:GPA.3301-2233-4455-66778", user_id: "U-AB12CD", agent_id: "agent-7", lead_id: "lead-42",
    store: "google_play", type: "purchase", amount: 4.49, amount_micros: 4_490_000, currency: "USD", plan: "single", interval: "monthly",
    product_id: "package_single_mrr", plan_id: "single-monthly", date: "2026-12-14T19:00:00.000Z", month: "2026-12", test: false,
  });
  assert.ok(!JSON.stringify(body).includes("uid-1"), "the UID never leaves ProHost");
  const apple = pushBody(row({ eventId: "as:2000000123:refund", store: "app_store", type: "refund", amountMicros: 44_990_000, interval: "yearly",
    productId: "prohost.single.yearly", planId: "prohost.single.yearly", verifiedBy: "apple_jws" }), entry(), "U-AB12CD");
  assert.equal(apple.amount, 44.99, "a refund is a positive amount; its type says it is a refund");
  assert.equal(apple.type, "refund");
  assert.equal(pushBody(row({ amountMicros: null }), entry(), "U-AB12CD").amount, null);
  assert.equal(pushBody(row({ amountMicros: 0, type: "cancellation" }), entry(), "U-AB12CD").amount, 0);
});

test("before sending: wait for the store's amount up to a day, for a push URL, never twice at once", () => {
  assert.equal(beforeSend(entry(), row(), "https://c.example/b6", T), "send");
  assert.equal(beforeSend(entry(), row(), "", T), "hold", "no push URL yet");
  assert.equal(beforeSend(entry({ state: "sent" }), row(), "https://c.example/b6", T), "skip");
  assert.equal(beforeSend(entry({ leaseUntil: T + 1 }), row(), "https://c.example/b6", T), "skip", "another run is sending it");
  assert.equal(beforeSend(entry(), null, "https://c.example/b6", T), "drop");
  assert.equal(beforeSend(entry(), row({ amountMicros: null }), "https://c.example/b6", T + 1000), "hold");
  assert.equal(beforeSend(entry(), row({ amountMicros: null }), "https://c.example/b6", T + AMOUNT_WAIT_MS), "send", "then it goes with amount null");
  assert.equal(beforeSend(entry(), row({ amountMicros: null, type: "cancellation" }), "https://c.example/b6", T), "send");
});

test("after an attempt: a 2xx is done; anything else retries every 15 minutes, alerts after 3 days, gives up after 14", () => {
  assert.deepEqual(afterAttempt(entry(), { status: 202 }, T), { state: "sent", sentAt: T, attempts: 1, lastStatus: 202, lastError: null, leaseUntil: 0 });
  const failed = afterAttempt(entry(), { status: 401 }, T);
  assert.deepEqual(failed, { attempts: 1, firstFailAt: T, leaseUntil: 0, nextAt: T + RETRY_MS, lastStatus: 401, lastError: "http_401", state: "pending" });
  const again = afterAttempt(entry({ ...failed }), { error: "TypeError: fetch failed\n  at x" }, T + RETRY_MS);
  assert.equal(again.firstFailAt, T, "the first failure time is kept");
  assert.equal(again.lastError, "TypeError: fetch failed at x");
  assert.equal(again.lastStatus, null);
  assert.equal(afterAttempt(entry({ firstFailAt: T }), { status: 500 }, T + GIVE_UP_AFTER_MS).state, "expired");
  assert.equal(afterAttempt(entry({ firstFailAt: T }), { status: 200 }, T + GIVE_UP_AFTER_MS).state, "sent", "a late success still counts");

  assert.equal(needsAlert(entry({ firstFailAt: T }), T + ALERT_AFTER_MS - 1), false);
  assert.equal(needsAlert(entry({ firstFailAt: T }), T + ALERT_AFTER_MS), true);
  assert.equal(needsAlert(entry({ firstFailAt: T, alertedAt: T + ALERT_AFTER_MS }), T + ALERT_AFTER_MS + 1), false, "once");
  assert.equal(needsAlert(entry({ firstFailAt: null }), T + ALERT_AFTER_MS), false, "never failed: only waiting for a push URL");
});

test("a new queue entry carries the agent and the account code, and is due at once", () => {
  const e = newEntry(row({ userCode: null }), { agentId: "a", leadId: "l", userCode: null }, T);
  assert.deepEqual(e, {
    eventId: "gp:GPA.3301-2233-4455-66778", uid: "uid-1", agentId: "a", leadId: "l", userCode: null, state: "pending", attempts: 0,
    createdAt: T, nextAt: T, firstFailAt: null, lastStatus: null, lastError: null, sentAt: null, alertedAt: null, leaseUntil: 0,
  });
  assert.equal(newEntry(row(), { agentId: "a", leadId: "l", userCode: null }, T).userCode, "U-AB12CD", "the ledger's code when the link has none");
});

test("status events: one entry holds the event, a listing waits before its first try", () => {
  const e = newStatusEntry({ status: "activated", key: "uid-1", at: T }, "uid-1", link, T);
  assert.equal(e.kind, "status");
  assert.equal(e.status, "activated");
  assert.equal(e.nextAt, T, "due at once");
  assert.match(e.eventId, /^st:activated:[0-9a-f]{20}$/);
  assert.ok(!e.eventId.includes("uid-1"), "the UID is hashed");
  const l = newStatusEntry({ status: "listing_published", key: "space-9", at: T, listingId: "space-9", listingCode: "L-QW12ER" }, "uid-1", link, T, LISTING_SETTLE_MS);
  assert.equal(l.nextAt, T + LISTING_SETTLE_MS);
  assert.equal(l.listingId, "space-9");
});

test("the console's status event: the account code, the agent and lead, never a ProHost id", () => {
  const act = newStatusEntry({ status: "activated", key: "uid-1", at: T }, "uid-1", link, T);
  assert.deepEqual(statusPushBody(act, "U-AB12CD"), {
    version: 1, kind: "status", event_id: act.eventId, status: "activated", user_id: "U-AB12CD", agent_id: "agent-7", lead_id: "lead-42",
    invite_id: null, channel: null, listing_id: null, date: "2026-12-14T19:00:00.000Z",
  });
  const lst = newStatusEntry({ status: "listing_published", key: "space-9", at: T, listingId: "space-9", listingCode: "L-QW12ER" }, "uid-1", link, T);
  const body = statusPushBody(lst, "U-AB12CD");
  assert.equal(body.listing_id, "L-QW12ER");
  assert.ok(!JSON.stringify(body).includes("space-9") && !JSON.stringify(body).includes("uid-1"), "no listing id or UID leaves ProHost");
  const inv = newStatusEntry({ status: "invited", key: "inv_abc123XYZ", at: T, inviteId: "inv_abc123XYZ", channel: "phone" }, "", { ...link, userCode: null }, T);
  assert.equal(inv.eventId, "st:invited:inv_abc123XYZ");
  const ib = statusPushBody(inv, null);
  assert.equal(ib.user_id, null, "a phone invite has no account yet");
  assert.equal(ib.invite_id, "inv_abc123XYZ");
  assert.equal(ib.channel, "phone");
  assert.equal(needsUserCode(inv), false);
  assert.equal(needsUserCode(act), true);
  assert.equal(needsUserCode(entry()), true, "payments always need the code");
});

test("before sending a status event: a listing only while it is still live, never twice at once", () => {
  const act = newStatusEntry({ status: "activated", key: "uid-1", at: T }, "uid-1", link, T);
  const lst = newStatusEntry({ status: "listing_published", key: "space-9", at: T, listingId: "space-9", listingCode: "L-QW12ER" }, "uid-1", link, T);
  assert.equal(beforeSendStatus(act, null, "https://c.example/b6", T), "send");
  assert.equal(beforeSendStatus(act, null, "", T), "hold", "no push URL yet");
  assert.equal(beforeSendStatus({ ...act, state: "sent" }, null, "https://c.example/b6", T), "skip");
  assert.equal(beforeSendStatus({ ...act, leaseUntil: T + 1 }, null, "https://c.example/b6", T), "skip");
  assert.equal(beforeSendStatus(lst, true, "https://c.example/b6", T), "send");
  assert.equal(beforeSendStatus(lst, false, "https://c.example/b6", T), "drop", "demoted or paused: not sent");
  assert.equal(beforeSendStatus(lst, false, "", T), "drop");
});

test("a Play payment waits for the store's net amount, then goes without it; the App Store never waits", () => {
  const url = "https://c.example/b6";
  assert.equal(beforeSend(entry(), row({ netMicros: null }), url, T + 1000), "hold");
  assert.equal(beforeSend(entry(), row({ netMicros: null }), url, T + NET_WAIT_MS), "send");
  assert.equal(beforeSend(entry(), row({ netMicros: 3_820_000 }), url, T), "send");
  assert.equal(beforeSend(entry(), row({ netMicros: null, store: "app_store" }), url, T), "send");
  assert.equal(beforeSend(entry(), row({ netMicros: null, type: "refund" }), url, T), "send");
  assert.equal(beforeSend(entry(), row({ netMicros: null, test: true }), url, T), "send");
  assert.equal(pushBody(row({ netMicros: 3_820_000 }), entry(), "U-AB12CD").net_micros, 3_820_000);
  assert.equal(pushBody(row({ netMicros: null }), entry(), "U-AB12CD").net_micros, null);
});

test("an account linked with a code tells the console the code and the agent it had before", () => {
  const l = linkOf({ agentId: "agent-7", leadId: "", userCode: "U-AB12CD", via: "code", code: "MAYA27", movedFrom: "agent-3" })!;
  assert.deepEqual(l, { agentId: "agent-7", leadId: "", userCode: "U-AB12CD", code: "MAYA27", movedFrom: "agent-3" });
  const body = statusPushBody(newStatusEntry({ status: "activated", key: "uid-1", at: T }, "uid-1", l, T), "U-AB12CD");
  assert.equal(body.code, "MAYA27");
  assert.equal(body.previous_agent_id, "agent-3");
  assert.equal(body.lead_id, "");
  assert.equal("code" in linkOf({ agentId: "a", leadId: "l", via: "admin_reassign", code: "MAYA27" })!, false, "moved by an admin: no longer the code's");
});
