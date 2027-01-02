import { test } from "node:test";
import assert from "node:assert/strict";
import { legalDate, legalNoticePush, legalNoticeTemplate } from "./legalNoticeEmail";

test("legal date: English and Arabic as the pages write it, refuses bad dates", () => {
  assert.deepEqual(legalDate("2026-12-17"), { en: "17 December 2026", ar: "17 كانون الأول 2026" });
  assert.deepEqual(legalDate("2027-01-02"), { en: "2 January 2027", ar: "2 كانون الثاني 2027" });
  assert.throws(() => legalDate("2026-02-30"));
  assert.throws(() => legalDate("17 Dec 2026"));
});

test("notice: English + Arabic, the date, the links, the same number of changes, no prices", () => {
  const { subject, html } = legalNoticeTemplate("Rana K", "2027-01-15");
  assert.match(subject, /Privacy Policy and Terms have changed/);
  assert.match(html, /Hello Rana,/);
  assert.ok(html.includes("<strong>15 January 2027</strong>"));
  assert.ok(html.includes("<strong>15 كانون الثاني 2027</strong>"));
  assert.ok(html.includes('dir="rtl"'));
  for (const url of ["terms", "terms-ar", "privacy", "privacy-ar", "delete-account"]) assert.ok(html.includes(`"https://pro-host.tech/${url}"`), url);
  const [en, ar] = html.split('dir="rtl"');
  assert.equal(en.split("<li>").length, ar.split("<li>").length);
  assert.ok(!/\$\s?\d/.test(html), "no prices");
});

test("notice: names escaped, greeting without a name; the push has both languages and fits a phone", () => {
  const html = legalNoticeTemplate("<b>x</b>", "2027-01-15").html;
  assert.ok(!html.includes("<b>x</b>"));
  assert.match(legalNoticeTemplate("", "2027-01-15").html, /Hello,/);
  const push = legalNoticePush();
  for (const t of [push.title.en, push.title.ar]) assert.ok(t.length > 0 && t.length <= 50);
  for (const t of [push.body.en, push.body.ar]) assert.ok(t.length > 0 && t.length <= 178);
});
