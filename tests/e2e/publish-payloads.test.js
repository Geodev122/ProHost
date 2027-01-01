// What the wizard's Publish really sends, for each way to rent, in both languages (app/src/test/.../PublishFlowTest writes the files
// to app/build/publish-payloads), replayed as the phone does it: a host's own sign-in, through the rules, then the server's checks.
//   PUBLISH_PAYLOADS=<folder>   where the files are; without them there is nothing to replay and the tests are skipped
//   PUBLISH_EXPLORE=missing     the server of before January 2027, which left new places out of Explore
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const require = createRequire(new URL("../../functions/package.json", import.meta.url));
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const PROJECT = "demo-prohost";
if (!getApps().length) initializeApp({ projectId: PROJECT });
const db = getFirestore();
const DOCS = () => `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

const folder = process.env.PUBLISH_PAYLOADS || new URL("../../app/build/publish-payloads", import.meta.url).pathname;
const files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith(".json")).sort() : [];
const visible = process.env.PUBLISH_EXPLORE !== "missing";

async function token(uid, role) {
  const email = `${uid}@e2e.test`;
  await getAuth().createUser({ uid, email, password: "e2e-password-1" }).catch(() => undefined);
  await getAuth().setCustomUserClaims(uid, { role });
  const res = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=e2e`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "e2e-password-1", returnSecureToken: true }),
  });
  return (await res.json()).idToken;
}
const value = (v) => v === null ? { nullValue: null }
  : typeof v === "boolean" ? { booleanValue: v }
  : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === "string" ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(value) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, value(x)])) } };

async function save(bearer, id, fields) {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const res = await fetch(`${DOCS()}/workspace_listings/${id}?${mask}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, x]) => [k, value(x)])) }),
  });
  return res.status;
}
async function explore(bearer) {
  const eq = (field, v) => ({ fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: value(v) } });
  const res = await fetch(`${DOCS()}:runQuery`, {
    method: "POST", headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "workspace_listings" }], limit: 500,
      where: { compositeFilter: { op: "AND", filters: [eq("status", "ACTIVE"), eq("isOwnerSuspended", false), eq("isOwnerPackageLapsed", false)] } } } }),
  });
  return (await res.json()).filter((r) => r.document).map((r) => r.document.name.split("/").pop());
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const stored = async (id) => (await db.collection("workspace_listings").doc(id).get()).data();

for (const file of files) {
  const name = file.replace(".json", "");
  test(`publish as the phone does: ${name}`, async () => {
    const payload = JSON.parse(readFileSync(`${folder}/${file}`, "utf8"));
    const host = `payload-${name.toLowerCase().replace(/_/g, "-")}`;
    const id = `PAYLOAD-${name}`;
    // Premium given by an admin: no store purchase behind it.
    await db.collection("user_profiles").doc(host).set({ role: "PRO_HOST", fullName: "Publish Host", email: `${host}@e2e.test`, phone: "", ownerPackageId: "admin_forced" });
    const bearer = await token(host, "PRO_HOST");
    const seeker = await token("payload-seeker", "SPECIALIST");
    const fields = { ...payload, id, ownerId: host, updatedAt: Date.now() };
    assert.equal(await save(bearer, id, { ...fields, status: "DRAFT" }), 200, "the draft kept while typing");
    await pause(500);
    assert.ok(!(await explore(seeker)).includes(id), "a draft is seen by nobody else");
    if (fields.status !== "ACTIVE") return; // the half-filled place: only its draft is ever saved
    assert.equal(await save(bearer, id, fields), 200, "Publish");
    for (let i = 0; i < 40 && !/^L-/.test((await stored(id)).displayCode ?? ""); i++) await pause(500);
    await pause(2500); // the publish check runs on the same write
    const live = await stored(id);
    assert.match(live.displayCode ?? "", /^L-/, "its public code");
    assert.equal(live.status, "ACTIVE", `still live; reasons: ${JSON.stringify(live.publishBlockedReasons)}`);
    // The flags come from a function on the same write: give the first call of a cold emulator its time.
    for (let i = 0; visible && i < 40 && !(await explore(seeker)).includes(id); i++) await pause(500);
    assert.equal((await explore(seeker)).includes(id), visible, "found by others in Explore");
    assert.equal(await save(bearer, id, { ...fields, title: "Edited", updatedAt: Date.now() }), 200, "an edit of the live place");
    // Published in one go, with no draft before it (the phone was offline until then).
    const direct = `${id}-DIRECT`;
    assert.equal(await save(bearer, direct, { ...fields, id: direct, updatedAt: Date.now() }), 200, "Publish without a draft first");
  });
}
test("the publish payloads are here", { skip: files.length ? false : "run PublishFlowTest first" }, () => assert.ok(files.length >= 11, files.join()));
