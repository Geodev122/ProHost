// After the iPhone pages test: what the phone did must be on the (local) server. node tests/iphone/check.js en|ar [the test that ran]
const path = require("path");
const fns = path.join(__dirname, "../../functions");
const { initializeApp } = require(path.join(fns, "node_modules/firebase-admin/lib/app"));
const { getFirestore } = require(path.join(fns, "node_modules/firebase-admin/lib/firestore"));
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
initializeApp({ projectId: "demo-prohost" });
const db = getFirestore();
const lang = process.argv[2], part = process.argv[3];
const ran = (test) => !part || part === test;
(async () => {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? "OK  " : "FAIL"} server ${lang}: ${what}`); if (!ok) bad++; };
  const bookings = (await db.collection("booking_requests").where("practitionerId", "==", `pro-${lang}`).get()).docs.map((d) => d.data());
  if (ran("test2Professional")) say(bookings.some((b) => !b.id.startsWith("WAIT")), `the request sent from the phone (${bookings.map((b) => `${b.status} ${b.selectedCalendarDates} ${b.totalAmountUsd}`).join("; ")})`);
  const wait = bookings.find((b) => b.id.startsWith("WAIT")) ?? {};
  if (ran("test3Host")) say(wait.status === "ACCEPTED", `the request accepted on the phone (${wait.status})`);
  if (ran("test3Host")) say(wait.paymentAcknowledgedByHost === true, "marked as paid on the phone");
  const made = (await db.collection("user_profiles").where("email", "==", `new-${lang}@phone.test`).get()).docs[0]?.data();
  if (ran("test1NewAccount")) say(!!made && made.role === "SPECIALIST" && !!made.tosAcceptedAtMillis && !!made.phone, `the account made on the phone (${made ? `${made.role}, ${made.fullName}` : "none"})`);
  process.exit(bad ? 1 : 0);
})();
