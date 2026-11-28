import { test } from "node:test";
import assert from "node:assert/strict";
import { NOT_IN_KNOWLEDGE, openQuestions, parseSuggestions, suggestPrompt } from "./learnSuggest";

const rows = [
  ["time", "lang", "question", "times", "status", "id", "suggested answer"],
  ["2026-11-28", "en", "Do you have parking?", "2", "open", "a1", ""],
  ["2026-11-28", "ar", "كم سعر الغرفة؟", "1", "answered", "a2", ""],
  ["2026-11-28", "en", "Is there an iPhone app?", "1", "open", "a3", "Soon."],
  ["2026-11-28", "fr", "Puis-je louer à la demi-journée ?", "1", "", "a4"],
];

test("only open questions without a suggestion, with their sheet rows", () => {
  assert.deepEqual(openQuestions(rows).map((q) => [q.row, q.lang]), [[2, "en"], [5, "fr"]]);
  assert.equal(openQuestions(rows, 1).length, 1);
});

test("prompt grounds answers in the knowledge and names the not-in-knowledge marker", () => {
  const p = suggestPrompt("ProHost", openQuestions(rows));
  assert.ok(p.system.includes("ONLY the KNOWLEDGE") && p.system.includes(NOT_IN_KNOWLEDGE));
  assert.match(p.user, /^1\. \[en\] Do you have parking\?\n2\. \[fr\]/);
});

test("model answers map back to rows; bad numbers and foreign links are dropped", () => {
  const qs = openQuestions(rows);
  const out = parseSuggestions('{"answers":[{"n":1,"answer":"Some listings mention parking. See https://evil.example/x"},{"n":9,"answer":"x"},{"n":2,"answer":"Oui, par shift."}]}', qs);
  assert.deepEqual(out.map((o) => o.row), [2, 5]);
  assert.ok(!out[0].text.includes("evil.example"));
  assert.deepEqual(parseSuggestions("not json", qs), []);
});
