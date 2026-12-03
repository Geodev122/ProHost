import { test } from "node:test";
import assert from "node:assert/strict";
import { legalDate, legalNoticePush, legalNoticeTemplate } from "./legalNoticeEmail";

test("legal date: English and Arabic, refuses bad dates", () => {
  assert.deepEqual(legalDate("2026-12-17"), { en: "17 December 2026", ar: "17 ديسمبر 2026" });
  assert.deepEqual(legalDate("2027-01-02"), { en: "2 January 2027", ar: "2 يناير 2027" });
  assert.throws(() => legalDate("2026-02-30"));
  assert.throws(() => legalDate("17 Dec 2026"));
});

test("notice: English + Arabic, the date, the three links, no prices", () => {
  const { subject, html } = legalNoticeTemplate("Rana K", "2026-12-17");
  assert.match(subject, /updated ProHost's Terms and Privacy Policy/);
  assert.match(html, /Hello Rana,/);
  assert.ok(html.includes("<strong>17 December 2026</strong>"));
  assert.ok(html.includes("<strong>17 ديسمبر 2026</strong>"));
  assert.ok(html.includes('dir="rtl"'));
  for (const url of ["https://pro-host.tech/terms", "https://pro-host.tech/privacy", "https://pro-host.tech/delete-account"]) {
    assert.ok(html.includes(url), url);
  }
  assert.ok(!/\$\s?\d/.test(html), "no prices");
});

test("notice: names escaped, greeting without a name; push carries the date in both languages", () => {
  const html = legalNoticeTemplate("<b>x</b>", "2026-12-17").html;
  assert.ok(!html.includes("<b>x</b>"));
  assert.match(legalNoticeTemplate("", "2026-12-17").html, /Hello,/);
  const push = legalNoticePush("2026-12-17");
  assert.ok(push.body.includes("17 December 2026") && push.body.includes("17 ديسمبر 2026"));
  assert.ok(push.title.length < 100);
});
