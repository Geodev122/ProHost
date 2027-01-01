import { test } from "node:test";
import assert from "node:assert/strict";
import { Attribution, LOOKUPS_PER_HOUR, runSalesOp, SalesDeps, SalesError, salesRefusal, salesSettingsFrom, STATUS_MAX, tagDecision, UserRow } from "./salesAdapter";
import { emailHint, phoneHint, userCodeOf, statusView } from "./salesView";
import type { PaymentEvent } from "./paymentsLedger";
import { codeBase, codeLabel, CodeRow } from "./agentCodes";
import type { InviteRow } from "./salesInvites";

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
  const attrs = new Map<string, Attribution>([["uid-a", { agentId: "agent-1", leadId: "lead-1" }], ["uid-c", { agentId: "agent-2", leadId: "lead-9" }]]);
  let slots = 0;
  let inviteSlots = 0;
  const codes = new Map<string, CodeRow>();
  const invites = new Map<string, InviteRow>();
  const joined = new Set<string>(["uid-a", "uid-b", "uid-c"]);
  const mails: string[] = [];
  const drafts: Array<{ uid: string; ownerName: string; title: string; photos: number; agentId: string }> = [];
  const deps: SalesDeps = {
    usersByCode: async (codes) => new Map(codes.filter((c) => users.has(c)).map((c) => [c, users.get(c)!])),
    attributions: async (uids) => new Map(uids.filter((u) => attrs.has(u)).map((u) => [u, attrs.get(u)!])),
    listingCounts: async () => ({ draft: 1, published: 0, paused: 0 }),
    payments: async () => [],
    takeLookupSlot: async () => ++slots <= LOOKUPS_PER_HOUR,
    log: async (e) => { logs.push(e.op); },
    takeInviteSlot: async () => ++inviteSlots <= 30,
    inviteByEmail: async (req, ctx, now) => {
      if (req.email === "guest@example.com") return { status: "already_exists" };
      const uid = `uid-${req.email}`;
      users.set("U-NEW001", { uid, code: "U-NEW001", profile: null, disabled: false, email: req.email, authName: req.name });
      attrs.set(uid, { agentId: ctx.agentId, leadId: ctx.leadId });
      invites.set("inv_aaaaaaaa", { inviteId: "inv_aaaaaaaa", channel: "email", uid, userCode: "U-NEW001", agentId: ctx.agentId, leadId: ctx.leadId, hint: "n***@example.com", createdAt: now, expiresAt: now + 86_400_000, sends: [now] });
      mails.push(req.email);
      return { status: "invited", userCode: "U-NEW001", inviteId: "inv_aaaaaaaa", expiresAt: now + 86_400_000, mailQueued: true };
    },
    invites: async (agentId) => [...invites.values()].filter((r) => !agentId || r.agentId === agentId),
    inviteById: async (id) => invites.get(id) ?? null,
    joinedUids: async (uids) => new Set(uids.filter((u) => joined.has(u))),
    resendEmailInvite: async (row, now) => {
      row.sends.push(now); row.expiresAt = now + 86_400_000; mails.push(row.uid ?? "");
      return { expiresAt: row.expiresAt, mailQueued: true };
    },
    inviteByPhone: async (req, ctx, now) => {
      if (req.phone === "+96170000001") return { status: "already_exists" };
      invites.set("inv_phone001", { inviteId: "inv_phone001", channel: "phone", uid: null, userCode: null, agentId: ctx.agentId, leadId: ctx.leadId, hint: "•••456", createdAt: now, expiresAt: now + 86_400_000, sends: [now] });
      return { status: "invited", inviteId: "inv_phone001", joinUrl: "https://pro-host.tech/join/tok1", expiresAt: now + 86_400_000 };
    },
    resendPhoneInvite: async (row, now) => {
      row.sends.push(now); row.expiresAt = now + 86_400_000;
      return { expiresAt: row.expiresAt, joinUrl: `https://pro-host.tech/join/tok${row.sends.length}` };
    },
    recentDrafts: async (uid, agentId) => drafts.filter((d) => d.uid === uid && d.agentId === agentId).length,
    createDraft: async (uid, ownerName, fields, photos, agent) => {
      drafts.push({ uid, ownerName, title: fields.title, photos: photos.length, agentId: agent.agentId });
      return `L-DRAFT${drafts.length}`;
    },
    takePaperMailSlot: async () => true,
    joinPass: async () => null,
    joinStatus: async () => false,
    mailPaper: async () => true,
    ensureCode: async (agentId, name, now) => {
      const had = codes.get(agentId);
      if (had) return { row: had, created: false };
      const row = { code: `${codeBase(name)}27`, agentId, label: codeLabel(name), active: true, createdAt: now, updatedAt: now };
      codes.set(agentId, row);
      return { row, created: true };
    },
    setCodeActive: async (agentId, active, now) => {
      const row = codes.get(agentId);
      if (!row) return null;
      Object.assign(row, { active, updatedAt: now });
      return row;
    },
    tag: async (req, reassign) => {
      const existing = attrs.get(req.uid) ?? null;
      const decision = tagDecision(existing, req.agentId, reassign);
      if (decision === "create" || decision === "reassign") attrs.set(req.uid, { agentId: req.agentId, leadId: req.leadId });
      return { decision, holder: attrs.get(req.uid)! };
    },
    ...over,
  };
  return { deps, logs, attrs, invites, joined, mails, drafts };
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
  assert.deepEqual(result, { user_id: "U-BBBBBB", exists: true, display_name: null, name_hidden: true, phone_hint: "•••456", email_hint: "g***@example.com", already_tagged: false });
  assert.ok(!JSON.stringify(result).includes("uid-"));
  assert.deepEqual((await runSalesOp("lookupUser", { ...CTX, user_id: "U-ZZZZZZ" }, deps, NOW)).result, { user_id: "U-ZZZZZZ", exists: false });
  assert.equal(((await runSalesOp("lookupUser", { ...CTX, user_id: "U-CCCCCC" }, deps, NOW)).result as { already_tagged: boolean }).already_tagged, true);
  await assert.rejects(runSalesOp("lookupUser", { ...CTX, user_id: "someone@example.com" }, deps, NOW), (e: SalesError) => e.code === "bad_user_id");
});

test("B1 names an account only to the agent whose own code it used, and to an admin", async () => {
  const { deps, attrs } = fakeDeps();
  const look = async (who: object, code = "U-BBBBBB") => (await runSalesOp("lookupUser", { ...who, user_id: code }, deps, NOW)).result as { display_name: string | null; name_hidden: boolean };
  const other = { agent_id: "agent-2", lead_id: "lead-9" };
  assert.deepEqual([(await look(CTX)).display_name, (await look(CTX)).name_hidden], [null, true], "anybody's code");
  attrs.set("uid-b", { agentId: "agent-1", leadId: "", via: "code" });
  assert.deepEqual([(await look(CTX)).display_name, (await look(CTX)).name_hidden, (await look(other)).display_name], ["Rima Haddad", false, null]);
  attrs.set("uid-b", { agentId: "agent-1", leadId: "lead-1", via: "tag" });
  assert.equal((await look(CTX)).display_name, null, "typing a code and linking it isn't their using one");
  assert.equal((await look({ ...CTX, as_admin: true })).display_name, "Rima Haddad");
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

test("B5 tagAgent: admin only; one agent per account; same agent is a no-op; another agent is a conflict that never names them", async () => {
  const { deps, attrs } = fakeDeps();
  await assert.rejects(runSalesOp("tagAgent", { ...CTX, user_id: "U-BBBBBB" }, deps, NOW), (e: SalesError) => e.status === 403 && e.code === "admin_only");
  assert.equal(attrs.has("uid-b"), false, "an agent links nobody by typing their code");
  const first = (await runSalesOp("tagAgent", { ...CTX, as_admin: true, user_id: "U-BBBBBB" }, deps, NOW)).result as Record<string, unknown>;
  assert.deepEqual(first, { user_id: "U-BBBBBB", tagged: true, agent_id: "agent-1", lead_id: "lead-1", already: false, reassigned: false });
  assert.deepEqual(attrs.get("uid-b"), { agentId: "agent-1", leadId: "lead-1" });
  const again = (await runSalesOp("tagAgent", { agent_id: "agent-1", lead_id: "lead-2", as_admin: true, user_id: "U-BBBBBB" }, deps, NOW)).result as Record<string, unknown>;
  assert.equal(again.already, true);
  assert.equal(again.lead_id, "lead-1", "the first lead stays");
  await assert.rejects(runSalesOp("tagAgent", { ...CTX, as_admin: true, user_id: "U-CCCCCC" }, deps, NOW), (e: SalesError) => e.status === 409 && e.code === "conflict" && !e.message.includes("agent-2"));
  await assert.rejects(runSalesOp("tagAgent", { ...CTX, as_admin: true, user_id: "U-ZZZZZZ" }, deps, NOW), (e: SalesError) => e.status === 404);
  // once tagged, getStatus answers for it
  const st = (await runSalesOp("getStatus", { ...CTX, user_ids: ["U-BBBBBB"] }, deps, NOW)).result as { users: Array<{ status: string }> };
  assert.equal(st.users[0].status, "ok");
});

test("B5 retagAgent: admin only, needs a target and a reason", async () => {
  const { deps, attrs } = fakeDeps();
  const args = { ...CTX, user_id: "U-CCCCCC", to_agent_id: "agent-3", to_lead_id: "lead-7", reason: "agent left" };
  await assert.rejects(runSalesOp("retagAgent", args, deps, NOW), (e: SalesError) => e.status === 403);
  await assert.rejects(runSalesOp("retagAgent", { ...args, as_admin: true, reason: "" }, deps, NOW), (e: SalesError) => e.code === "reason_required");
  await assert.rejects(runSalesOp("retagAgent", { ...args, as_admin: true, to_agent_id: "" }, deps, NOW), (e: SalesError) => e.code === "bad_target");
  const r = (await runSalesOp("retagAgent", { ...args, as_admin: true }, deps, NOW)).result as Record<string, unknown>;
  assert.equal(r.reassigned, true);
  assert.deepEqual(attrs.get("uid-c"), { agentId: "agent-3", leadId: "lead-7" });
});

test("tagDecision", () => {
  assert.equal(tagDecision(null, "a", false), "create");
  assert.equal(tagDecision({ agentId: "a", leadId: "l" }, "a", false), "same");
  assert.equal(tagDecision({ agentId: "a", leadId: "l" }, "b", false), "conflict");
  assert.equal(tagDecision({ agentId: "a", leadId: "l" }, "b", true), "reassign");
  assert.equal(tagDecision({ agentId: "a", leadId: "l" }, "a", true), "same");
});

test("B3 inviteAccount by email: validates, answers already_exists, returns the reserved code", async () => {
  const { deps, mails } = fakeDeps();
  await assert.rejects(runSalesOp("inviteAccount", { ...CTX, name: "R", email: "new@example.com" }, deps, NOW), (e: SalesError) => e.code === "bad_request");
  await assert.rejects(runSalesOp("inviteAccount", { ...CTX, name: "Rima", email: "new@example.com", phone: "+96170123456" }, deps, NOW), (e: SalesError) => e.code === "bad_request");
  assert.deepEqual((await runSalesOp("inviteAccount", { ...CTX, name: "Rima", email: "Guest@Example.com" }, deps, NOW)).result, { status: "already_exists" });
  const r = (await runSalesOp("inviteAccount", { ...CTX, name: "Nadia  Khoury", email: "new@example.com" }, deps, NOW)).result as Record<string, unknown>;
  assert.equal(r.status, "invited");
  assert.equal(r.user_id, "U-NEW001");
  assert.deepEqual(mails, ["new@example.com"]);
  // linked at once: getStatus answers for the invited account before it registers
  const st = (await runSalesOp("getStatus", { ...CTX, user_ids: ["U-NEW001"] }, deps, NOW)).result as { users: Array<Record<string, unknown>> };
  assert.equal(st.users[0].status, "ok");
  assert.equal(st.users[0].account_active, false);
  assert.equal(st.users[0].profile_complete, false);
});

test("B3 invites are rate-limited per agent", async () => {
  const { deps } = fakeDeps({ takeInviteSlot: async () => false });
  await assert.rejects(runSalesOp("inviteAccount", { ...CTX, name: "Rima", email: "new@example.com" }, deps, NOW), (e: SalesError) => e.status === 429);
});

test("B3 resendInvite and getInvites: own invites only, 3 mails a day, never after registration", async () => {
  const { deps, joined } = fakeDeps();
  await runSalesOp("inviteAccount", { ...CTX, name: "Nadia", email: "new@example.com" }, deps, NOW);
  await assert.rejects(runSalesOp("resendInvite", { agent_id: "agent-2", lead_id: "l", invite_id: "inv_aaaaaaaa" }, deps, NOW), (e: SalesError) => e.status === 404);
  const again = (await runSalesOp("resendInvite", { ...CTX, invite_id: "inv_aaaaaaaa" }, deps, NOW + 1000)).result as Record<string, unknown>;
  assert.equal(again.user_id, "U-NEW001");
  await runSalesOp("resendInvite", { ...CTX, invite_id: "inv_aaaaaaaa" }, deps, NOW + 2000);
  await assert.rejects(runSalesOp("resendInvite", { ...CTX, invite_id: "inv_aaaaaaaa" }, deps, NOW + 3000), (e: SalesError) => e.status === 429);
  const list = (await runSalesOp("getInvites", CTX, deps, NOW + 4000)).result as { invites: Array<Record<string, unknown>> };
  assert.deepEqual(list.invites.map((i) => [i.invite_id, i.status, i.sends]), [["inv_aaaaaaaa", "sent", 3]]);
  assert.equal(((await runSalesOp("getInvites", { agent_id: "agent-2", lead_id: "l" }, deps, NOW)).result as { invites: unknown[] }).invites.length, 0);
  const later = (await runSalesOp("getInvites", CTX, deps, NOW + 2 * 86_400_000)).result as { invites: Array<Record<string, unknown>> };
  assert.equal(later.invites[0].status, "expired");
  joined.add("uid-new@example.com");
  await assert.rejects(runSalesOp("resendInvite", { ...CTX, invite_id: "inv_aaaaaaaa" }, deps, NOW + 3 * 86_400_000), (e: SalesError) => e.code === "already_joined");
  assert.equal(((await runSalesOp("getInvites", CTX, deps, NOW)).result as { invites: Array<Record<string, unknown>> }).invites[0].status, "joined");
});

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString("base64");

test("B4 createDraftListing: linked accounts only, a new draft with the owner's name, rate-limited", async () => {
  const { deps, drafts } = fakeDeps();
  const fields = { title: "Sunny clinic room", price: { amount: 300, currency: "USD", rented_by: "month" } };
  const r = (await runSalesOp("createDraftListing", { ...CTX, user_id: "U-AAAAAA", fields, photos: [JPEG] }, deps, NOW)).result as Record<string, unknown>;
  assert.deepEqual(r, { user_id: "U-AAAAAA", listing_id: "L-DRAFT1", status: "DRAFT", photos: 1 });
  assert.deepEqual(drafts[0], { uid: "uid-a", ownerName: "Rima Haddad", title: "Sunny clinic room", photos: 1, agentId: "agent-1" });
  await assert.rejects(runSalesOp("createDraftListing", { ...CTX, user_id: "U-BBBBBB", fields }, deps, NOW), (e: SalesError) => e.status === 404 && e.code === "not_linked");
  await assert.rejects(runSalesOp("createDraftListing", { ...CTX, user_id: "U-CCCCCC", fields }, deps, NOW), (e: SalesError) => e.status === 404, "another agent's account");
  await assert.rejects(runSalesOp("createDraftListing", { ...CTX, user_id: "U-AAAAAA", fields: { ...fields, status: "ACTIVE" } }, deps, NOW), (e: SalesError) => e.code === "bad_request" && /unknown field/.test(e.message));
  await assert.rejects(runSalesOp("createDraftListing", { ...CTX, user_id: "U-AAAAAA", fields, photos: ["aGVsbG8="] }, deps, NOW), (e: SalesError) => /JPEG, PNG or WebP/.test(e.message));
  for (let i = 0; i < 4; i++) await runSalesOp("createDraftListing", { ...CTX, user_id: "U-AAAAAA", fields }, deps, NOW);
  await assert.rejects(runSalesOp("createDraftListing", { ...CTX, user_id: "U-AAAAAA", fields }, deps, NOW), (e: SalesError) => e.status === 429);
});

test("B3 inviteAccount by phone: a 24 h WhatsApp join link and no account; resend gives a new link", async () => {
  const { deps, joined, invites } = fakeDeps();
  await assert.rejects(runSalesOp("inviteAccount", { ...CTX, name: "Rima", phone: "70 123" }, deps, NOW), (e: SalesError) => e.code === "bad_request");
  assert.deepEqual((await runSalesOp("inviteAccount", { ...CTX, name: "Rima", phone: "+961 70 000 001" }, deps, NOW)).result, { status: "already_exists" });
  const r = (await runSalesOp("inviteAccount", { ...CTX, name: "Rima", phone: "00961 70 123 456" }, deps, NOW)).result as Record<string, unknown>;
  assert.deepEqual(r, { status: "invited", user_id: null, invite_id: "inv_phone001", join_url: "https://pro-host.tech/join/tok1", expires_at: new Date(NOW + 86_400_000).toISOString() });
  const again = (await runSalesOp("resendInvite", { ...CTX, invite_id: "inv_phone001" }, deps, NOW + 1000)).result as Record<string, unknown>;
  assert.equal(again.join_url, "https://pro-host.tech/join/tok2");
  assert.equal(again.user_id, null);
  // claimed in the app (claimJoinLink): the row gets the account and the code, and getInvites says joined
  Object.assign(invites.get("inv_phone001")!, { uid: "uid-p", userCode: "U-PHONE1" });
  joined.add("uid-p");
  await assert.rejects(runSalesOp("resendInvite", { ...CTX, invite_id: "inv_phone001" }, deps, NOW + 2000), (e: SalesError) => e.code === "already_joined");
  const list = (await runSalesOp("getInvites", CTX, deps, NOW + 3000)).result as { invites: Array<Record<string, unknown>> };
  assert.deepEqual(list.invites.map((i) => [i.channel, i.user_id, i.status]), [["phone", "U-PHONE1", "joined"]]);
});

test("agent codes: the console asks once, the server makes the code; asking again answers the same one", async () => {
  const { deps } = fakeDeps();
  const ADMIN = { agent_id: "agent-1", as_admin: true };
  const first = (await runSalesOp("ensureAgentCode", { ...ADMIN, name: "Maya  Example" }, deps, NOW)).result;
  assert.deepEqual(first, { code: "MAYA27", url: "https://pro-host.tech/c/MAYA27", label: "Maya", active: true, created: true, created_at: new Date(NOW).toISOString() });
  assert.deepEqual((await runSalesOp("ensureAgentCode", { ...ADMIN, name: "Another Name" }, deps, NOW + 5)).result, { ...(first as object), created: false });
  assert.equal(((await runSalesOp("setAgentCode", { ...ADMIN, active: false }, deps, NOW + 9)).result as { active: boolean }).active, false);
  await assert.rejects(runSalesOp("ensureAgentCode", { agent_id: "agent-1", name: "Maya" }, deps, NOW), (e: SalesError) => e.code === "admin_only");
  await assert.rejects(runSalesOp("setAgentCode", { agent_id: "agent-1", active: false }, deps, NOW), (e: SalesError) => e.code === "admin_only");
  await assert.rejects(runSalesOp("setAgentCode", { ...ADMIN, active: "no" }, deps, NOW), (e: SalesError) => e.code === "bad_request");
  await assert.rejects(runSalesOp("setAgentCode", { agent_id: "agent-9", as_admin: true, active: true }, deps, NOW), (e: SalesError) => e.code === "not_found");
  await assert.rejects(runSalesOp("ensureAgentCode", { ...ADMIN, name: " " }, deps, NOW), (e: SalesError) => e.code === "bad_request");
});

test("an account that came with a code moves without a lead", async () => {
  const { deps, attrs } = fakeDeps();
  const r = (await runSalesOp("retagAgent", { agent_id: "agent-1", as_admin: true, user_id: "U-AAAAAA", to_agent_id: "agent-2", reason: "agreed" }, deps, NOW)).result;
  assert.equal((r as { reassigned: boolean }).reassigned, true);
  assert.deepEqual(attrs.get("uid-a"), { agentId: "agent-2", leadId: "" });
  await assert.rejects(runSalesOp("retagAgent", { agent_id: "agent-1", as_admin: true, user_id: "U-AAAAAA", to_agent_id: "agent-2", to_lead_id: "a/b", reason: "x" }, deps, NOW), (e: SalesError) => e.code === "bad_target");
});
