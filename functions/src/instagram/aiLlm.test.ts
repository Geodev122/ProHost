import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBody, complete, costUsd, takesEffort, takesMidSystem } from "./aiLlm";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const okReply = (text = "hello", usage: Record<string, number> = { input_tokens: 10, output_tokens: 2, cache_read_input_tokens: 8, cache_creation_input_tokens: 3 }) =>
  json(200, { id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content: [{ type: "text", text: ` ${text} ` }], stop_reason: "end_turn", usage });

test("body: knowledge and live block cacheable, last user message is a cache point, context after the history", () => {
  const v = buildBody({ provider: "anthropic", model: "claude-haiku-5-5", effort: "low" }, "sys", "KB",
    [{ role: "user", content: "hi" }, { role: "assistant", content: "hey" }, { role: "user", content: "price?" }], 100, "CTX", { live: "OFFERS", schema: { type: "object" } });
  const sys = v.system as Array<Record<string, unknown>>;
  assert.deepEqual(sys.map((b) => b.text), ["sys", "KB", "OFFERS"]);
  assert.deepEqual(sys[1].cache_control, { type: "ephemeral" });
  assert.deepEqual(sys[2].cache_control, { type: "ephemeral" });
  const msgs = v.messages as Array<Record<string, unknown>>;
  assert.equal(msgs.length, 4);
  assert.deepEqual(msgs[2].content, [{ type: "text", text: "price?", cache_control: { type: "ephemeral" } }]);
  assert.deepEqual(msgs[3], { role: "system", content: "CTX" });
  assert.deepEqual(v.output_config, { effort: "low", format: { type: "json_schema", schema: { type: "object" } } });
  // current models reject sampling parameters: none is ever sent
  assert.equal(v.temperature, undefined);
});

test("body: models without mid-conversation system messages get the context as the last system block", () => {
  const v = buildBody({ provider: "anthropic", model: "claude-sonnet-5", effort: "low" }, "sys", "KB", [{ role: "user", content: "hi" }], 100, "CTX");
  assert.deepEqual((v.system as Array<Record<string, unknown>>).map((b) => b.text), ["sys", "KB", "CTX"]);
  assert.equal((v.messages as unknown[]).length, 1);
  const old = buildBody({ provider: "anthropic", model: "claude-haiku-4-5", effort: "low" }, "sys", "", [{ role: "user", content: "hi" }], 100);
  assert.equal(old.output_config, undefined, "Haiku 4.5 takes no effort");
  assert.ok(takesEffort("claude-haiku-5-5") && takesMidSystem("claude-haiku-5-5") && !takesMidSystem("claude-sonnet-5"));
});

test("body: a 1h cache only on the knowledge block (longer TTLs must come first)", () => {
  const v = buildBody({ provider: "anthropic", model: "claude-haiku-5-5", cacheTtl: "1h" }, "sys", "KB", [{ role: "user", content: "hi" }], 100, "", { live: "L" });
  const sys = v.system as Array<Record<string, unknown>>;
  assert.deepEqual(sys[1].cache_control, { type: "ephemeral", ttl: "1h" });
  assert.deepEqual(sys[2].cache_control, { type: "ephemeral" });
});

test("call sends the key and workspace id, parses text, usage incl. cache writes and stop reason", async () => {
  const seen: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
  const f = (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) });
    return okReply();
  }) as unknown as typeof fetch;
  const r = await complete({ provider: "anthropic", model: "claude-haiku-5-5", apiKey: "K" }, "s", "", [{ role: "user", content: "x" }], 50, f);
  assert.deepEqual([r.text, r.inputTokens, r.outputTokens, r.cacheReadTokens, r.cacheWriteTokens, r.stopReason], ["hello", 10, 2, 8, 3, "end_turn"]);
  assert.match(seen[0].url, /\/v1\/messages$/);
  assert.equal(seen[0].url, "https://api.anthropic.com/v1/messages");
  // SDK 1.x sends the API key as a bearer token
  assert.equal(seen[0].headers.get("authorization"), "Bearer K");
  assert.equal(seen[0].headers.get("anthropic-workspace-id"), null);
  assert.equal(seen[0].body.temperature, undefined);
  await complete({ provider: "anthropic", model: "claude-haiku-5-5", apiKey: "K", workspaceId: "wrkspc_01ABCDEFGHIJKL" }, "s", "", [{ role: "user", content: "x" }], 50, f);
  assert.equal(seen[1].headers.get("anthropic-workspace-id"), "wrkspc_01ABCDEFGHIJKL");
});

test("API errors carry their status (no retry on 4xx)", async () => {
  let calls = 0;
  const bad = (async () => { calls++; return json(403, { type: "error", error: { type: "permission_error", message: "denied" } }); }) as unknown as typeof fetch;
  await assert.rejects(() => complete({ provider: "anthropic", model: "m", apiKey: "K" }, "s", "", [{ role: "user", content: "x" }], 50, bad), (e: { status: number }) => e.status === 403);
  assert.equal(calls, 1);
});

test("an overloaded API is retried once by the SDK", async () => {
  let calls = 0;
  const f = (async () => (++calls === 1 ? json(529, { type: "error", error: { type: "overloaded_error", message: "busy" } }) : okReply("ok"))) as unknown as typeof fetch;
  const r = await complete({ provider: "anthropic", model: "claude-haiku-5-5", apiKey: "K" }, "s", "", [{ role: "user", content: "x" }], 50, f);
  assert.equal(r.text, "ok"); assert.equal(calls, 2);
});

test("cost estimate: Haiku 5.5 prices, cache reads cheap, unknown models never free", () => {
  const u = { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
  assert.equal(costUsd("claude-haiku-5-5", u), 0.10);
  assert.equal(costUsd("claude-haiku-5-5", { ...u, inputTokens: 0, cacheReadTokens: 1_000_000 }), 0.01);
  assert.equal(costUsd("claude-sonnet-5-5", { ...u, inputTokens: 0, outputTokens: 1_000_000 }), 10);
  assert.ok(costUsd("some-new-model", u) > 0);
});
