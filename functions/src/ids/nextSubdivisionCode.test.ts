import { test } from "node:test";
import assert from "node:assert/strict";
import { nextSubdivisionCode } from "./displayCodes";

test("room codes: fill empty, replace a code that isn't the room's, keep a code saved meanwhile", () => {
  assert.equal(nextSubdivisionCode(undefined, undefined, "D-NEW001"), "D-NEW001");
  assert.equal(nextSubdivisionCode("", "", "D-NEW001"), "D-NEW001");
  assert.equal(nextSubdivisionCode("D-COPY01", "D-COPY01", "D-NEW001"), "D-NEW001", "duplicated room's code replaced");
  assert.equal(nextSubdivisionCode("D-OTHER1", "D-COPY01", "D-NEW001"), null, "changed since the check: leave it");
  assert.equal(nextSubdivisionCode("D-OWN001", "D-OWN001", undefined), null, "owned code: nothing minted");
});
