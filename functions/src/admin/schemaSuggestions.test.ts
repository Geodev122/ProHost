import { test } from "node:test";
import assert from "node:assert/strict";
import { alreadyInSchema, cleanSuggestion } from "./schemaSuggestions";

test("suggestions: category, length, spaces, scope", () => {
  assert.deepEqual(cleanSuggestion({ category: "amenity", name: "  Massage   table ", scopedToIds: ["DT1", ""], amenityGroup: "Clinical" }),
    { category: "AMENITY", name: "Massage table", scopedToIds: ["DT1"], amenityGroup: "Clinical" });
  assert.throws(() => cleanSuggestion({ category: "RENTAL_STRATEGY", name: "Weekly" }), /Unknown category/);
  assert.throws(() => cleanSuggestion({ category: "FACILITY", name: "x" }), /2 to 40/);
  assert.throws(() => cleanSuggestion({ category: "FACILITY", name: "x".repeat(41) }), /2 to 40/);
  assert.throws(() => cleanSuggestion(undefined), /Unknown category/);
});

test("already in the schema, case-insensitive", () => {
  const items = [{ name: "Wi-Fi" }, { name: "Parking " }];
  assert.ok(alreadyInSchema(items, "wi-fi"));
  assert.ok(alreadyInSchema(items, "parking"));
  assert.ok(!alreadyInSchema(items, "Kitchen"));
  assert.ok(!alreadyInSchema(undefined, "Kitchen"));
});
