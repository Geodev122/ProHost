import { test } from "node:test";
import assert from "node:assert/strict";
import { LOOKUPS_PER_HOUR, runSalesOp, SalesDeps, SalesError, salesRefusal, salesSettingsFrom, STATUS_MAX, UserRow } from "./salesAdapter";
import { emailHint, phoneHint, userCodeOf, statusView } from "./salesView";
import type { PaymentEvent } from "./paymentsLedger";

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const CONSOLE = "run-console@social-agent-999.iam.gserviceaccount.com";
const S = salesSettingsFrom({ audience: "https://salesadapter.example.run.app", callers: [` ${CONSOLE.toUpperCase()} `] });

const user = (code: string, uid: string, profile: Record<string, unknown> = {}): UserRow => ({
  uid, code, disabled: false, email: "guest@example.com", authName: "Auth Name",
  profile: { fullName: "Rima Haddad", phone: "+961 70 123 456", ...profile },
});

function fakeDeps(over: Partial<SalesDeps> = {}) {
  const logs: string[] = [];
  const users = new Map<string, UserRow>([
    ["U-AAAAAA", user("U-AAAAAA", "uid-a", { entitlementSource: "google_play", billingStatus: "ACTIVE", subscriptionExpiry: NOW + 86_400_000, ownerPackageId: "single-yearly" })],
    ["U-BBBBBB", user("U-BBBBBB", "uid-b")],
    ["U-CCCCCC", user("U-CCCCCC", "uid-c")],
  ]);
  const attrs = new Map([["uid-a", { agentId: "agent-1", leadId: "lead-1" }], ["uid-c", { agentId: "agent-2", leadId: "lead-9" }]]);
  let slots = 0;
  const deps: SalesDeps = {
    usersByCode: async (codes) => new Map(codes.filter((c) => users.has(c)).map((c) => [c, users.get(c)!])),
    attributions: async (uids) => new Map(uids.filter((u) => attrs.has(u)).map((u) => [u, attrs.get(u)!])),
    listingCounts: async () => ({ draft: 1, published: 0, paused: 0 }),
    payments: async () => [],
    takeLookupSlot: async () => ++slots <= LOOKUPS_PER_HOUR,
    log: async (e) => { logs.push(e.op); },
    ...over,
  };
  return { deps, logs };
}
const CTX = { agent_id: "agent-1", lead_id: "lead-1" };

test("only the configured console account may call, and only once configured", () => {
  const ok = { email: CONSOLE, email_verified: true };
  assert.equal(salesRefusal(ok, S), null);
  assert.equal(salesRefusal(undefined, S), "no token");
  assert.equal(salesRefusal({ email: "someone@else.com", email_verified: true }, S), "caller not allowed");
  assert.equal(salesRefusal({ ...ok, email_verified: false }, S), "token has no verified email");
  assert.equal(salesRefusal(ok, salesSettingsFrom({ callers: [CONSOLE] })), "adapter not configured");
});

test("every op but version needs agent_id and lead_id", async () => {
  const { deps } = fakeDeps();
  assert.equal(((await runSalesOp("version", {}, deps, NOW)).result as { version: number }).version, 1);
  await assert.rejects(runSalesOp("lookupUser", { user_id: "U-AAAAAA" }, deps, NOW), (e: SalesError) => e.code === "agent_id_required");
  await assert.rejects(runSalesOp("lookupUser", { user_id: "U-AAAAAA", agent_id: "agent-1" }, deps, NOW), (e: SalesError) => e.code === "lead_id_required");
  await assert.rejects(runSalesOp("lookupUser", { user_id: "U-AAAAAA", agent_id: "a/b", lead_id: "l" }, deps, NOW), (e: SalesError) => e.code === "agent_id_required");
  await assert.rejects(runSalesOp("publishListing", CTX, deps, NOW), (e: SalesError) => e.code === "unknown_op");
});

test("B1 lookupUser: masked view by account code, never a UID", async () => {
  const { deps } = fakeDeps();
  const { result } = await runSalesOp("lookupUser", { ...CTX, user_id: "u-bbbbbb" }, deps, NOW);
  assert.deepEqual(result, { user_id: "U-BBBBBB", exists: true, display_name: "Rima Haddad", phone_hint: "•••456", email_hint: "g***@example.com", already_tagged: false });
  assert.ok(!JSON.stringify(result).includes("uid-"));
  assert.deepEqual((await runSalesOp("lookupUser", { ...CTX, user_id: "U-ZZZZZZ" }, deps, NOW)).result, { user_id: "U-ZZZZZZ", exists: false });
  assert.equal(((await runSalesOp("lookupUser", { ...CTX, user_id: "U-CCCCCC" }, deps, NOW)).result as { already_tagged: boolean }).already_tagged, true);
  await assert.rejects(runSalesOp("lookupUser", { ...CTX, user_id: "someone@example.com" }, deps, NOW), (e: SalesError) => e.code === "bad_user_id");
});

test("B1 is rate-limited per agent", async () => {
  const { deps } = fakeDeps({ takeLookupSlot: async () => false });
  await assert.rejects(runSalesOp("lookupUser", { ...CTX, user_id: "U-AAAAAA" }, deps, NOW), (e: SalesError) => e.status === 429);
});

test("B2 getStatus: only accounts linked to this agent; unknown and unlinked look the same", async () => {
  const { deps } = fakeDeps();
  const { result } = await runSalesOp("getStatus", { ...CTX, user_ids: ["U-AAAAAA", "U-BBBBBB", "U-CCCCCC", "U-ZZZZZZ", "junk"] }, deps, NOW);
  const users = (result as { users: Array<Record<string, unknown>> }).users;
  assert.deepEqual(users.map((u) => [u.user_id, u.status]), [["U-AAAAAA", "ok"], ["U-BBBBBB", "not_linked"], ["U-CCCCCC", "not_linked"], ["U-ZZZZZZ", "not_linked"]]);
  assert.equal(users[0].paying, true);
  assert.equal(users[0].store, "google_play");
  assert.deepEqual(users[0].plan, { tier: "single", interval: "yearly", billing_status: "ACTIVE" });
  assert.equal(users[1].display_name, undefined, "nothing about an unlinked account");
  const admin = (await runSalesOp("getStatus", { ...CTX, as_admin: true, user_ids: ["U-CCCCCC", "U-BBBBBB"] }, deps, NOW)).result as { users: Array<Record<string, unknown>> };
  assert.deepEqual(admin.users.map((u) => u.status), ["ok", "not_linked"], "admin sees any linked account, still never an unlinked one");
  assert.equal(admin.users[0].agent_id, "agent-2");
  await assert.rejects(runSalesOp("getStatus", { ...CTX, user_ids: Array.from({ length: STATUS_MAX + 1 }, (_v, i) => `U-${String(i).padStart(6, "0")}`) }, deps, NOW), (e: SalesError) => e.code === "too_many");
});

test("B2 payments: this Beirut month only, verified rows only, refunds mark the payment", () => {
  const row = (o: Partial<PaymentEvent>): PaymentEvent => ({
    eventId: "gp:GPA.1", uid: "uid-a", store: "google_play", type: "renewal", amountMicros: 17_990_000, currency: "USD", productId: "package_pro_mrr",
    planId: "pro-monthly1", tier: "unlimited", interval: "monthly", at: NOW - 3_600_000, month: "2026-12", ref: "GPA.1", verifiedBy: "play_orders_api", test: false, ...o,
  });
  const v = statusView(user("U-AAAAAA", "uid-a"), { draft: 0, published: 1, paused: 0 }, [
    row({}),
    row({ eventId: "gp:GPA.1:refund", type: "refund", at: NOW - 60_000 }),
    row({ eventId: "gp:GPA.0", ref: "GPA.0", month: "2026-11", at: NOW - 40 * 86_400_000 }),
    row({ eventId: "as:1", store: "app_store", ref: "1", test: true }),
    row({ eventId: "gp:x:cancel:1", type: "cancellation", amountMicros: 0 }),
  ], NOW);
  assert.deepEqual(v.payments_this_month.map((p) => [p.event_id, p.type, p.amount, p.refunded]), [["gp:GPA.1", "renewal", 17.99, true], ["gp:GPA.1:refund", "refund", 17.99, true]]);
  assert.equal(v.paying, false, "no store entitlement on this profile");
  assert.equal(v.account_active, true);
});

test("masking helpers", () => {
  assert.equal(userCodeOf(" u-7k3q9p "), "U-7K3Q9P");
  assert.equal(userCodeOf("U-7K3Q9"), null);
  assert.equal(phoneHint("+96170123456"), "•••456");
  assert.equal(phoneHint("12"), null);
  assert.equal(emailHint("rima@example.com"), "r***@example.com");
  assert.equal(emailHint("no-at"), null);
});
