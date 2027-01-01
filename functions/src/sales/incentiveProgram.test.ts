import { test } from "node:test";
import assert from "node:assert/strict";
import { Firestore } from "firebase-admin/firestore";
import { newPass, PASS_TTL, personOf, personOfPass, programOpen, setRequestStatus, statusOf } from "./incentiveProgram";
import { runSalesOp, SalesDeps, SalesError } from "./salesAdapter";

const NOW = Date.UTC(2027, 0, 1, 9, 0, 0);
const profile = (over: Record<string, unknown> = {}) =>
  ({ role: "SPECIALIST", fullName: " Maya  Example ", email: "old@example.com", phone: "+96170000000", displayCode: "U-AB12CD", city: "Sample City", appLanguage: "ar", ...over });
const MAYA = { name: "Maya Example", email: "maya@example.com", email_verified: true, phone: "+96170000000", city: "Sample City", lang: "ar", user_code: "U-AB12CD" };

/** The few Firestore calls this file makes, over a Map. */
function store() {
  const docs = new Map<string, Record<string, unknown>>();
  const ref = (path: string) => ({ id: path.split("/")[1], get: async () => ({ id: path.split("/")[1], ref: ref(path), data: () => docs.get(path) }), set: async (d: Record<string, unknown>) => void docs.set(path, d), create: async (d: Record<string, unknown>) => void docs.set(path, d), delete: async () => void docs.delete(path) });
  const db = { collection: (c: string) => ({
    doc: (id: string) => ref(`${c}/${id}`),
    where: (f: string, _op: string, v: unknown) => { const q = { limit: () => q, get: async () => ({ docs: await Promise.all([...docs.entries()].filter(([k, d]) => k.startsWith(`${c}/`) && d[f] === v).map(([k]) => ref(k).get())) }) }; return q; },
  }) } as unknown as Firestore;
  return { docs, db };
}
const people = { byUid: async () => ({ email: "Maya@Example.com", emailVerified: true }), byEmail: async (e: string) => (e === "maya@example.com" ? { uid: "u1", emailVerified: true } : e === "open@example.com" ? { uid: "u2", emailVerified: false } : null) };

test("professionals and hosts can ask; the form opens with their own profile, and the email that counts is the sign-in's", () => {
  assert.deepEqual(personOf(profile(), { email: "Maya@Example.com", emailVerified: true }), MAYA);
  const host = personOf(profile({ role: "PRO_HOST", phone: undefined, appLanguage: undefined }), {});
  assert.deepEqual([host?.email, host?.email_verified, host?.phone, host?.lang], ["old@example.com", false, "", "en"], "no address on the sign-in: the profile's, which isn't proven");
  assert.equal(personOf(profile(), { email: "maya@example.com", emailVerified: false })?.email_verified, false);
  for (const p of [profile({ role: "ADMIN" }), profile({ fullName: " " }), undefined]) assert.equal(personOf(p, {}), null);
});

test("closed until it is opened", () => {
  assert.deepEqual([undefined, {}, { open: false }, { open: "true" }, { open: 1 }, { open: true }].map(programOpen), [false, false, false, false, false, true]);
});

test("the card's state", () => {
  assert.deepEqual([undefined, { status: "pending" }, { status: "accepted" }, { status: "declined" }, { status: "x" }].map(statusOf), ["none", "pending", "accepted", "declined", "none"]);
});

test("a pass: only its hash is stored, a new one ends the one before, and it is over after an hour", async () => {
  const { docs, db } = store();
  docs.set("user_profiles/u1", profile());
  const first = await newPass("u1", NOW, db), pass = await newPass("u1", NOW, db);
  assert.match(pass, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(!JSON.stringify([...docs]).includes(pass));
  assert.deepEqual(await personOfPass(pass, NOW + PASS_TTL, db, people), MAYA);
  assert.deepEqual([await personOfPass(first, NOW, db, people), await personOfPass(pass, NOW + PASS_TTL + 1, db, people)], [null, null]);
});

test("the answer reaches the account that pressed the button, or the one whose verified sign-in is the email, and nobody else", async () => {
  const { docs, db } = store();
  docs.set("user_profiles/u9", profile({ displayCode: "U-ZZ99ZZ" }));
  const set = (email: string, userCode = "") => setRequestStatus({ email, userCode, status: "pending", number: "PH-1001" }, NOW, db, people);
  assert.deepEqual([await set("maya@example.com"), await set("open@example.com"), await set("nobody@example.com"), await set("another@example.com", "U-ZZ99ZZ")], [true, false, false, true]);
  assert.deepEqual([...docs.keys()].filter((k) => k.startsWith("incentive_requests/")), ["incentive_requests/u1", "incentive_requests/u9"]);
  assert.deepEqual(docs.get("incentive_requests/u1"), { uid: "u1", status: "pending", number: "PH-1001", updatedAtMillis: NOW });
});

test("joinPass and joinStatus: the console's own calls only, and only well-formed ones", async () => {
  const seen: unknown[] = [], P = "A".repeat(43);
  const deps = { joinPass: async (p: string) => (p === P ? MAYA : null), joinStatus: async (r: unknown) => { seen.push(r); return true; } } as unknown as SalesDeps;
  const run = (op: string, a: Record<string, unknown>) => runSalesOp(op, { agent_id: "join", as_admin: true, ...a }, deps, NOW), code = (c: string) => (e: SalesError) => e.code === c;
  assert.deepEqual((await run("joinPass", { pass: P })).result, MAYA);
  await assert.rejects(run("joinPass", { pass: "B".repeat(43) }), code("not_found"));
  await assert.rejects(run("joinPass", { pass: "x" }), code("bad_request"));
  await assert.rejects(run("joinPass", { pass: P, as_admin: false }), code("admin_only"));
  const ok = { email: "Maya@example.com", status: "accepted", number: "PH-1001", user_code: "u-ab12cd" };
  assert.deepEqual((await run("joinStatus", ok)).result, { in_app: true });
  assert.deepEqual(seen, [{ email: "maya@example.com", userCode: "U-AB12CD", status: "accepted", number: "PH-1001" }]);
  for (const b of [{ status: "done" }, { number: "1" }, { email: "x" }, { user_code: "u1" }]) await assert.rejects(run("joinStatus", { ...ok, ...b }), code("bad_request"));
  await assert.rejects(run("joinStatus", { ...ok, as_admin: false }), code("admin_only"));
});
