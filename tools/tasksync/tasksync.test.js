// node --test tools/tasksync/*.test.js  (pure half of TaskSync; the browser half is exercised with a fake mcp + db)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const T = require("./tasksync");

const ROOT = path.join(__dirname, "..", "..");
const P = JSON.parse(fs.readFileSync(path.join(ROOT, "marketing/linkedin/plan.json"), "utf8"));
const IG = JSON.parse(fs.readFileSync(path.join(ROOT, "marketing/kit-december/approval/items.json"), "utf8"));
const today = "2026-12-05";

test("description follows the rollover format and keeps the snooze and sync lines", () => {
  const t = { key: "li-P1", title: "LinkedIn P1", due: "2026-12-07", what: "Post <it>", now: ["Not scheduled yet."], links: [["Page", "https://x.test/a"], ["Bad", "javascript:alert(1)"]] };
  const d = T.describe(t, "abc123", { today, stamp: "5 Dec, 14:00" });
  assert.match(d, /^🔁 ROLLOVER-TASK \| Status: OPEN \| Priority: NORMAL<br>Original due: 2026-12-07<br>Category: PROHOST<br>/);
  assert.match(d, /Post &lt;it&gt;/);
  assert.match(d, /UgKnYzBwpNZyjcXFTDSuCK#t-abc123/);
  assert.match(d, /Sync key: li-P1/);
  assert.doesNotMatch(d, /javascript:/);
  const dd = T.describe({ ...t, done: true }, "abc123", { today });
  assert.match(dd, /Status: DONE \(2026-12-05\)/);
  assert.equal(T.title({ ...t, done: true }), "✅ PROHOST | LinkedIn P1");
});

test("a helper's appended result after the sync key line is kept", () => {
  const d = T.describe({ key: "k", title: "x", what: "y" }, "e1", { today }) + "<br><br>🤖 <b>Claude result (5 Dec)</b><br>done";
  assert.equal(T.tailOf(d), "<br><br>🤖 <b>Claude result (5 Dec)</b><br>done");
  assert.equal(T.tailOf("no key here"), "");
});

test("plan: skip when unchanged, create when new, never into the past", () => {
  const t = { key: "k", title: "x", what: "y", due: "2026-12-01", time: "10:00" };
  const c = T.plan(t, null, null, { today });
  assert.equal(c.action, "create");
  assert.equal(c.startTime, "2026-12-05T10:00:00");
  assert.equal(c.endTime, "2026-12-05T10:30:00");
  assert.equal(T.plan(t, { eventId: "e", sig: T.signature(t) }, null, { today }).action, "skip");
  assert.equal(T.plan(t, { eventId: "e", sig: "old", gone: true }, null, { today }).action, "gone");
  assert.equal(T.plan(t, { eventId: "e", sig: "old" }, { id: "e", status: "cancelled" }, { today }).action, "gone");
});

test("plan: the Calendar date stays unless the page re-planned it", () => {
  const t = { key: "k", title: "x", what: "y", due: "2026-12-09", time: "10:00" };
  const ev = { id: "e", summary: "PROHOST | x", description: "" };
  const same = T.plan({ ...t, what: "changed" }, { eventId: "e", sig: "old", planDue: "2026-12-09" }, ev, { today });
  assert.equal(same.action, "update");
  assert.equal(same.startTime, undefined);
  const moved = T.plan({ ...t, due: "2026-12-12" }, { eventId: "e", sig: "old", planDue: "2026-12-09" }, ev, { today });
  assert.equal(moved.startTime, "2026-12-12T10:00:00");
});

test("plan: a task the owner closed in Calendar stays closed; the page can reopen what it closed", () => {
  const t = { key: "k", title: "x", what: "y", due: "2026-12-09" };
  const closed = { id: "e", summary: "✅ PROHOST | x", description: "" };
  assert.equal(T.plan(t, { eventId: "e", sig: "old", done: false }, closed, { today }).task.done, true);
  const reopened = T.plan(t, { eventId: "e", sig: "old", done: true }, closed, { today });
  assert.equal(reopened.task.done, false);
  assert.equal(reopened.summary, "PROHOST | x");
});

test("LinkedIn tasks: setup counts, founder gate, posts done once scheduled", () => {
  const ticks = { s1: { done: true }, P1: { done: true, at: "2026-12-05T10:00:00Z" } };
  const tasks = T.linkedinTasks(P, ticks, { today });
  assert.equal(tasks.length, 2 + P.posts.length);
  assert.match(tasks[0].title, /1 of 16 done/);
  assert.equal(tasks[0].done, false);
  assert.match(tasks[1].now[0], /^Wait: 15 Page items still open; P1 is not live yet\./);
  const p1 = tasks.find((x) => x.key === "li-P1");
  assert.equal(p1.done, true);
  assert.match(p1.now[0], /^Scheduled in LinkedIn/);
  assert.equal(new Set(tasks.map((x) => x.key)).size, tasks.length);
  for (const x of tasks) assert.ok(x.what && x.title && x.due, x.key);
  assert.equal(T.linkedinReport(P, "P2", ticks), null);
  const r = T.linkedinReport(P, "P1", ticks);
  assert.equal(r.status, "scheduled");
  assert.equal(r.liveFrom, "2026-12-07");
});

test("Instagram tasks follow only the owner's approvals and Posted marks", () => {
  const approvals = { dec_post_v1_en: { status: "approved" }, dec_story_v1_en: { status: "approved" }, dec_reel_v1_ar: { status: "changes", note: "shorter hook" },
    dec_reel_v4_en: { status: "approved" }, dec_story_v4_en: { status: "approved" } };
  const posted = { "2026-12-10": { done: true, at: "2026-12-10T16:00:00Z" } };
  const tasks = T.instagramTasks(IG, approvals, posted, { today });
  assert.equal(tasks[0].key, "ig-review");
  assert.match(tasks[0].title, /\(21 of 26 waiting\)/);
  assert.equal(tasks.length, 1 + IG.schedule.length);
  assert.equal(new Set(tasks.map((x) => x.key)).size, tasks.length);
  const d6 = tasks.find((x) => x.key === "ig-2026-12-06");
  assert.match(d6.title, /changes asked/);
  assert.ok(d6.now.some((l) => /shorter hook/.test(l)));
  assert.equal(tasks.find((x) => x.key === "ig-2026-12-12").priority, "HIGH");
  assert.equal(tasks.find((x) => x.key === "ig-2026-12-10").done, true);
  assert.match(tasks.find((x) => x.key === "ig-2026-12-31").title, /Stories/);
  assert.equal(T.instagramReport(IG, approvals, posted, "2026-12-12"), null);
  const r = T.instagramReport(IG, approvals, posted, "2026-12-10");
  assert.equal(r.liveFrom, "2026-12-10");
  assert.deepEqual(r.items.map((x) => x.id), ["dec_reel_v4_en", "dec_story_v4_en"]);
});

test("Instagram plan with several items on one date: each row keys its own task and Posted mark", () => {
  const P = { reviewLabel: "the Red December ad and grid posts", reviewDue: "2026-12-10",
    feed: [{ id: "rd_ad_en", kind: "ad", kindName: "boost ad", verb: "Boost the ad", conceptName: "Red December", lang: "en" },
      { id: "rd_triptych", kind: "post", kindName: "3 grid posts", verb: "Post the three tiles of", conceptName: "Red December triptych", lang: "en/ar" }],
    stories: [], schedule: [{ date: "2026-12-11", key: "2026-12-11-ad-en", feed: "rd_ad_en" }, { date: "2026-12-11", feed: "rd_triptych" }] };
  const approvals = { rd_ad_en: { status: "approved" }, rd_triptych: { status: "approved" } };
  const posted = { "2026-12-11-ad-en": { done: true, at: "2026-12-11T09:00:00Z" } };
  const tasks = T.instagramTasks(P, approvals, posted, { today });
  assert.deepEqual(tasks.map((x) => x.key), ["ig-review", "ig-2026-12-11-ad-en", "ig-2026-12-11"]);
  assert.equal(tasks[0].due, "2026-12-10");
  assert.match(tasks[0].title, /Red December ad and grid posts reviewed/);
  assert.equal(tasks[1].due, "2026-12-11");
  assert.equal(tasks[1].done, true);
  assert.equal(tasks[2].done, false);
  assert.match(tasks[1].what, /^Boost the ad rd_ad_en/);
  assert.match(tasks[2].title, /3 grid posts "Red December triptych" \(EN\/AR\)/);
  const r = T.instagramReport(P, approvals, posted, "2026-12-11-ad-en");
  assert.equal(r.id, "ig-2026-12-11-ad-en");
  assert.equal(r.liveFrom, "2026-12-11");
  assert.equal(T.instagramReport(P, approvals, posted, "2026-12-11"), null);
});

test("Instagram ad row: its own link label, and no 'publish' offer when only the owner can do it", () => {
  const P = { feed: [{ id: "rd_ad_ar", kind: "ad", kindName: "boost ad", verb: "Boost the ad", conceptName: "Red December", lang: "ar",
      selfOnly: "boost it yourself in Ads Manager (paid)" }],
    stories: [], schedule: [{ date: "2026-12-11", key: "2026-12-11-ad-ar", feed: "rd_ad_ar", linkLabel: "Ad link", bio: "pro-host.tech/reddecember" }] };
  const [, ad] = T.instagramTasks(P, { rd_ad_ar: { status: "approved" } }, {}, { today });
  assert.match(ad.what, /Ad link: pro-host\.tech\/reddecember\./);
  assert.doesNotMatch(ad.what, /Bio link/);
  assert.match(ad.now[0], /^Approved by you: boost it yourself in Ads Manager \(paid\), then press Posted/);
  assert.doesNotMatch(ad.now[0], /publish/);
  const [, plain] = T.instagramTasks({ feed: [{ id: "x", kind: "post", conceptName: "c", lang: "en" }], stories: [],
    schedule: [{ date: "2026-12-12", feed: "x" }] }, { x: { status: "approved" } }, {}, { today });
  assert.match(plain.what, /Bio link that day: unchanged\./);
  assert.match(plain.now[0], /tell Claude "publish x"/);
});

test("sync: creates, then updates with the snooze link, then skips; respects a deleted event", async () => {
  const docs = {};
  const db = { doc: (p) => ({ get: async () => ({ exists: p in docs, data: () => docs[p] }), set: async (v) => { docs[p] = v; } }) };
  const calls = [];
  let event = null;
  const mcp = { callTool: async (server, tool, input) => {
    calls.push(tool);
    if (tool === "create_event") { event = { id: "ev1", summary: input.summary, description: input.description }; return { payload: event }; }
    if (tool === "update_event") { Object.assign(event, input); return { payload: event }; }
    if (tool === "get_event") return { payload: event };
    throw new Error(tool);
  } };
  const t = { key: "li-P1", title: "x", what: "y", due: "2026-12-07", time: "10:00" };
  assert.equal((await T.sync(mcp, db, t, { today })).action, "create");
  assert.deepEqual(calls, ["create_event", "update_event"]);
  assert.match(event.description, /#t-ev1/);
  assert.equal(docs["cal/li-P1"].eventId, "ev1");
  assert.equal((await T.sync(mcp, db, t, { today })).action, "skip");
  event.description += "<br><br>🤖 <b>Claude result</b>";
  assert.equal((await T.sync(mcp, db, { ...t, done: true }, { today })).action, "update");
  assert.match(event.summary, /^✅ /);
  assert.match(event.description, /Claude result/);
  event.status = "cancelled";
  assert.equal((await T.sync(mcp, db, { ...t, what: "z" }, { today })).action, "gone");
  assert.equal(docs["cal/li-P1"].gone, true);
});
