import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  announcements, beirut, Booking, bookingTomorrow, DAY, HOUR, isDaytime, leaseEnding, Listing, newPlace, Notice, Profile, requestWaiting,
  unfinishedListing,
} from "./noticeRules";
import { HOUR_OF, switchesOf } from "./notices";
import { fcmMessage } from "../lib/push";

const NOW = Date.parse("2027-02-10T10:00:00Z"); // 12:00 in Beirut
const never = () => false;
const people = (...p: Profile[]) => new Map(p.map((x) => [x.id, x]));
const host: Profile = { id: "host", role: "PRO_HOST", ownerPackageId: "package_pro_mrr", noticeLevel: 1, createdAtMillis: 1 };
const pro: Profile = { id: "pro", role: "SPECIALIST", city: "Zahle", noticeLevel: 1, createdAtMillis: 1 };
const keys = (n: Notice[]) => n.map((x) => x.key);

const pending = (o: Partial<Booking> = {}): Booking => ({
  id: "B1", status: "PENDING", createdAt: NOW - 25 * HOUR, ownerId: "host", practitionerId: "pro", practitionerName: "Rana", spaceId: "S1",
  spaceTitle: "Cedar Clinic", bookedSlots: [{ date: "2027-02-20" }], ...o,
});
const lease = (o: Partial<Booking> = {}): Booking => ({
  id: "L1", status: "ACCEPTED", createdAt: 1, ownerId: "host", practitionerId: "pro", practitionerName: "Rana", spaceId: "S1", subdivisionId: "R1",
  spaceTitle: "Cedar Clinic", startDate: "2027-01-17", durationMonths: 1, ...o,
});
const draft = (o: Partial<Listing> = {}): Listing => ({ id: "D1", ownerId: "host", title: "Cedar Clinic", status: "DRAFT", updatedAt: NOW - 3 * DAY - HOUR, ...o });
const place = (o: Partial<Listing & { seenAt: number }> = {}) =>
  ({ id: "P1", ownerId: "host", title: "Cedar Clinic", status: "ACTIVE", city: "زحلة", cityEn: "Zahlé", seenAt: NOW, ...o });

test("by day only, on Beirut's clock in winter and in summer", () => {
  assert.deepEqual(beirut(NOW), { day: "2027-02-10", hour: 12 });
  assert.equal(beirut(Date.parse("2027-07-10T10:00:00Z")).hour, 13);
  assert.equal(beirut(Date.parse("2027-02-10T22:30:00Z")).day, "2027-02-11");
  for (const [h, day] of [[6, false], [7, true], [17, true], [18, false], [23, false]] as const) {
    assert.equal(isDaytime(Date.parse(`2027-02-10T${String(h).padStart(2, "0")}:10:00Z`)), day, `${h}:10 UTC`);
  }
  for (const h of Object.values(HOUR_OF)) assert.ok(h! >= 9 && h! <= 19);
  assert.equal(new Set(Object.values(HOUR_OF)).size, Object.values(HOUR_OF).length, "two of them never in the same hour");
});

test("everything is off until the config names it", () => {
  assert.deepEqual(switchesOf(undefined), {});
  assert.deepEqual(switchesOf({ on: { request_waiting: true, lease_ending: 0, other: 5, new_place: 7 } }), { new_place: 7 });
});

test("a request waits a day, and only one that still waits", () => {
  assert.deepEqual(keys(requestWaiting([pending()], NOW, never)), ["request_waiting_B1"]);
  assert.equal(requestWaiting([pending({ createdAt: NOW - 23 * HOUR })], NOW, never).length, 0, "not yet a day");
  assert.equal(requestWaiting([pending({ createdAt: NOW - 10 * DAY })], NOW, never).length, 0, "an old one is never brought up");
  for (const status of ["ACCEPTED", "REJECTED", "CANCELLED"]) assert.equal(requestWaiting([pending({ status })], NOW, never).length, 0, status);
  assert.equal(requestWaiting([pending({ bookedSlots: [{ date: "2027-02-09" }] })], NOW, never).length, 0, "its day has passed");
  assert.equal(requestWaiting([pending()], NOW, (k) => k === "request_waiting_B1").length, 0, "once");
  const two = requestWaiting([pending(), pending({ id: "B2", createdAt: NOW - 30 * HOUR })], NOW, never);
  assert.equal(two.length, 1, "one message for the host");
  assert.deepEqual([two[0].key, two[0].also], ["request_waiting_B2", ["request_waiting_B1"]]);
});

test("the day before the first day, to both sides", () => {
  const b = pending({ status: "ACCEPTED", bookedSlots: [{ date: "2027-02-18" }, { date: "2027-02-11" }] });
  assert.deepEqual(bookingTomorrow([b], NOW, never).map((n) => n.uid), ["pro", "host"]);
  assert.equal(bookingTomorrow([b], NOW + 7 * DAY, never).length, 0, "not before every later day");
  assert.equal(bookingTomorrow([b], NOW - DAY, never).length, 0);
  assert.equal(bookingTomorrow([{ ...b, status: "CANCELLED" }], NOW, never).length, 0);
  assert.equal(bookingTomorrow([pending({ bookedSlots: [{ date: "2027-02-11" }] })], NOW, never).length, 0, "not accepted");
  assert.deepEqual(bookingTomorrow([b], NOW, (k) => k.endsWith("_professional")).map((n) => n.uid), ["host"]);
  assert.equal(bookingTomorrow([lease({ startDate: "2027-02-11" })], NOW, never).length, 2, "a monthly rental starts too");
});

test("a monthly rental in its last week, unless it goes on", () => {
  assert.deepEqual(keys(leaseEnding([lease()], NOW, never)), ["lease_ending_L1"]);
  assert.match(leaseEnding([lease()], NOW, never)[0].body.ar, /خلال 7 أيام/);
  assert.match(leaseEnding([lease({ startDate: "2027-01-11" })], NOW, never)[0].body.en, /in 1 day\./);
  for (const startDate of ["2027-01-18", "2027-01-10", "2027-01-01"]) assert.equal(leaseEnding([lease({ startDate })], NOW, never).length, 0, startDate);
  assert.equal(leaseEnding([lease({ status: "CANCELLED" })], NOW, never).length, 0);
  assert.equal(leaseEnding([lease({ selectedCalendarDates: ["2027-02-12"] })], NOW, never).length, 0, "a booking on dates");
  const longer = lease({ id: "L2", status: "PENDING", startDate: "2027-02-17" });
  assert.equal(leaseEnding([lease(), longer], NOW, never).length, 0, "already asked to stay");
  assert.equal(leaseEnding([lease(), { ...longer, status: "REJECTED" }], NOW, never).length, 1);
  assert.equal(leaseEnding([lease(), { ...longer, subdivisionId: "R2" }], NOW, never).length, 1, "another room");
});

test("a host who started a place and stopped: a draft, or the wizard opened and left empty", () => {
  const none = () => 0;
  assert.deepEqual(keys(unfinishedListing([draft()], people(host), none, NOW, never)), ["unfinished_listing_D1"]);
  assert.equal(unfinishedListing([draft({ updatedAt: NOW - 2 * DAY })], people(host), none, NOW, never).length, 0, "touched two days ago");
  assert.equal(unfinishedListing([draft({ updatedAt: NOW - 9 * DAY })], people(host), none, NOW, never).length, 0, "an old one is never brought up");
  assert.equal(unfinishedListing([draft({ status: "ACTIVE" })], people(host), none, NOW, never).length, 0, "published");
  assert.equal(unfinishedListing([draft({ publishBlockedReasons: ["x"] })], people(host), none, NOW, never).length, 0, "the server said why already");
  assert.equal(unfinishedListing([draft({ preparedByAgent: {} })], people(host), none, NOW, never).length, 0, "an agent's draft");
  assert.equal(unfinishedListing([draft()], people({ ...host, role: "SPECIALIST" }), none, NOW, never).length, 0, "no longer a host");
  assert.equal(unfinishedListing([draft()], people({ ...host, isSuspended: true }), none, NOW, never).length, 0);
  assert.equal(unfinishedListing([draft(), draft({ id: "D2" })], people(host), none, NOW, never).length, 1, "one message");

  const started = { ...host, listingStartedAt: NOW - 3 * DAY - HOUR };
  const [n] = unfinishedListing([], people(started), none, NOW, never);
  assert.equal(n.data.targetTab, "add_listing");
  assert.equal(unfinishedListing([], people(started), () => NOW - 3 * DAY, NOW, never).length, 0, "a place was made after that");
  assert.equal(unfinishedListing([], people(started), none, NOW, (k) => k === n.key).length, 0, "once for each start");
  assert.equal(unfinishedListing([draft()], people(started), none, NOW, never).length, 1, "never both");
});

test("a new place in the person's city, once a week at most", () => {
  const all = people(host, pro);
  assert.deepEqual(newPlace([place()], all, () => 0, NOW).map((n) => [n.uid, n.data.spaceId]), [["pro", "P1"]]);
  assert.equal(newPlace([place()], people(host, { ...pro, city: "زحلة" }), () => 0, NOW).length, 1, "written in Arabic");
  assert.equal(newPlace([place()], people(host, { ...pro, city: "Beirut" }), () => 0, NOW).length, 0);
  assert.equal(newPlace([place()], people(host, { ...pro, city: "" }), () => 0, NOW).length, 0);
  assert.equal(newPlace([place()], all, () => NOW - 6 * DAY, NOW).length, 0, "had one this week");
  assert.equal(newPlace([place({ seenAt: NOW - 8 * DAY })], all, () => NOW - 8 * DAY, NOW).length, 0, "had this one");
  assert.equal(newPlace([place()], people({ ...host, blockedUserIds: ["pro"] }, pro), () => 0, NOW).length, 0);
  assert.equal(newPlace([place()], people(host, { ...pro, blockedUserIds: ["host"] }), () => 0, NOW).length, 0);
  assert.equal(newPlace([place()], people(host, { ...pro, announcementsOff: true }), () => 0, NOW).length, 0, "turned the news off");
  assert.equal(newPlace([place()], people(host, { ...pro, noticeLevel: undefined }), () => 0, NOW).length, 0, "an app without that switch");
  const two = newPlace([place(), place({ id: "P2" })], all, () => 0, NOW);
  assert.deepEqual([two.length, two[0].data.spaceId], [1, undefined]);
});

test("announcements: once, to who can open them, never to who already did it", () => {
  const since = NOW - HOUR, all = people(host, pro, { id: "admin", role: "ADMIN", noticeLevel: 1 });
  assert.deepEqual(announcements("incentive_program", since, all, never, NOW, never).map((n) => n.uid), ["host", "pro"]);
  assert.deepEqual(announcements("publish_place", since, all, never, NOW, never).map((n) => n.uid), ["host"]);
  assert.equal(announcements("publish_place", since, people({ ...host, ownerPackageExpiryMillis: NOW - 1 }), never, NOW, never).length, 0, "no running plan");
  assert.equal(announcements("publish_place", since, all, (uid) => uid === "host", NOW, never).length, 0, "has a published place");
  const one = people(pro);
  assert.equal(announcements("incentive_program", since, one, () => true, NOW, never).length, 0, "already asked to join");
  assert.equal(announcements("incentive_program", since, one, never, NOW, (k) => k === "incentive_program_pro").length, 0, "once");
  assert.equal(announcements("incentive_program", since, people({ ...pro, noticeLevel: undefined }), never, NOW, never).length, 0, "an older app");
  assert.equal(announcements("incentive_program", since, people({ ...pro, announcementsOff: true }), never, NOW, never).length, 0, "turned the news off");
  assert.equal(announcements("incentive_program", since, people({ ...pro, createdAtMillis: NOW }), never, NOW, never).length, 0, "joined after it");
  assert.equal(announcements("incentive_program", since, people({ ...pro, isSuspended: true }), never, NOW, never).length, 0);
  assert.equal(announcements("incentive_program", NOW - 61 * DAY, one, never, NOW, never).length, 0, "60 days");
});

test("an announcement shows nothing on an iPhone's screen; a reminder does", () => {
  const quiet = fcmMessage("t", "a", "b", { category: "ANNOUNCEMENT" }, "n", true).apns.payload.aps as Record<string, unknown>;
  assert.equal("alert" in quiet || "sound" in quiet || "badge" in quiet, false);
  const loud = fcmMessage("t", "a", "b", { category: "BOOKING_UPDATE" }, "n").apns.payload.aps as Record<string, unknown>;
  assert.deepEqual(loud.alert, { title: "a", body: "b" });
});

/** The words as people read them. The app's own test shows these in the notification list (NoticesTest), so the file is checked here. */
test("tests/vectors/notices.json holds the words the rules write", () => {
  const all = [
    ...requestWaiting([pending()], NOW, never),
    ...bookingTomorrow([pending({ status: "ACCEPTED", bookedSlots: [{ date: "2027-02-11" }] })], NOW, never),
    ...leaseEnding([lease()], NOW, never),
    ...unfinishedListing([draft()], people(host), () => 0, NOW, never),
    ...unfinishedListing([], people({ ...host, listingStartedAt: NOW - 3 * DAY - HOUR }), () => 0, NOW, never),
    ...newPlace([place()], people(host, pro), () => 0, NOW),
    ...announcements("incentive_program", NOW - HOUR, people(pro), never, NOW, never),
    ...announcements("publish_place", NOW - HOUR, people(host), never, NOW, never),
  ].map(({ kind, uid, title, body, data, announcement }) => ({ kind, to: uid, title, body, data, announcement: announcement === true }));
  for (const n of all) {
    assert.ok(n.title.en.length <= 40 && n.title.ar.length <= 40, n.title.en);
    assert.ok(n.body.en.length <= 170 && n.body.ar.length <= 170, n.body.en);
    assert.doesNotMatch(n.body.en + n.body.ar + n.title.en + n.title.ar, /[$%٪]|salary|راتب|وظيفة|hurry|أسرع|—/);
  }
  const file = join(__dirname, "../../../tests/vectors/notices.json");
  const text = JSON.stringify(all, null, 2) + "\n";
  if (process.env.UPDATE_NOTICES) writeFileSync(file, text);
  assert.ok(existsSync(file));
  assert.equal(readFileSync(file, "utf8"), text, "run the test with UPDATE_NOTICES=1 after changing the words");
});
