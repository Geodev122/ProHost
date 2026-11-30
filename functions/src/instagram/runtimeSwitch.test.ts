import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTIVE_WHEN_MISSING, activeFrom } from "./runtimeSwitch";

test("ProHost's copy runs when no switch document exists; an explicit flag wins", () => {
  assert.equal(ACTIVE_WHEN_MISSING, true);
  assert.equal(activeFrom(undefined), true);
  assert.equal(activeFrom({}), true);
  assert.equal(activeFrom({ active: "no" }), true);
  assert.equal(activeFrom({ active: false }), false);
  assert.equal(activeFrom({ active: true }), true);
  assert.equal(activeFrom(undefined, false), false);
});
