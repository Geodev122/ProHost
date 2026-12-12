import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { savedListingOf, savedRoomOf } from "./savedKeys";

/** Shared cases with Kotlin SavedKeys (tests/vectors/saved-keys.json; UPDATE_VECTORS=1 regenerates). */
const KEYS = ["L1", "L1#R1", "L1#", "L1# ", "abc#def#ghi", "", "#R1"];

test("saved keys shared vectors", () => {
  const file = path.resolve(__dirname, "../../../tests/vectors/saved-keys.json");
  const doc = {
    description: "savedSpaceIds entries: listing id and room id of each key. Generated from functions/src/users/savedKeys.ts (UPDATE_VECTORS=1 npm test); com.example.data.model.SavedKeys must produce the same.",
    cases: KEYS.map((key) => ({ key, listing: savedListingOf(key), room: savedRoomOf(key) })),
  };
  if (process.env.UPDATE_VECTORS === "1" || !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(doc, null, 1) + "\n");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), JSON.parse(JSON.stringify(doc)));
});
