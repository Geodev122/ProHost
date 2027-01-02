// Made-up accounts and places for the iPhone pages test (ios/ProHostUITests/LocalServerTests.swift): local emulators only.
//   node tests/iphone/seed.js [en|ar] [the test]   (functions built, emulators of project demo-prohost running)
const path = require("path");
const fns = path.join(__dirname, "../../functions");
const { initializeApp } = require(path.join(fns, "node_modules/firebase-admin/lib/app"));
const { getFirestore } = require(path.join(fns, "node_modules/firebase-admin/lib/firestore"));
const { getAuth } = require(path.join(fns, "node_modules/firebase-admin/lib/auth"));
const { forStrategy, applyQuickPrice } = require(path.join(fns, "lib/listings/quickPrice"));

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
initializeApp({ projectId: "demo-prohost" });
const db = getFirestore();
const auth = getAuth();

const WORDS = {
  en: { host: "Sam Host", pro: "Rima Guest", place: "Hamra Clinic", rooms: ["Green room", "Blue room", "White room"], street: "Main street", country: "Lebanon", city: "Beirut" },
  ar: { host: "سامي المضيف", pro: "ريما الضيفة", place: "عيادة الحمرا", rooms: ["غرفة خضرا", "غرفة زرقا", "غرفة بيضا"], street: "الشارع الرئيسي", country: "لبنان", city: "بيروت" },
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const now = new Date();
const today = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
const price = (type, usd) => applyQuickPrice(forStrategy(type, today), usd, DAYS, "08:00", "20:00", today);

async function person(uid, role, name, w, more = {}) {
  const email = `${uid}@phone.test`;
  await auth.createUser({ uid, email, password: "phone-test-1a", displayName: name, emailVerified: true }).catch(() => undefined);
  await auth.setCustomUserClaims(uid, { role });
  await db.collection("user_profiles").doc(uid).set({
    role, fullName: name, email, phone: "+96170000001", country: w.country, city: w.city, profilePictureUrl: "https://example.com/p.jpg",
    emailVerified: true, tosAcceptedAtMillis: Date.now(), ...more,
  });
}

(async () => {
  for (const [lang, w] of Object.entries(WORDS).filter(([l]) => !process.argv[2] || l === process.argv[2])) {
    await person(`host-${lang}`, "PRO_HOST", w.host, w, { ownerPackageId: "pro-montly", ownerPackageExpiryMillis: Date.now() + 20 * 86400000, appLanguage: lang });
    await person(`pro-${lang}`, "SPECIALIST", w.pro, w, { appLanguage: lang });
    const id = `PHONE-${lang.toUpperCase()}`;
    const room = (n, type, usd) => ({
      id: `SUB-${n}`, name: w.rooms[n - 1], type: "OFFICE", displayCode: null, imageUrls: ["https://example.com/r.jpg"], amenities: [], hashtags: [],
      pricing: price(type, usd), rentalStrategies: [], scheduleOverride: null, pricingMode: "STRATEGY_BASED", capacity: 2, minAttendees: null, attendeeTiers: [],
    });
    await db.collection("workspace_listings").doc(id).set({
      id, title: w.place, description: "", spaceType: "PRIVATE_OFFICE", governorate: "BEIRUT", district: "Hamra", streetAddress: w.street,
      country: w.country, city: w.city, cityEn: "Beirut", floorInfo: "Floor 1", lat: 33.8938, lng: 35.5018, locationPinned: true, isShared: true,
      complementarySpecialties: [], residentPractitioners: [], essentialFacilities: ["Wi-Fi"], equipment: [], pricing: price("SHIFT_BASED", 40),
      subdivisions: [room(1, "SHIFT_BASED", 40), room(2, "HOURLY", 15), room(3, "MONTHLY", 450)],
      rules: { smokingAllowed: false, foodAllowed: true, petsAllowed: false, visitorPolicy: "", offHoursAccess: true, sharedAmenities: [] },
      schedule: { openingHour: "08:00", closingHour: "20:00", operatingDays: DAYS, isSundayOperating: true, blackoutSlots: [], closedDates: [] },
      ownerId: `host-${lang}`, ownerName: w.host, ownerPhone: "+96170000001", imageUrls: ["https://example.com/a.jpg"], baseMonthlyRateUsd: 450, status: "ACTIVE", updatedAt: Date.now(),
      isOwnerSuspended: false, isOwnerPackageLapsed: false, isActiveSubscription: true, isVerified: false,
    });
    // The professional sends a request of their own (one waiting request for a place at a time).
    if (process.argv[3] === "test2Professional") continue;
    // One request waiting for the host (the bell, the red count and the requests page have something to show).
    const day = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
    await db.collection("booking_requests").doc(`WAIT-${lang}`).set({
      id: `WAIT-${lang}`, spaceId: id, spaceTitle: w.place, ownerId: `host-${lang}`, ownerName: w.host, practitionerId: `pro-${lang}`, practitionerName: w.pro,
      subdivisionId: "SUB-1", subdivisionName: w.rooms[0], formula: { type: "SHIFT", rateUsd: 40, startHour: "12:00", endHour: "16:00", daysOfWeek: [] },
      selectedDays: [], selectedCalendarDates: [day], selectedDateTimeRange: `${day} 12:00 - 16:00`, dateModel: 2, startDate: day, durationMonths: 1, totalAmountUsd: 40,
      bookedSlots: [{ date: day, key: "MID", startHour: 12, endHour: 16, shiftName: "MID", priceUsd: 40 }], status: "PENDING", createdAt: Date.now(),
    });
    // And two of the past, for the host's Past list: one finished and not paid, one cancelled.
    for (const [key, ago, more] of [["DONE", 12, { status: "ACCEPTED" }], ["CANCEL", 45, { status: "CANCELLED", cancellationReasonCode: "SCHEDULE_CONFLICT", cancelledByRole: "SPECIALIST" }]]) {
      const at = new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
      await db.collection("booking_requests").doc(`PAST-${key}-${lang}`).set({
        id: `PAST-${key}-${lang}`, spaceId: id, spaceTitle: w.place, ownerId: `host-${lang}`, ownerName: w.host, practitionerId: `pro-${lang}`, practitionerName: w.pro,
        subdivisionId: "SUB-1", subdivisionName: w.rooms[0], formula: { type: "SHIFT", rateUsd: 40, startHour: "08:00", endHour: "12:00", daysOfWeek: [] },
        selectedDays: [], selectedCalendarDates: [at], selectedDateTimeRange: `${at} 08:00 - 12:00`, dateModel: 2, startDate: at, durationMonths: 1, totalAmountUsd: 40,
        bookedSlots: [{ date: at, key: "MORNING", startHour: 8, endHour: 12, shiftName: "MORNING", priceUsd: 40 }], createdAt: Date.now() - (ago + 5) * 86400000, ...more,
      });
    }
  }
  // The records part: this server refuses every change of a booking, as the live one did when a rule was wrong.
  if (process.argv[3] === "test7Records") {
    const rules = require("fs").readFileSync(path.join(__dirname, "../../firestore.rules"), "utf8");
    const was = "match /booking_requests/{bookingId} {", i = rules.indexOf("allow update: if ", rules.indexOf(was));
    const content = `${rules.slice(0, i)}allow update: if false && ${rules.slice(i + "allow update: if ".length)}`;
    const done = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-prohost:securityRules`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rules: { files: [{ name: "security.rules", content }] } }),
    });
    if (!done.ok) throw new Error(`rules not loaded: ${done.status} ${await done.text()}`);
  }
  console.log("seeded");
})();
