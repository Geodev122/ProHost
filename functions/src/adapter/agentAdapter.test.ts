import { test } from "node:test";
import assert from "node:assert/strict";
import { AdapterDeps, AdapterError, refusal, runOp, settingsFrom } from "./agentAdapter";

const S = settingsFrom({ audience: "https://agentadapter.example.run.app", callers: ["run-agent@social-agent.iam.gserviceaccount.com"] });

test("settings: callers lower-cased, admin inbox by default", () => {
  assert.deepEqual(settingsFrom({ callers: [" A@B.com ", 3, ""], mailTo: [] }), { audience: "", callers: ["a@b.com"], mailTo: ["admin@pro-host.tech"] });
});

test("only a verified allow-listed caller may call, and only once configured", () => {
  const ok = { email: "run-agent@social-agent.iam.gserviceaccount.com", email_verified: true };
  assert.equal(refusal(ok, S), null);
  assert.equal(refusal({ ...ok, email: "RUN-AGENT@social-agent.iam.gserviceaccount.com" }, S), null);
  assert.equal(refusal(undefined, S), "no token");
  assert.equal(refusal({ ...ok, email_verified: false }, S), "token has no verified email");
  assert.equal(refusal({ email: "someone@else.com", email_verified: true }, S), "caller not allowed");
  assert.equal(refusal(ok, settingsFrom({ callers: ok.email ? [ok.email] : [] })), "adapter not configured");
});

const calls: string[] = [];
const deps: AdapterDeps = {
  readOffers: async () => { calls.push("offers"); return { basePlans: [] }; },
  loadListings: async () => { calls.push("listings"); return []; },
  lookupInsight: async (email) => { calls.push(`insight:${email}`); return { found: false }; },
  sendMail: async (m) => { calls.push(`mail:${m.to}`); },
  recordLead: async (doc) => { calls.push(`lead:${doc.email}`); return { alert: "x" }; },
  health: async () => ({ whatsappAlerts: "ON" }),
  knowledge: async () => ({ release: "notes" }),
  setStudioToken: async (t) => { calls.push(`token:${t.igUserId}`); return { stored: true }; },
  suppressedEmails: async (emails) => emails.filter((e) => e.startsWith("gone")),
};

test("operations dispatch to ProHost and validate their input", async () => {
  const now = 1;
  assert.deepEqual(await runOp("version", {}, S, deps, now), { version: 2 });
  await runOp("readOffers", undefined, S, deps, now);
  await runOp("loadListings", {}, S, deps, now);
  await runOp("lookupInsight", { email: " a@b.com " }, S, deps, now);
  assert.deepEqual(await runOp("sendAdminMail", { to: "Admin@pro-host.tech", subject: "s", html: "<p>h</p>" }, S, deps, now), { queued: true });
  await runOp("recordLead", { lead: { kind: "office_owner", email: "a@b.com", whatsapp: "+96170123456", recordedFor: "a@b.com|+96170123456" } }, S, deps, now);
  assert.deepEqual(await runOp("health", {}, S, deps, now), { whatsappAlerts: "ON" });
  assert.deepEqual(await runOp("knowledge", {}, S, deps, now), { release: "notes" });
  assert.deepEqual(calls, ["offers", "listings", "insight:a@b.com", "mail:admin@pro-host.tech", "lead:a@b.com"]);
});

test("refused operations", async () => {
  const status = async (op: string, args: unknown) => runOp(op, args, S, deps, 1).then(() => 200, (e) => (e instanceof AdapterError ? e.status : 500));
  assert.equal(await status("sendAdminMail", { to: "someone@gmail.com", subject: "s", html: "h" }), 403);
  assert.equal(await status("sendAdminMail", { to: "admin@pro-host.tech", subject: "", html: "h" }), 400);
  assert.equal(await status("lookupInsight", {}), 400);
  assert.equal(await status("recordLead", { lead: { kind: "office_owner", email: "not-an-email", whatsapp: "+96170123456" } }), 400);
  assert.equal(await status("dropDatabase", {}), 400);
});

test("the agent hands its renewed Instagram token to ProHost for the content studio; malformed or expired ones are refused", async () => {
  const now = Date.UTC(2026, 11, 10);
  const good = { accessToken: "IGAA" + "x".repeat(40), tokenExpiresAt: now + 59 * 86_400_000, igUserId: "1784" };
  assert.deepEqual(await runOp("studioToken", good, S, deps, now), { stored: true });
  assert.ok(calls.includes("token:1784"));
  for (const bad of [{ ...good, accessToken: "short" }, { ...good, accessToken: "has space " + "x".repeat(30) }, { ...good, igUserId: "" }, { ...good, tokenExpiresAt: now - 1 }]) {
    await assert.rejects(runOp("studioToken", bad, S, deps, now), (e: unknown) => e instanceof AdapterError && e.status === 400);
  }
});

test("suppressed: only which of the given addresses unsubscribed; bounded and validated", async () => {
  assert.deepEqual(await runOp("suppressed", { emails: [" Gone@x.com ", "ok@x.com", "gone@x.com", "not-an-email", 7] }, S, deps, 1), { suppressed: ["gone@x.com"] });
  assert.deepEqual(await runOp("suppressed", { emails: [] }, S, deps, 1), { suppressed: [] });
  const many = Array.from({ length: 201 }, (_v, i) => `p${i}@x.com`);
  await assert.rejects(runOp("suppressed", { emails: many }, S, deps, 1), (e: unknown) => e instanceof AdapterError && e.status === 400);
  await assert.rejects(runOp("suppressed", {}, S, deps, 1), (e: unknown) => e instanceof AdapterError && e.status === 400);
});
