import { test } from "node:test";
import assert from "node:assert/strict";
import { candidateCode, codeBase, codeDecision, codeLabel, CodeLink, CodeRow, codeState, linkedAttribution, NO_CODE, normalizeCode } from "./agentCodes";

const NOW = Date.UTC(2026, 11, 25, 12, 0, 0);
const row = (over: Partial<CodeRow> = {}): CodeRow => ({ code: "MAYA27", agentId: "agent-1", label: "Maya", active: true, createdAt: NOW, updatedAt: NOW, ...over });
const link = (over: Partial<CodeLink> = {}): CodeLink => ({ agentId: "agent-2", leadId: "lead-9", via: "tag", code: null, ...over });

test("a code is made from the first name, in Latin letters, whatever language the name is in", () => {
  assert.equal(codeBase("Maya Example"), "MAYA");
  assert.equal(codeBase("José Álvarez"), "JOSE");
  assert.equal(codeBase("مايا مثال"), "MAYA");
  assert.equal(codeBase("A. Example"), "EXAMPLE", "a single letter is skipped");
  assert.equal(codeBase("Maximiliana Example"), "MAXIMILI");
  assert.equal(codeBase("王"), "PRO");
  assert.equal(codeLabel(" مايا مثال"), "مايا");
});

test("two digits first, more once those are taken; every candidate is a valid code", () => {
  assert.equal(candidateCode("MAYA", 0, () => 0), "MAYA10");
  assert.equal(candidateCode("MAYA", 0, (m) => m - 1), "MAYA99");
  assert.equal(candidateCode("MAYA", 6, () => 0), "MAYA100");
  assert.equal(candidateCode("MAYA", 17, (m) => m - 1), "MAYA9999");
  for (let i = 0; i < 18; i++) { const c = candidateCode("MAXIMILI", i); assert.equal(normalizeCode(c), c); }
});

test("typed, pasted or from the link: one form", () => {
  for (const v of ["MAYA27", " maya 27 ", "Maya-27", "https://pro-host.tech/c/MAYA27", "pro-host.tech/c/maya27?x=1", "join me: https://pro-host.tech/c/MAYA27 now"]) {
    assert.equal(normalizeCode(v), "MAYA27", v);
  }
  for (const v of ["", "MAYA", "27", "MAYA2", "REDDECEMBER", "a/b", "MAYA27<script>", 27, null]) assert.equal(normalizeCode(v), null, String(v));
});

test("the code's owner gets the account, also from another agent; one code per account; only before the first subscription", () => {
  assert.equal(codeDecision(row(), null, false), "linked");
  assert.equal(codeDecision(row(), link(), false), "linked", "another agent had it: the code's owner gets it");
  assert.equal(codeDecision(row(), link({ code: "OTHER11", via: "code" }), false), "locked");
  assert.equal(codeDecision(row(), link({ agentId: "agent-1", code: "MAYA27", via: "code" }), false), "already_linked");
  assert.equal(codeDecision(row(), null, true), "not_new");
  assert.equal(codeDecision(row({ active: false }), null, false), "invalid");
  assert.equal(codeDecision(null, null, false), "invalid");
});

test("the attribution: another agent's lead is not carried over, and the earlier link is kept", () => {
  assert.deepEqual(linkedAttribution(row(), link(), "U-AB12CD", "link", NOW), {
    next: { agentId: "agent-1", leadId: "", userCode: "U-AB12CD", via: "code", code: "MAYA27", source: "link", at: NOW },
    previous: { agentId: "agent-2", leadId: "lead-9", until: NOW },
  });
  const same = linkedAttribution(row(), link({ agentId: "agent-1", leadId: "lead-1" }), "U-AB12CD", "typed", NOW);
  assert.equal(same.next.leadId, "lead-1", "the same agent keeps the lead");
  assert.equal(same.previous, null);
});

test("what the Premium page shows", () => {
  assert.deepEqual(codeState(null, null, null, false), NO_CODE);
  assert.deepEqual(codeState(link({ agentId: "agent-1", code: "MAYA27", via: "code" }), row(), null, false), { code: "MAYA27", label: "Maya", eligible: true, locked: true });
  assert.deepEqual(codeState(link({ agentId: "agent-1" }), null, row(), false), { code: "MAYA27", label: "Maya", eligible: true, locked: false }, "linked by the agent: their code is filled in");
  assert.deepEqual(codeState(link({ agentId: "agent-1" }), null, row({ active: false }), false), NO_CODE);
  assert.deepEqual(codeState(link({ code: "MAYA27", via: "code" }), row(), null, true), NO_CODE, "already subscribed: no offer");
});
