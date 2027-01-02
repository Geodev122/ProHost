import { test } from "node:test";
import assert from "node:assert/strict";
import * as t from "./emailTemplates";
import { pushDate } from "./push";

const AR = /[\u0600-\u06FF]/;
const person = (lang?: t.EmailLanguage): t.UserContext => ({ fullName: "Omar <b>", email: "omar@example.com", role: "SPECIALIST", activeListingCount: 3, lang });
const booking: t.BookingContext = {
  bookingId: "b", listingTitle: "Cedar Rooms", specialistName: "Omar", ownerName: "Nour", dateRange: "2026-11-17 20:00-02:00", totalUsd: 90,
  attendeeSummary: "3 attendees", attendeeSummaryAr: "3 مشاركين", rejectionReason: "These times are taken", rejectionReasonAr: "هذه الأوقات محجوزة",
};
const expiry = pushDate(Date.UTC(2027, 1, 19));
/** Every email the app's people get in one language, for a reader of [lang]. */
const all = (lang?: t.EmailLanguage): Record<string, { subject: string; html: string }> => ({
  verify: t.emailVerificationTemplate(person(lang), "https://x.test/v"),
  verifyAgain: t.emailVerificationResendTemplate(person(lang), "https://x.test/v"),
  request: t.newBookingRequestTemplate(person(lang), booking),
  accepted: t.bookingAcceptedTemplate(person(lang), booking),
  rejected: t.bookingRejectedTemplate(person(lang), booking),
  cancelled: t.bookingCancelledTemplate(person(lang), booking, "owner"),
  activated: t.subscriptionActivatedTemplate(person(lang), "Pro Host Yearly (1 listing)"),
  renewed: t.subscriptionRenewedTemplate(person(lang), "Pro Host Monthly", expiry),
  expiring: t.subscriptionExpiringTemplate(person(lang), "Pro Host Yearly", 3, expiry),
  expired: t.subscriptionExpiredTemplate(person(lang)),
});
/** What a reader sees: no style sheet, no tags. */
const words = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ");

test("an English reader gets English only, an Arabic reader Arabic only", () => {
  for (const [name, mail] of Object.entries(all("en"))) assert.ok(!AR.test(mail.subject + words(mail.html)), name);
  for (const [name, mail] of Object.entries(all("ar"))) {
    assert.ok(AR.test(mail.subject), name);
    assert.match(mail.html, /<html lang="ar" dir="rtl">/, name);
    const left = words(mail.html).replace(/ProHost|pro-host\.tech|Omar|Nour|Cedar Rooms|&\w+;|&#\d+;|\bb\b/g, "").match(/[A-Za-z]{2,}/g);
    assert.equal(left, null, `${name}: English left in the Arabic email: ${left}`);
  }
});

test("without a known language the email says it in both", () => {
  for (const [name, mail] of Object.entries(all(undefined))) {
    assert.match(mail.subject, / · .*[\u0600-\u06FF]/, name);
    assert.match(mail.html, /<div dir="rtl" lang="ar"/, name);
  }
  assert.equal(t.emailLanguage({ appLanguage: "ar" }), "ar");
  assert.equal(t.emailLanguage({ appLanguage: "fr" }), undefined);
  assert.equal(t.emailLanguage(undefined), undefined);
});

test("the Arabic email carries the same facts, and a person's text stays escaped", () => {
  const mail = t.newBookingRequestTemplate(person("ar"), booking).html;
  for (const fact of ["Cedar Rooms", "2026-11-17 20:00-02:00", "$90.00", "3 مشاركين"]) assert.ok(mail.includes(fact), fact);
  assert.ok(t.bookingRejectedTemplate(person("ar"), booking).html.includes("هذه الأوقات محجوزة"));
  assert.ok(t.subscriptionRenewedTemplate(person("ar"), "Pro Host Monthly", expiry).html.includes(expiry.ar));
  assert.ok(!t.subscriptionExpiredTemplate(person("ar")).html.includes("<b>"));
});
