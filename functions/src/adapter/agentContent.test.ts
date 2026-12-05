import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_ITEMS, contentKnowledge, mergeItems, normalizeItem, ContentItem } from "./agentContent";

const base = { id: "li-P1", platform: "linkedin", kind: "document", title: "What ProHost does", language: "en", audience: "Everyone",
  liveFrom: "2026-12-07", explain: "A 7-slide intro: owners list rooms, professionals book by the hour, shift, day or month.", link: "https://pro-host.tech/get" };

test("items are cleaned and refused when incomplete", () => {
  const ok = normalizeItem({ ...base, title: "<b>What</b>  ProHost\ndoes", link: "javascript:alert(1)" }, 5) as ContentItem;
  assert.equal(ok.title, "What ProHost does");
  assert.equal(ok.link, "");
  assert.equal(ok.updatedAt, 5);
  assert.match(normalizeItem({ ...base, platform: "myspace" }, 1) as string, /platform/);
  assert.match(normalizeItem({ ...base, liveFrom: "7 Dec" }, 1) as string, /liveFrom/);
  assert.match(normalizeItem({ ...base, explain: "short" }, 1) as string, /explain/);
  assert.match(normalizeItem({ ...base, id: "a b" }, 1) as string, /id/);
  assert.match(normalizeItem(null, 1) as string, /id/);
});

test("merge upserts by id, newest first, capped", () => {
  const a = normalizeItem(base, 1) as ContentItem;
  const b = normalizeItem({ ...base, id: "ig-2026-12-10", platform: "instagram", liveFrom: "2026-12-10" }, 2) as ContentItem;
  const a2 = normalizeItem({ ...base, explain: "Updated explanation of the first LinkedIn post." }, 3) as ContentItem;
  const list = mergeItems(mergeItems(mergeItems([], a), b), a2);
  assert.deepEqual(list.map((x) => x.id), ["ig-2026-12-10", "li-P1"]);
  assert.match(list[1].explain, /Updated/);
  let many: ContentItem[] = [];
  for (let i = 0; i < MAX_ITEMS + 5; i++) many = mergeItems(many, { ...a, id: `x${i}` });
  assert.equal(many.length, MAX_ITEMS);
  assert.deepEqual(mergeItems("junk", a).map((x) => x.id), ["li-P1"]);
});

test("knowledge lists only what is live today and keeps the offer rule", () => {
  const items = [normalizeItem({ ...base, liveFrom: "2026-12-12", id: "later" }, 1), normalizeItem(base, 1)];
  assert.equal(contentKnowledge(items, "2026-12-06"), "");
  const k = contentKnowledge(items, "2026-12-08");
  assert.match(k, /^CONTENT PROHOST HAS PUBLISHED/);
  assert.match(k, /never from this list/);
  assert.match(k, /- 2026-12-07 · LinkedIn document \(EN\) "What ProHost does" for Everyone: A 7-slide intro/);
  assert.doesNotMatch(k, /later/);
  assert.ok(contentKnowledge(Array.from({ length: 40 }, (_, i) => ({ ...base, id: `i${i}` })), "2026-12-08", 800).length <= 800);
});
