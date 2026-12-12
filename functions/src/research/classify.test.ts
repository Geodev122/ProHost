import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, Observation } from "./classify";
import { SEGMENTS, SHEET_SEGMENTS } from "./signals";

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const recent = new Date(NOW - 5 * 86_400_000).toISOString();
const old = new Date(NOW - 200 * 86_400_000).toISOString();
const post = (caption: string, o: Partial<Observation> = {}): Observation => ({ source: "ig_post", caption, postedAt: recent, ...o });

test("segments map to the sheet's dropdown values", () => {
  for (const s of SEGMENTS) assert.ok((SHEET_SEGMENTS as readonly string[]).includes(s.sheetSegment), s.key);
  assert.deepEqual(SEGMENTS.map((s) => s.id), [...Array(16)].map((_, i) => i + 1));
  const hashtags = SEGMENTS.flatMap((s) => s.hashtags);
  assert.equal(new Set(hashtags).size, hashtags.length, "hashtags are unique");
  for (const s of SEGMENTS) for (const q of s.webQueries) assert.ok(!/@|gmail/i.test(q), q);
});

// [caption, profile, expected intent, expected segment, expected fit]
type Case = [string, Partial<Observation>, string, number | null, string | null];
const CASES: Case[] = [
  // Private clinics / dentists
  ["Dental clinic for rent per day in Achrafieh. Fully equipped. Call 03 123 456", { name: "Dr. Rami Khoury", bio: "Dentist" }, "offering", 1, "High"],
  ["عيادة للإيجار بالأيام في الحمرا، للتواصل ٠٣ ١٢٣ ٤٥٦", { name: "Dr Maya" }, "offering", 1, "High"],
  ["3iyede lal ijar bel Hamra, Mon/Wed/Fri. 71 222 333", { name: "dr.samir" }, "offering", 1, "High"],
  ["Cabinet à louer à la journée, Jounieh. 03 555 666", { name: "Dr. Nada" }, "offering", 1, "High"],
  ["New smile makeover! Book your appointment 01 345 678 Hazmieh", { name: "Smile Dental Clinic", bio: "Dentist · Hazmieh" }, "owner", 1, "Medium"],
  // Medical centers
  ["We welcome doctors to join our medical center in Saida. Clinics available. info@saidamed.com", { name: "Saida Medical Center" }, "offering", 2, "High"],
  ["نرحب بالأطباء - عيادات متاحة للأطباء في مركزنا الطبي. 07 123 456", { name: "مركز النور الطبي" }, "offering", 2, "High"],
  // Practitioners
  ["Therapy room available hourly in Badaro for therapists. DM or 76 111 222", { name: "Lara Haddad", bio: "Clinical psychologist" }, "offering", 3, "High"],
  ["My office is available on Tuesdays for other therapists, Verdun", { name: "Maya H.", bio: "Psychotherapist", username: "maya.therapy" }, "offering", 3, "Medium"],
  ["Speech therapy sessions for kids. Book: 70 123 456. Zalka", { name: "Speak Up", bio: "Speech therapist" }, "owner", 3, "Medium"],
  // Therapy center
  ["Rooms available for specialists at our rehabilitation center in Zahle. 08 123 456", { name: "Bekaa Rehab", bio: "Rehabilitation center" }, "offering", 4, "High"],
  // Beauty
  ["Room for rent inside our salon for a dermatologist or nail artist! Dbayeh 03 333 444", { name: "Glow Beauty Center" }, "offering", 5, "High"],
  // Coworking
  ["Meeting room by the hour in Mar Mikhael. Book now hello@thehub.co", { name: "The Hub", bio: "Coworking space" }, "offering", 6, "High"],
  // Spare office
  ["Furnished office to share inside our law firm in Sin el Fil. 71 999 888", { name: "Khoury Law Firm" }, "offering", 7, "High"],
  // Hotel
  ["Meetings & events at our hotel in Batroun. Conference packages: events@batrounhotel.com", { name: "Batroun Bay Hotel" }, "offering", 8, "High"],
  // Venue
  ["Our venue is available for corporate events and workshops. Broummana. 04 123 456", { name: "Pine Garden Venue" }, "offering", 9, "High"],
  // Training
  ["Training hall for rent for workshops, Tripoli. 06 123 456", { name: "North Training Center" }, "offering", 10, "High"],
  // Low-priority studios
  ["Rent our studio for your classes, per hour. Achrafieh 03 777 888", { name: "Flow Yoga" }, "offering", 11, "High"],
  ["Podcast studio for rent, Hamra. 70 444 555", { name: "Echo Studio" }, "offering", 12, "High"],
  // Agency
  ["Clinic for rent in Verdun, 80 sqm. Call 03 456 789", { name: "Cedar Real Estate" }, "offering", 13, "High"],
  // Landlords
  ["Office for rent in Hamra, 3 rooms. Call 03 123 456", {}, "offering", 14, "High"],
  ["مكتب للإيجار في جل الديب ٧٠ ١٢٣ ٤٥٦", {}, "offering", 14, "High"],
  ["Clinic for rent in Jounieh, call 71 123 456", { name: "Georges" }, "offering", 14, "High"],
  // Re-renters
  ["Sharing my clinic 2 days a week in Achrafieh, 03 222 111", { name: "Rita" }, "offering", 15, "High"],
  ["بدي شارك عيادتي يومين بالأسبوع، الحمرا. من الباطن 70 123 456", { name: "Rita" }, "offering", 15, "High"],
  // NGO
  ["Our hall is available for workshops and trainings, Saida. 07 222 333", { name: "Saida Cultural Center" }, "offering", 16, "High"],
  // Seeking (demand, not a lead)
  ["Looking for a clinic for rent in Hamra, anyone knows?", { name: "Dr. Ali" }, "seeking", null, null],
  ["مطلوب عيادة للإيجار في الأشرفية", {}, "seeking", null, null],
  ["Je cherche un cabinet à louer à Beyrouth", {}, "seeking", null, null],
  // Recruiting a tenant = offering
  ["Looking for a dentist to share our clinic in Verdun. 03 123 456", { name: "Verdun Dental" }, "offering", 1, "High"],
  ["Looking for tenants: office for rent in Dekwaneh, 03 111 222", {}, "offering", 14, "High"],
  // Residential and unrelated
  ["Apartment for rent in Achrafieh, 3 bedrooms. 03 123 456", {}, "irrelevant", null, null],
  ["Chalet for rent in Faqra this weekend", {}, "irrelevant", null, null],
  ["Wedding dresses for rent! Jounieh", {}, "irrelevant", null, null],
  ["Happy new year from our family!", { name: "Nour" }, "irrelevant", null, null],
  // Outside Lebanon
  ["Clinic for rent in Dubai Healthcare City, +971 50 123 4567", {}, "offering", 14, null],
  // Lebanon unknown
  ["Clinic for rent per day, DM", { name: "Dr. X" }, "offering", 1, "Low"],
  // Stale offer
  ["Office for rent in Hamra, call 03 123 456", { postedAt: old }, "offering", 14, "Medium"],
  // No contact but an Instagram profile
  ["Therapy room available hourly in Hamra", { name: "Lara", bio: "Psychologist", username: "lara.psy", profileUrl: "https://instagram.com/lara.psy" }, "offering", 3, "Medium"],
  // Real-estate agency with no offer = not a lead
  ["Your dream home awaits! Achrafieh", { name: "Cedar Real Estate", bio: "Real estate agency" }, "irrelevant", null, null],
];

for (const [caption, profile, intent, segment, fit] of CASES) {
  test(`classify: ${caption.slice(0, 60)}`, () => {
    const c = classify(post(caption, profile), NOW);
    assert.equal(c.intent, intent, `intent — ${c.reasons.join(" | ")}`);
    assert.equal(c.segment, segment, `segment — ${c.reasons.join(" | ")}`);
    assert.equal(c.fit, fit, `fit — ${c.reasons.join(" | ")}`);
  });
}

test("classify: Facebook Page structured fields count", () => {
  const c = classify({ source: "fb_page", name: "Jounieh Polyclinic", category: "Medical Center", phones: ["09 123 456"],
    emails: ["Info@JouniehPoly.com"], city: "Jounieh", country: "Lebanon" }, NOW);
  assert.equal(c.intent, "owner");
  assert.equal(c.segment, 2);
  assert.equal(c.lebanon, true);
  assert.equal(c.city, "Jounieh");
  assert.deepEqual(c.phones, ["+9619123456"]);
  assert.deepEqual(c.emails, ["info@jouniehpoly.com"]);
  assert.equal(c.fit, "Medium");
});

test("classify: city comes from the text when not given", () => {
  assert.equal(classify(post("Office for rent in Hamra, call 03 123 456"), NOW).city, "Beirut (Hamra)");
});

test("classify: unclear items go to the judge", () => {
  assert.equal(classify(post("Clinic for rent per day, DM", { name: "Dr. X" }), NOW).needsJudge, true);
  assert.equal(classify(post("Office for rent in Hamra, call 03 123 456"), NOW).needsJudge, false);
});
