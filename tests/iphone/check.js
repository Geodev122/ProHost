// After the iPhone pages test: what the phone did must be on the (local) server. node tests/iphone/check.js en|ar [the test that ran]
// Also after tests/android/records.py, with PLATFORM=android.
const path = require("path");
const fns = path.join(__dirname, "../../functions");
const { initializeApp } = require(path.join(fns, "node_modules/firebase-admin/lib/app"));
const { getFirestore } = require(path.join(fns, "node_modules/firebase-admin/lib/firestore"));
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
initializeApp({ projectId: "demo-prohost" });
const db = getFirestore();
const lang = process.argv[2], part = process.argv[3];
const platform = process.env.PLATFORM || "ios";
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
  // The app's own record (AppHealth): what this part used is in it, and the page an admin opens shows it.
  const token = [{ alg: "none" }, { role: "ADMIN", sub: "admin", user_id: "admin", aud: "demo-prohost", iss: "https://securetoken.google.com/demo-prohost",
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }].map((p) => Buffer.from(JSON.stringify(p)).toString("base64url")).join(".") + ".";
  const reply = await fetch("http://127.0.0.1:5001/demo-prohost/europe-west1/adminAppHealth", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ data: { days: 7, build: "debug" } }),
  });
  const page = (await reply.json()).result ?? { functions: [], failures: [], issues: [] };
  if (process.env.PAGES) require("fs").writeFileSync(path.join(process.env.PAGES, "health-page.json"), JSON.stringify(page, null, 1));
  const phone = page.failures.filter((f) => f.platform === platform);
  for (const f of phone) console.log(`     ${lang}: recorded ${f.op} ${f.code} ${f.detail} (${f.screen}) x${f.n}, ${f.device}, ${platform} ${f.os}, ${f.app}, ${f.lang}`);
  console.log(`     ${lang}: recorded as worked: ${page.functions.filter((f) => f.ok).map((f) => `${f.op} ${f.ok}`).join(", ") || "nothing"}`);
  if (ran("test7Records")) {
    const has = (op, code) => phone.some((f) => f.op === op && f.code === code);
    say(has("booking_accept", "PERMISSION_DENIED"), "the accept that the server refused is in the record");
    say(phone.some((f) => f.op === "crash" && f.code === "ILLEGALSTATEEXCEPTION"), "the crash in the shared code is in the record, by its kind");
    say(has("crash", platform === "ios" ? "APP_CRASH" : "NATIVE_CRASH"), "a crash outside it is in the record too");
    const crashes = phone.filter((f) => f.op === "crash").reduce((n, f) => n + f.n, 0);
    say(crashes === 2, `each crash is counted once (${crashes} for 2)`);
    const other = phone.filter((f) => !["crash", "booking_accept", "session_restore"].includes(f.op)).map((f) => `${f.op} ${f.code}`);
    say(!other.length, `nothing else is reported as failed (${other.join(", ") || "nothing"})`);
    const signIn = page.functions.find((f) => f.op === "sign_in") ?? {};
    say(signIn.user >= 1 && signIn.ok >= 1, `a wrong password is the person's own, then it worked (${signIn.user}, ${signIn.ok})`);
    say(!/phone\.test|Rima|Hamra|Sam Host|ريما|الحمرا|سامي|96170/.test(JSON.stringify(page)), "nobody's name, email, number or place is in it");
  }
  process.exit(bad ? 1 : 0);
})();
