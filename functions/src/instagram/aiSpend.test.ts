import { test } from "node:test";
import assert from "node:assert/strict";
import { cacheHitRate, spendRefusal, usageIncrements } from "./aiSpend";
import { buildMessages, MAX_OPTIONAL_PARAMS, parseAgentJson, replySchema } from "./aiAgent";
import { appendTurns, Turn } from "./aiMemory";
import { rankOwnerAnswers, relevantOwnerAnswers, ownerAnswersFitInline, buildKnowledge } from "./aiKnowledge";

test("the day's budget refuses on calls or on estimated dollars", () => {
  const limits = { dailyCap: 300, dailyUsdCap: 2 };
  assert.equal(spendRefusal(undefined, limits), null);
  assert.equal(spendRefusal({ calls: 10, usd: 0.5 }, limits), null);
  assert.match(spendRefusal({ calls: 300, usd: 0 }, limits) ?? "", /daily cap of 300/);
  assert.match(spendRefusal({ calls: 1, usd: 2.01 }, limits) ?? "", /spend cap of \$2\.00/);
});

test("usage increments: totals, per route, per model, extra calls beyond the reserved one, odd stop reasons", () => {
  const inc = usageIncrements("search", { inputTokens: 100, outputTokens: 50, cacheReadTokens: 4000, cacheWriteTokens: 0, model: "claude-haiku-5-5", calls: 2, stopReason: "max_tokens" });
  assert.ok("calls" in inc, "the second call of a search turn is added");
  assert.ok("usd" in inc && "routes" in inc && "models" in inc && "stops" in inc);
  assert.deepEqual(Object.keys(inc.routes as object), ["search"]);
  assert.deepEqual(Object.keys(inc.models as object), ["claude-haiku-5-5"]);
  const one = usageIncrements("dm", { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, model: "m", calls: 1, stopReason: "end_turn" });
  assert.ok(!("calls" in one) && !("stops" in one));
});

test("cache hit rate = cached input / all input", () => {
  assert.equal(cacheHitRate(undefined), 0);
  assert.equal(cacheHitRate({ inputTokens: 100, cacheReadTokens: 300, cacheWriteTokens: 0 }), 0.75);
});

test("history re-sent byte for byte on the next turn (so the cached prefix is read, not re-billed)", () => {
  const long = "x".repeat(1200);
  let turns: Turn[] = [{ r: "u", t: "hi", at: 1 }, { r: "a", t: long, at: 2 }];
  const first = buildMessages(turns, "and the price?", 3);
  turns = appendTurns(turns, [{ r: "u", t: "and the price?", at: 3 }, { r: "a", t: "It depends on the room.", at: 3 }]);
  const second = buildMessages(turns, "ok thanks", 4);
  assert.deepEqual(second.slice(0, first.length), first, "the earlier messages are identical");
  assert.equal(first[1].content.length, 1200, "the agent's long answer is not cut");
});

test("reply schema: every object closed, buttons limited to the brand's ids", () => {
  const s = replySchema(["download", "whatsapp"]);
  const walk = (n: unknown): void => {
    if (!n || typeof n !== "object") return;
    const o = n as Record<string, unknown>;
    if (o.type === "object") assert.equal(o.additionalProperties, false);
    Object.values(o).forEach((v) => (Array.isArray(v) ? v.forEach(walk) : walk(v)));
  };
  walk(s);
  const props = (s as { properties: Record<string, { items?: { enum?: string[] } }> }).properties;
  assert.deepEqual(props.buttons.items?.enum, ["download", "whatsapp"]);
  // Only the fields every turn needs are required; the rest may be left out (fewer output tokens).
  const required = (s as { required: string[] }).required;
  assert.deepEqual(required.slice(0, 6), ["messages", "lang", "stage", "awaitReply", "buttons", "confidence"]);
  for (const k of ["consentGiven", "lead", "memory", "search", "listings"]) assert.ok(k in props && !required.includes(k), `${k} optional`);
  // The API refuses schemas with too many optional parameters (25 was refused on 29 Nov 2026).
  let optional = 0;
  const count = (n: unknown): void => {
    if (!n || typeof n !== "object") return;
    const o = n as { properties?: Record<string, unknown>; required?: string[] };
    if (o.properties) optional += Object.keys(o.properties).filter((k) => !(o.required ?? []).includes(k)).length;
    Object.values(o).forEach((v) => (Array.isArray(v) ? v.forEach(count) : count(v)));
  };
  count(s);
  assert.ok(optional <= MAX_OPTIONAL_PARAMS, `optional parameters ${optional} > ${MAX_OPTIONAL_PARAMS}`);
});

test("a minimal reply (required fields only) parses to the same defaults as a full one with empty values", () => {
  const minimal = parseAgentJson('{"messages":["Hi there"],"lang":"en","stage":"answer","awaitReply":true,"buttons":[],"confidence":0.8}')!;
  const full = parseAgentJson('{"messages":["Hi there"],"lang":"en","stage":"answer","awaitReply":true,"buttons":[],"confidence":0.8,"askEmail":false,"handoff":false,"learn":false,"askConsent":false,"consentGiven":null,"lead":{},"memory":"","search":null,"searchReady":false,"listings":[]}')!;
  assert.deepEqual(minimal, full);
});

test("owner answers: small sets inline, large sets ranked by relevance per message", () => {
  const items = [
    { q: "Do you have parking?", a: "Some listings mention parking in their facilities." },
    { q: "Can I rent per shift?", a: "Yes, hosts can price morning, afternoon and evening shifts." },
    { q: "Is there a podcast studio?", a: "Search for studio in Explore." },
  ];
  assert.ok(ownerAnswersFitInline(items));
  assert.ok(buildKnowledge(items).includes("Do you have parking?"));
  assert.deepEqual(rankOwnerAnswers(items, "how much is a shift rental?").map((i) => i.q), ["Can I rent per shift?"]);
  assert.equal(relevantOwnerAnswers(items, "hello"), "");
  const big = Array.from({ length: 80 }, (_, i) => ({ q: `Question ${i} about topic${i}`, a: "y".repeat(400) }));
  assert.ok(!ownerAnswersFitInline(big));
  assert.ok(relevantOwnerAnswers(big, "tell me about topic7").includes("Question 7 about topic7"));
});
