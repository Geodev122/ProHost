// Made-up places, people and bookings for the store pictures (test5StorePictures, .github/workflows/store-pictures.yml): local emulators
// only, one language per run (STORE_LANG). Photos are the website's own (public/img), served on this Mac. No real place, person or amount.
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
const ar = process.env.STORE_LANG === "ar";
const t = (en, arabic) => (ar ? arabic : en);
const photo = (name) => `http://localhost:8090/${name}.jpg`;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const now = new Date();
const today = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
const price = (type, usd) => applyQuickPrice(forStrategy(type, today), usd, DAYS, "08:00", "20:00", today);
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const HOST = t("Maya Haddad", "مايا حداد"), PRO = t("Karim Saleh", "كريم صالح"), PRO2 = t("Lina Nassar", "لينا نصار");
const PLACES = [
  { id: "STORE-1", title: t("Bright Clinic Rooms", "غرف عيادة مضيئة"), type: "POLYCLINIC", city: t("Beirut", "بيروت"), cityEn: "Beirut", gov: "BEIRUT", district: t("Hamra", "الحمرا"), lat: 33.8966, lng: 35.4823, verified: true,
    about: t("Two furnished rooms with a shared waiting area and a reception desk.", "غرفتان مجهّزتان مع قاعة انتظار مشتركة ومكتب استقبال."),
    rooms: [["clinic", t("Consultation room", "غرفة استشارات"), "OFFICE", "SHIFT_BASED", 35, 4], ["medical", t("Examination room", "غرفة فحص"), "ROOMS", "HOURLY", 15, 3]] },
  { id: "STORE-2", title: t("Quiet Therapy Rooms", "غرف علاج هادئة"), type: "CENTER", city: t("Beirut", "بيروت"), cityEn: "Beirut", gov: "BEIRUT", district: t("Achrafieh", "الأشرفية"), lat: 33.8869, lng: 35.5225, verified: true,
    about: t("A calm room for talking therapies, with soft light.", "غرفة هادئة للجلسات النفسية، بإضاءة ناعمة."),
    rooms: [["therapy", t("Therapy room", "غرفة علاج"), "ROOMS", "HOURLY", 18, 3]] },
  { id: "STORE-3", title: t("Garden Offices", "مكاتب الحديقة"), type: "COWORKING_SPACE", city: t("Jounieh", "جونيه"), cityEn: "Jounieh", gov: "MOUNT_LEBANON", district: t("Jounieh", "جونيه"), lat: 33.9808, lng: 35.6178, verified: false,
    about: t("Desks and a meeting room near the bay.", "مكاتب وقاعة اجتماعات قرب الخليج."),
    rooms: [["meeting", t("Meeting room", "قاعة اجتماعات"), "CONFERENCE_ROOM", "HOURLY", 25, 10], ["cowork", t("Shared desk", "مكتب مشترك"), "DESK_IN_SHARED_AREA", "DAY_BASED", 12, 1]] },
  { id: "STORE-4", title: t("Open Studio", "استوديو مفتوح"), type: "CENTER", city: t("Byblos", "جبيل"), cityEn: "Byblos", gov: "MOUNT_LEBANON", district: t("Byblos", "جبيل"), lat: 34.1230, lng: 35.6519, verified: false,
    about: t("A light studio for classes and groups.", "استوديو مضيء للصفوف والمجموعات."),
    rooms: [["yoga", t("Class studio", "استوديو صفوف"), "STUDIO", "SHIFT_BASED", 30, 12]] },
];

async function person(uid, role, name, more = {}) {
  const email = `${uid}@phone.test`;
  await auth.createUser({ uid, email, password: "phone-test-1a", displayName: name, emailVerified: true }).catch(() => undefined);
  await auth.setCustomUserClaims(uid, { role });
  await db.collection("user_profiles").doc(uid).set({
    role, fullName: name, email, phone: "+96170000001", country: t("Lebanon", "لبنان"), city: t("Beirut", "بيروت"), profilePictureUrl: "",
    emailVerified: true, tosAcceptedAtMillis: Date.now(), ...more,
  });
}

(async () => {
  const lang = ar ? "ar" : "en";
  const host = `host-${lang}`, pro = `pro-${lang}`;
  await person(host, "PRO_HOST", HOST, { ownerPackageId: "pro-montly" });
  await person(pro, "SPECIALIST", PRO);
  await person("pro2", "SPECIALIST", PRO2);
  await person("host2", "PRO_HOST", t("Rami Khalil", "رامي خليل"), { ownerPackageId: "pro-montly" });
  for (const [i, p] of PLACES.entries()) {
    const mine = i < 2;
    await db.collection("workspace_listings").doc(p.id).set({
      id: p.id, title: p.title, description: p.about, spaceType: p.type, governorate: p.gov, district: p.district, streetAddress: "",
      country: t("Lebanon", "لبنان"), city: p.city, cityEn: p.cityEn, floorInfo: "", lat: p.lat, lng: p.lng, locationPinned: true, isShared: false,
      complementarySpecialties: [], residentPractitioners: [], essentialFacilities: ["High-Speed Fiber Wi-Fi", "Client Accessibility / Elevator"], equipment: [], pricing: price(p.rooms[0][3], p.rooms[0][4]),
      subdivisions: p.rooms.map(([img, name, type, strategy, usd, capacity], n) => ({
        id: `${p.id}-R${n + 1}`, name, type, displayCode: null, imageUrls: [photo(img)], amenities: ["High-Speed Wi-Fi", "Natural Lighting"], hashtags: [],
        pricing: price(strategy, usd), rentalStrategies: [], scheduleOverride: null, pricingMode: "STRATEGY_BASED", capacity, minAttendees: null, attendeeTiers: [],
      })),
      rules: { smokingAllowed: false, foodAllowed: true, petsAllowed: false, visitorPolicy: "", offHoursAccess: false, sharedAmenities: [] },
      schedule: { openingHour: "08:00", closingHour: "20:00", operatingDays: DAYS, isSundayOperating: false, blackoutSlots: [], closedDates: [] },
      ownerId: mine ? host : "host2", ownerName: mine ? HOST : t("Rami Khalil", "رامي خليل"), ownerPhone: "+96170000001", imageUrls: p.rooms.map((r) => photo(r[0])), baseMonthlyRateUsd: 0,
      status: "ACTIVE", updatedAt: Date.now() - i * 1000, isOwnerSuspended: false, isOwnerPackageLapsed: false, isActiveSubscription: true, isVerified: p.verified,
    });
  }
  const booking = (id, place, room, who, name, n, from, to, usd, status) => db.collection("booking_requests").doc(id).set({
    id, spaceId: place.id, spaceTitle: place.title, spaceDistrict: place.district, ownerId: PLACES.indexOf(place) < 2 ? host : "host2", ownerName: PLACES.indexOf(place) < 2 ? HOST : t("Rami Khalil", "رامي خليل"),
    practitionerId: who, practitionerName: name, practitionerSpecialty: t("Psychologist", "معالج نفسي"), subdivisionId: `${place.id}-R${room}`, subdivisionName: place.rooms[room - 1][1],
    formula: { type: place.rooms[room - 1][3] === "HOURLY" ? "HOURLY" : "SHIFT", rateUsd: place.rooms[room - 1][4], startHour: from, endHour: to, daysOfWeek: [] },
    selectedDays: [], selectedCalendarDates: [day(n)], startDate: day(n), selectedStartHour: from, selectedEndHour: to, durationMonths: 1, totalAmountUsd: usd, status, createdAt: Date.now() - n * 60000,
  });
  await booking("STORE-B1", PLACES[1], 1, pro, PRO, 6, "10:00", "12:00", 36, "ACCEPTED");
  await booking("STORE-B2", PLACES[0], 1, pro, PRO, 9, "08:00", "12:00", 35, "ACCEPTED");
  await booking("STORE-B3", PLACES[0], 2, "pro2", PRO2, 12, "14:00", "16:00", 30, "PENDING");
  await booking("STORE-B4", PLACES[1], 1, "pro2", PRO2, 15, "16:00", "18:00", 36, "PENDING");
  console.log("store pictures: seeded");
})();
