import { test } from "node:test";
import assert from "node:assert/strict";
import { draftDoc, draftFieldsOf, photoKind, photosOf, PHOTO_BYTES_MAX } from "./salesDrafts";

const TODAY = { year: 2026, month: 12 };

test("photo type from the first bytes only", () => {
  assert.equal(photoKind(Buffer.from([0xff, 0xd8, 0xff, 0xdb])), "jpg");
  assert.equal(photoKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), "png");
  assert.equal(photoKind(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")])), "webp");
  assert.equal(photoKind(Buffer.from("GIF89a")), null);
  assert.equal(photoKind(Buffer.from("<svg")), null);
});

test("photos: at most 8, at most 5 MB, base64 only", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
  assert.equal(photosOf(undefined).length, 0);
  assert.deepEqual(photosOf([jpeg, { data: `data:image/jpeg;base64,${jpeg}` }]).map((p) => p.kind), ["jpg", "jpg"]);
  assert.throws(() => photosOf(Array(9).fill(jpeg)), /at most 8/);
  assert.throws(() => photosOf(["not base64!"]), /base64/);
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(PHOTO_BYTES_MAX)]).toString("base64");
  assert.throws(() => photosOf([big]), /5 MB/);
  assert.throws(() => photosOf("x"), /list/);
});

test("draft fields: whitelist, defaults, and the price as the app's one price for everything", () => {
  const f = draftFieldsOf({ title: "  Quiet room ", city: "Jounieh", price: { amount: 15, currency: "USD", rented_by: "hour" }, opening_hour: "09:00", closing_hour: "11:00", operating_days: ["Wed", "Mon"] }, TODAY);
  assert.equal(f.title, "Quiet room");
  assert.deepEqual(f.schedule.operatingDays, ["Mon", "Wed"]);
  assert.deepEqual(f.pricing.hourly?.cellPrices, { "Mon|9": 15, "Mon|10": 15, "Wed|9": 15, "Wed|10": 15 });
  assert.equal(f.lat, null);
  const m = draftFieldsOf({ title: "Office" }, TODAY);
  assert.equal(m.pricing.strategyType, "MONTHLY");
  assert.equal(m.pricing.monthly?.rateUsd, 0);
  assert.deepEqual(m.schedule.operatingDays, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
  assert.throws(() => draftFieldsOf({ title: "Office", ownerId: "x" }, TODAY), /unknown field/);
  assert.throws(() => draftFieldsOf({ title: "Of" }, TODAY), /title/);
  assert.throws(() => draftFieldsOf({}, TODAY), /title required/);
  assert.throws(() => draftFieldsOf({ title: "Office", price: { amount: 10, currency: "LBP", rented_by: "month" } }, TODAY), /USD/);
  assert.throws(() => draftFieldsOf({ title: "Office", price: { amount: -1, currency: "USD", rented_by: "month" } }, TODAY), /positive/);
  assert.throws(() => draftFieldsOf({ title: "Office", price: { amount: 10, currency: "USD", rented_by: "year" } }, TODAY), /rented_by/);
  assert.throws(() => draftFieldsOf({ title: "Office", lat: 33.9 }, TODAY), /together/);
  assert.throws(() => draftFieldsOf({ title: "Office", lat: 0, lng: 0 }, TODAY), /real map/);
  assert.throws(() => draftFieldsOf({ title: "Office", opening_hour: "8:30" }, TODAY), /whole hour/);
  assert.throws(() => draftFieldsOf({ title: "Office", opening_hour: "20:00", closing_hour: "08:00" }, TODAY), /after/);
  assert.throws(() => draftFieldsOf({ title: "Office", operating_days: ["Monday"] }, TODAY), /operating_days/);
  assert.throws(() => draftFieldsOf({ title: "Office", capacity: 0 }, TODAY), /capacity/);
  assert.throws(() => draftFieldsOf([], TODAY), /object/);
});

test("draft document: always DRAFT, server fields as a new listing needs them, prepared by the agent", () => {
  const f = draftFieldsOf({ title: "Office", lat: 33.98, lng: 35.61, price: { amount: 400, currency: "USD", rented_by: "month" } }, TODAY);
  const d = draftDoc("SPC-0123456789", "L-ABC123", "uid-1", "Rima", f, ["https://x/1.jpg"], { agentId: "agent-1", leadId: "lead-1" }, 1000);
  assert.equal(d.status, "DRAFT");
  assert.equal(d.isActiveSubscription, false);
  assert.equal(d.isVerified, false);
  assert.equal(d.locationPinned, true);
  assert.deepEqual(d.subdivisions, []);
  assert.deepEqual(d.preparedByAgent, { agentId: "agent-1", leadId: "lead-1", at: 1000 });
  assert.equal((d.pricing.monthly as { rateUsd: number }).rateUsd, 400);
  assert.equal(draftDoc("SPC-0123456789", "L-ABC123", "uid-1", "Rima", draftFieldsOf({ title: "Office" }, TODAY), [], { agentId: "a", leadId: "l" }, 1).locationPinned, false);
});
