import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractEmails, extractMentions, extractPhones, extractUrls, facebookPages, instagramUsernames, isLinkInBio, ownWebsite, parsePhone,
} from "./extract";
import { norm, asciiDigits, compile } from "./text";
import { countrySignals, findPlace, isLebanon } from "./gazetteer";

test("text: Arabic letters, digits and accents fold to one form", () => {
  assert.equal(norm("عيادة للإيجار"), "عياده للايجار");
  assert.equal(norm("Cabinet à louer!"), "cabinet a louer");
  assert.equal(asciiDigits("٠٣ ١٢٣ ٤٥٦"), "03 123 456");
  assert.equal(norm("#Clinic_For_Rent"), "clinic for rent");
  const f = compile(["clinic for rent", "عياده"]);
  assert.deepEqual(f(norm("CLINIC   for rent in Hamra")), ["clinic for rent"]);
  assert.deepEqual(f(norm("بالعيادة")), ["عياده"]);
  assert.deepEqual(f(norm("clinicforrent")), []);
});

test("phones: Lebanese formats normalise to E.164", () => {
  const cases: Array<[string, string[]]> = [
    ["Call 03 123 456", ["+9613123456"]],
    ["call 03-123456", ["+9613123456"]],
    ["03/123456", ["+9613123456"]],
    ["WhatsApp +961 71 123 456", ["+96171123456"]],
    ["00961 76 543 210", ["+96176543210"]],
    ["71123456", ["+96171123456"]],
    ["3 123 456", ["+9613123456"]],
    ["Tel: 01 345 678", ["+9611345678"]],
    ["٠٣ ١٢٣ ٤٥٦", ["+9613123456"]],
    ["https://wa.me/96181234567", ["+96181234567"]],
    ["https://api.whatsapp.com/send?phone=9613999888&text=hi", ["+9613999888"]],
    ["03 123 456 / 71 222 333", ["+9613123456", "+96171222333"]],
    ["03 123 456 71 222 333", ["+9613123456", "+96171222333"]],
  ];
  for (const [text, want] of cases) assert.deepEqual(extractPhones(text).lebanese, want, text);
});

test("phones: dates, prices, years and foreign numbers are not Lebanese phones", () => {
  assert.deepEqual(extractPhones("Open 12-12-2026, 2020-2026, $300,000, 10.30am").lebanese, []);
  const uae = extractPhones("Call +971 50 123 4567");
  assert.deepEqual(uae.lebanese, []);
  assert.deepEqual(uae.foreign, ["+971501234567"]);
  assert.equal(parsePhone("02 123 456"), null);
  assert.equal(parsePhone("1234567"), null);
});

test("emails: plain, mailto, bracketed obfuscation; junk dropped", () => {
  assert.deepEqual(extractEmails("Email: Info@Clinic.com.lb."), ["info@clinic.com.lb"]);
  assert.deepEqual(extractEmails('<a href="mailto:book@hub.co">'), ["book@hub.co"]);
  assert.deepEqual(extractEmails("rami [at] smile [dot] com"), ["rami@smile.com"]);
  assert.deepEqual(extractEmails("rami(at)smile.com"), ["rami@smile.com"]);
  assert.deepEqual(extractEmails("logo@2x.png you@example.com noreply@clinic.com abc@sentry.wixpress.com"), []);
  assert.deepEqual(extractEmails("rami at smile dot com"), []);
});

test("mentions, urls, instagram and facebook handles", () => {
  assert.deepEqual(extractMentions("Book via @Dr.Rami_Dental. or email a@b.com"), ["dr.rami_dental"]);
  assert.deepEqual(extractUrls("see www.clinic.com, and https://linktr.ee/rami)"), ["https://www.clinic.com", "https://linktr.ee/rami"]);
  assert.deepEqual(instagramUsernames("https://www.instagram.com/thehub.beirut/ and instagram.com/p/ABC123/"), ["thehub.beirut"]);
  assert.deepEqual(facebookPages("https://www.facebook.com/HamraClinic/ facebook.com/sharer.php facebook.com/profile.php?id=1000123456"),
    ["1000123456", "HamraClinic"]);
  assert.ok(isLinkInBio("https://linktr.ee/rami"));
  assert.equal(ownWebsite(["https://instagram.com/x", "https://linktr.ee/x", "https://wa.me/961", "https://smile.com.lb/contact"]),
    "https://smile.com.lb/contact");
});

test("gazetteer: most specific place, Lebanon vs elsewhere", () => {
  assert.equal(findPlace("Clinic for rent in Hamra, Beirut"), "Beirut (Hamra)");
  assert.equal(findPlace("مكتب للإيجار في جونية"), "Jounieh");
  assert.equal(findPlace("Achrafieh, Sassine"), "Beirut (Achrafieh)");
  assert.equal(findPlace("صور جميلة للعيادة"), "");
  assert.equal(isLebanon(countrySignals("Clinic in Jounieh", [])), true);
  assert.equal(isLebanon(countrySignals("Clinic for rent in Dubai Marina", [])), false);
  assert.equal(isLebanon(countrySignals("Clinic for rent", ["+9613123456"])), true);
  assert.equal(isLebanon(countrySignals("Clinic for rent", [])), null);
});
