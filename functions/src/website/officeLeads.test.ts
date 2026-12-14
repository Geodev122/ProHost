import { test } from "node:test";
import assert from "node:assert/strict";
import { HttpsError } from "firebase-functions/v2/https";
import { formChannel, leadDocId, leadTags, normalizeWhatsApp, officeLeadEmail, officeLeadTags, ownerAlertText, parseOfficeLead, profession } from "./officeLeads";

const form = { name: "Rana K", email: "Rana@Example.com", whatsapp: "00961 76 701 865", profession: "life coach", city: "Beirut", consent: true, utm_source: "instagram", utm_medium: "story" };

test("WhatsApp numbers are normalised to +E.164 or refused", () => {
  assert.equal(normalizeWhatsApp("+961 70-123 456"), "+96170123456");
  assert.equal(normalizeWhatsApp("0096176701865"), "+96176701865");
  assert.equal(normalizeWhatsApp("70123456"), null, "no country code");
  assert.equal(normalizeWhatsApp("+0123"), null);
});

test("the form is validated and tagged for the story campaign", () => {
  const l = parseOfficeLead(form);
  assert.equal(l.email, "rana@example.com");
  assert.equal(l.whatsapp, "+96176701865");
  assert.equal(l.profession, "Life coach");
  assert.equal(l.utm, "instagram / story");
  assert.deepEqual(leadTags(l.profession), ["insta-leads-story", "prospect", "office-owner", "life-coach"]);
  assert.equal(profession("Astrologer"), "Other");
  for (const bad of [{ ...form, consent: false }, { ...form, whatsapp: "123" }, { ...form, email: "x" }, { ...form, name: "" }]) {
    assert.throws(() => parseOfficeLead(bad), HttpsError);
  }
});

test("one sheet row id per address", () => {
  assert.equal(leadDocId("A@b.co"), leadDocId("a@b.co"));
  assert.match(leadDocId("a@b.co"), /^web_[0-9a-f]{24}$/);
});

test("the admin email escapes the visitor's text and links WhatsApp", () => {
  const l = parseOfficeLead({ ...form, name: "<b>Rana</b>", message: "<script>x</script>" });
  const m = officeLeadEmail(l);
  assert.ok(!m.html.includes("<script>") && !m.html.includes("<b>Rana"));
  assert.ok(m.html.includes("https://wa.me/96176701865"));
  assert.ok(m.subject.startsWith("[ProHost Office lead]"));
  assert.ok(ownerAlertText(l).includes("+96176701865"));
});


test("a lead from the LinkedIn Page button is labelled LinkedIn; story and untagged leads keep their label", () => {
  const li = parseOfficeLead({ ...form, utm_source: "linkedin", utm_medium: "page_button", utm_campaign: "li_page" });
  assert.equal(li.utm, "linkedin / page_button / li_page");
  assert.equal(formChannel(li.utm), "LinkedIn");
  assert.ok(officeLeadEmail(li).html.includes("LINKEDIN LEAD"));
  assert.ok(officeLeadEmail(li).html.includes("linkedin / page_button / li_page"));
  assert.ok(ownerAlertText(li).startsWith("New office lead (LinkedIn form)"));
  assert.deepEqual(officeLeadTags(li), [...leadTags(li.profession), "linkedin"]);

  const story = parseOfficeLead(form);
  assert.ok(officeLeadEmail(story).html.includes("INSTAGRAM STORY LEAD"));
  assert.ok(ownerAlertText(story).startsWith("New office lead (Instagram story form)"));
  assert.deepEqual(officeLeadTags(story), leadTags(story.profession));
  assert.equal(formChannel(""), "Instagram story");
  assert.equal(formChannel("website / header / seo"), "Website");
  assert.deepEqual(officeLeadTags({ ...li, origin: "dm" }), leadTags(li.profession), "a DM lead is never tagged linkedin");
});
