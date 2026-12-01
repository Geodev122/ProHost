// December 2026 Instagram video ad kit: one parameterised timeline for 4 concepts x 3 formats x 2 languages.
//   kit.html?v=1..4&lang=en|ar&fmt=reel|post|story
// Scene times match the narration slots in scripts/marketing/kit_en.json / kit_ar.json (same ids: k<v>_<fmt>).
// Deterministic: everything is driven by window.render(t) from engine.js; window.EVENTS is the sound cue sheet for mix.py.
const Q = new URLSearchParams(location.search);
const V = ["1", "2", "3", "4"].includes(Q.get("v")) ? Q.get("v") : "1";
const LANG = Q.get("lang") === "ar" ? "ar" : "en";
const FMT = ["reel", "post", "story"].includes(Q.get("fmt")) ? Q.get("fmt") : "reel";
const AR = LANG === "ar", TALL = FMT !== "post";
const LEN = { reel: 24, post: 18, story: 14 }[FMT];
document.documentElement.classList.add(LANG, TALL ? "tall" : "post", FMT);
document.documentElement.lang = LANG;
document.body.dir = AR ? "rtl" : "ltr";
const DIR = AR ? -1 : 1;
window.KIT = { v: V, lang: LANG, fmt: FMT, length: LEN };

Object.assign(ICONS, {
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  bed: "M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z",
  moon: "M12.34 2.02C6.59 1.82 2 6.42 2 12c0 5.52 4.48 10 10 10 3.71 0 6.93-2.02 8.66-5.02-7.51-.25-12.09-8.43-8.32-14.96z",
  hospital: "M19 3H5c-1.1 0-1.99.9-1.99 2L3 19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-1 11h-4v4h-4v-4H6v-4h4V6h4v4h4v4z",
  work: "M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z",
  up: "M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z",
  search: "M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  addbox: "M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z",
  couch: "M21 10c-1.1 0-2 .9-2 2v3H5v-3c0-1.1-.9-2-2-2s-2 .9-2 2v5c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2v-5c0-1.1-.9-2-2-2zm-3-5H6c-1.1 0-2 .9-2 2v2.15c1.16.41 2 1.51 2 2.82V14h12v-2.03c0-1.3.84-2.4 2-2.82V7c0-1.1-.9-2-2-2z",
  key: "M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z",
  door: "M14 6v15H3v-2h2V3h9v1h5v15h2v2h-4V6h-3zm-4 5v2h2v-2h-2z",
  camera: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z",
  seat: "M4 18v3h3v-3h10v3h3v-6H4zm15-8h3v3h-3zM2 10h3v3H2zm15 3H7V5c0-1.1.9-2 2-2h6c1.1 0 2 .9 2 2v8z",
  bell: "M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z",
  lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
  down: "M20 12l-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8 8-8z",
  close: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
});
const APPLE = `<svg viewBox="0 0 24 24"><path fill="#fff" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>`;

// ---------- words (English | Lebanese Arabic). *…* = orange; | = line break ----------
const S = {
  link_rd: ["pro-host.tech/<b>reddecember</b>", "pro-host.tech/<b>reddecember</b>"],
  link_get: ["pro-host.tech/<b>get</b>", "pro-host.tech/<b>get</b>"],
  tap: ["Tap the link", "كبوس عالرابط"],
  bio: ["Link in bio", "الرابط بالبايو"],
  gp1: ["GET IT ON", "احصل عليه من"], as1: ["Download on the", "حمّله من"],
  rd_rib: ["RED DECEMBER", "ديسمبر الأحمر"],
  rd_big: ["First year of|Premium *free*", "أوّل سنة|Premium *ببلاش*"],
  rd_code: ["CODE", "الكود"],
  rd_until: ["Until <b>31 Dec</b> · new hosts", "لغاية <b>31 كانون الأوّل</b> · لأصحاب المساحات الجدد"],
  rd_fine: ["1 listing, yearly plan · renews yearly unless cancelled", "مساحة وحدة، اشتراك سنوي · بيتجدّد كل سنة إلا إذا لغيتو"],
  rd_mini: ["Hosts: first year of Premium free · code <b>REDDECEMBER</b>", "لأصحاب المساحات: أوّل سنة Premium ببلاش · <b>REDDECEMBER</b>"],
  days: [["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], ["تنين", "تلاتا", "أربعا", "خميس", "جمعة", "سبت", "أحد"]],
  rows: [["AM", "PM", "Eve"], ["صبح", "ضهر", "مسا"]],
  week: ["This week", "هالجمعة"],
  income: ["Income", "الدخل"], inc_flat: ["Empty hours", "ساعات فاضية"], inc_up: ["Bookings coming in", "الحجوزات عم تفوت"],
  req_new: ["New request", "طلب جديد"], now: ["now", "هلّق"],
  decline: ["Decline", "رفض"], accept: ["Accept", "قبول"], accepted: ["Accepted", "انقبل"],
  locked: ["Slot locked · no double booking", "الموعد تسكّر · بلا حجز مزدوج"],
  // K1
  k1_bg: ["EMPTY · EMPTY · EMPTY · ", "فاضي · فاضي · فاضي · "],
  k1_hook: ["Your room is empty *most of the week.*", "غرفتك فاضية *أغلب الجمعة.*"],
  k1_loss: ["Every empty hour is *income you never see.*", "كل ساعة فاضية *دخل عم يروح عليك.*"],
  k1_book: ["On ProHost, professionals book it *by the hour, shift, day or month.*", "عَ ProHost، الـ professionals بيحجزوها *بالساعة، بالـ shift، باليوم أو بالشهر.*"],
  k1_story: ["List it on ProHost. *Professionals book its empty hours.*", "حطّها عَ ProHost. *الـ professionals بيحجزوا ساعاتها الفاضية.*"],
  k1_cells: [["2 h", "Shift", "Day", "Month"], ["ساعتين", "Shift", "يوم", "شهر"]],
  k1_ctrl: ["You set the price. *You accept the requests.*", "إنت بتحطّ السعر. *إنت بتقبل الطلبات.*"],
  k1_req: ["Your room · Tue · 4–7 pm", "غرفتك · تلاتا · 4–7 مسا"],
  k1_chips: [["Your prices", "One inbox", "No commission"], ["أسعارك إنت", "Inbox واحد", "بلا عمولة"]],
  // K2
  k2_bg: ["1 MONTH · 1 MONTH · 1 MONTH · ", "شهر كامل · شهر كامل · شهر كامل · "],
  k2_hook: ["Paying a whole month *for a room you use 6 hours a week?*", "عم تدفع شهر كامل *عَ غرفة بتستعملها 6 ساعات بالجمعة؟*"],
  k2_pay: ["You pay for", "عم تدفع عَ"], k2_month: ["the whole month", "الشهر كلّه"],
  k2_leg: [["Paid", "Used"], ["مدفوع", "مستعمل"]],
  k2_stamp: ["1 MONTH", "شهر كامل"],
  k2_only: ["Only the *hours you need.*", "بس *الساعات اللي بدّك ياها.*"],
  k2_slot: ["Tue · 4–7 pm", "تلاتا · 4–7 مسا"],
  k2_map: ["Find a room *on the map.*", "لاقي غرفة *عالـ map.*"],
  k2_live: ["Live availability", "التوفّر مباشر"], k2_free: ["Free to search", "البحث ببلاش"],
  k2_search: ["Search rooms", "دوّر عَ غرفة"],
  k2_pins: [["Clinic", "Therapy room", "Studio", "Meeting room", "Coworking desk"], ["عيادة", "غرفة علاج", "Studio", "غرفة اجتماعات", "مكتب coworking"]],
  k2_req: ["Pick your hours. *Send a request.*", "نقّي ساعاتك. *بعات request.*"],
  k2_mapreq_post: ["Find a room, pick your hours, *send a request.*", "لاقي غرفة، نقّي ساعاتك، *وبعات request.*"],
  k2_mapreq_story: ["On ProHost, book *only the hours you need.*", "عَ ProHost، احجز *بس الساعات اللي بدّك ياها.*"],
  k2_sheet: ["Therapy room", "غرفة علاج"], k2_pick: ["Pick a day and hours", "نقّي النهار والساعات"],
  k2_slots: [["9–12", "12–4", "4–7 pm"], ["9–12", "12–4", "4–7 مسا"]],
  k2_send: ["Send request", "بعات request"], k2_sent: ["Request sent", "انبعت الطلب"],
  k2_wa: ["Accepted · chat on WhatsApp", "انقبل · احكي عَ WhatsApp"],
  k2_end: ["Free for *professionals.*", "ببلاش *للـ professionals.*"],
  k2_end_sub: ["Search and book for free. Download ProHost.", "دوّر واحجز ببلاش. نزّل ProHost."],
  // K3
  k3_bg: ["BY THE HOUR · BY THE HOUR · ", "بالساعة · بالساعة · بالساعة · "],
  k3_hook1: ["Hotels rent rooms *by the night.*", "الفنادق بتأجّر الغرف *بالليلة.*"],
  k3_hook2: ["What if work rooms rented *by the hour?*", "وإذا غرف الشغل تتأجّر *بالساعة؟*"],
  k3_nights: [["1 night", "2 nights", "3 nights"], ["ليلة", "ليلتين", "3 ليالي"]],
  k3_hours: [["1 h", "2 h", "3 h"], ["ساعة", "ساعتين", "3 ساعات"]],
  k3_that: ["That's *ProHost.*", "هيدا هوّي *ProHost.*"],
  k3_that_sub: ["Work rooms by the hour, the shift, the day or the month.", "غرف شغل بالساعة، بالـ shift، باليوم أو بالشهر."],
  k3_how: ["How it works", "كيف بيشتغل"],
  k3_s: [[["Owners list a room", "Their prices, by the hour, shift, day or month"], ["Professionals find it on the map", "Live availability, free to search"], ["Request, accept, work.", "Then talk on WhatsApp"]],
         [["صاحب المساحة بيعرض غرفة", "بأسعارو، بالساعة، بالـ shift، باليوم أو بالشهر"], ["الـ professionals بيلاقوها عالـ map", "التوفّر مباشر، والبحث ببلاش"], ["Request، قبول، وشغل.", "وبتحكوا عَ WhatsApp"]]],
  k3_mini: [["List", "Find", "Book"], ["اعرض", "لاقي", "احجز"]],
  k3_q1: ["Have a space? *List it.*", "عندك مساحة؟ *اعرضها.*"],
  k3_q2: ["Need one? *Book it.*", "بدّك وحدة؟ *احجزها.*"],
  k3_end: ["Download *ProHost*", "نزّل *ProHost*"],
  k3_end_sub: ["For space owners and professionals.", "لأصحاب المساحات وللـ professionals."],
  // K4
  k4_bg: ["2 WINNERS · 2 WINNERS · ", "رابحين · رابحين · رابحين · "],
  k4_hook: ["This clinic earns *while its owner is at home.*", "هالعيادة عم تجيب مصاري *وصاحبها قاعد بالبيت.*"],
  k4_clinic: ["Clinic", "العيادة"], k4_clinic_sub: ["Listed on ProHost", "معروضة عَ ProHost"],
  k4_bk: [["Booked · Tue 4–7 pm", "Booked · Thu 2–6 pm"], ["محجوزة · تلاتا 4–7 مسا", "محجوزة · خميس 2–6 بعد الضهر"]],
  k4_home: ["Owner · at home", "صاحبها · بالبيت"],
  k4_split: ["Empty afternoons… *a therapist who needs them.*", "بعد ضهر فاضي… *و therapist بحاجتو.*"],
  k4_owner: ["Owner", "صاحب العيادة"], k4_owner_c: ["Empty afternoons", "بعد الضهر فاضي"],
  k4_ther: ["Therapist", "Therapist"], k4_ther_c: ["Needs afternoons", "بدّو بعد الضهر"],
  k4_days: [["Mon", "Tue", "Wed", "Thu", "Fri"], ["تنين", "تلاتا", "أربعا", "خميس", "جمعة"]],
  k4_connect: ["ProHost *connects them.*", "ProHost *بيجمعهن.*"],
  k4_sc_post: ["ProHost matches its empty afternoons *with a therapist who needs them.*", "ProHost بيوصّل وقتها الفاضي *لـ therapist بحاجتو.*"],
  k4_sc_story: ["ProHost fills its empty hours *with professionals who need them.*", "ProHost بيعبّي ساعاتها الفاضية *بـ professionals بحاجتها.*"],
  k4_req: ["Tue–Thu · afternoons", "تلاتا–خميس · بعد الضهر"],
  k4_win: [["Owner *earns.*", "Therapist *works.*", "No one pays for *empty hours.*"], ["صاحب المكان *بيربح.*", "الـ therapist *بيشتغل.*", "وما حدا بيدفع *عالفاضي.*"]],
  k4_hosts: ["Hosts", "لأصحاب المساحات"], k4_hosts_t: ["First year of Premium free", "أوّل سنة Premium ببلاش"],
  k4_hosts_i: ["Code <span class='ltr'>REDDECEMBER</span> · until 31 Dec", "الكود <span class='ltr'>REDDECEMBER</span> · لغاية 31 كانون الأوّل"],
  k4_pros: ["Professionals", "للـ professionals"], k4_pros_t: ["Free to search and book", "البحث والحجز ببلاش"],
  k4_pros_i: ["By the hour, shift, day or month", "بالساعة، بالـ shift، باليوم أو بالشهر"],
};
const T = (k) => S[k][AR ? 1 : 0];

// ---------- helpers ----------
const STAGE = document.getElementById("stage");
const EVENTS = [];
const ev = (t, k, major = false) => EVENTS.push({ t: Math.round(t * 1000) / 1000, k, major });
const ic = (n, s = 44, c = "currentColor") => icon(n, s, c);
function W(str) {  // words → spans; *…* orange; | line break
  // keep a clitic or a number with the next word: "الـ professionals", "عَ ProHost", "و therapist", "6 hours"
  str = str.replace(/ـ /g, "ـ\u00a0").replace(/(^| |\*)(عَ|و) /g, "$1$2\u00a0").replace(/(\d) /g, "$1\u00a0");
  let on = false; const out = [];
  for (const tok of str.split(/(\*|\|)/)) {
    if (tok === "*") { on = !on; continue; }
    if (tok === "|") { out.push("<br>"); continue; }
    for (const w of tok.split(/ +/).filter(Boolean)) out.push(`<span class="w${on ? " o" : ""}">${w}</span>`);
  }
  return out.join(" ").replace(/ <br> /g, "<br>");
}
let SID = 0;
function scene(t0, t1, html, extra = "") {
  const el = document.createElement("div");
  el.className = "scene " + extra; el.id = "s" + (++SID); el.innerHTML = html; STAGE.appendChild(el);
  const id = "#" + el.id;
  A(id, t0, 0.001, (e) => ({ opacity: e >= 1 ? 1 : 0 }), "lin");
  if (t1 < LEN - 0.01) A(id, t1 - 0.3, 0.3, (e) => ({ opacity: 1 - e, transform: `translateY(${-46 * e}px) scale(${1 - 0.02 * e})` }), "in");
  return id;
}
function wordsIn(sel, s, big = false, st = 0.065) {
  A(sel + " .w", s, big ? 0.62 : 0.5, (e, i, p) => ({
    opacity: Math.min(1, p * 3), transform: `translateY(${lerp(big ? 80 : 46, 0, e)}px) scale(${lerp(big ? 1.4 : 1.12, 1, e)})`,
    filter: `blur(${Math.max(0, (big ? 14 : 8) * (1 - p * 2.4))}px)` }), "out5", st);
}
// headline in the top band; hook = big type with a punch on the orange words
function headline([t0, t1], key, hook = false, cls = "") {
  const long = hook && T(key).replace(/\*/g, "").length > 46 && FMT === "post";
  const id = scene(t0, t1, `<div class="hlbox ${cls}"><div class="${hook ? "hook" : "hl"}${long ? " long" : ""}">${W(T(key))}</div></div>`);
  wordsIn(id, t0 + 0.06, hook, hook ? 0.07 : 0.05);
  if (hook) {
    const n = T(key).split("*")[0].split(/\s+/).filter(Boolean).length;
    A(`${id} .w.o`, t0 + 0.06 + n * 0.07 + 0.55, 0.5, (e) => ({ transform: `scale(${1 + 0.07 * Math.sin(e * Math.PI)})` }), "lin", 0.03);
    ev(t0 + 0.08, "impact", true);
  } else ev(t0 + 0.06, "pop");
  if (t0 > 0.1) ev(t0, "whoosh", true);
  return id;
}
function pos(el) {  // layout position (transform-free) of an element's centre, in page pixels
  let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
  while (el) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
  return [x, y];
}
function tap(scope, sel, t) {  // a fingertip moves in, presses, leaves
  const f = document.createElement("div"); f.className = "finger";
  document.querySelector(scope).appendChild(f);
  let p = null; const at = () => p || (p = pos(document.querySelector(sel)));
  tracks.push({ el: f, start: t - 0.55, dur: 0.5, ease: "inOut", i: 0, fn: (e) => { const [x, y] = at();
    return { opacity: Math.min(1, e * 2.5), left: `${lerp(x + 150 * DIR, x, e)}px`, top: `${lerp(y + 240, y, e)}px`, transform: "scale(1)" }; } });
  tracks.push({ el: f, start: t, dur: 0.2, ease: "out", i: 0, fn: (e) => { const [x, y] = at();
    return { left: `${x}px`, top: `${y}px`, opacity: 1, transform: `scale(${1 - 0.28 * Math.sin(e * Math.PI)})` }; } });
  tracks.push({ el: f, start: t + 0.32, dur: 0.35, ease: "in", i: 0, fn: (e) => { const [x, y] = at();
    return { left: `${x + 40 * DIR * e}px`, top: `${y + 60 * e}px`, opacity: 1 - e }; } });
  const r = document.querySelector(sel).querySelector(".ripple");
  if (r) tracks.push({ el: r, start: t + 0.05, dur: 0.5, ease: "out", i: 0, fn: (e) => ({ opacity: 0.7 * (1 - e), left: "50%", top: "50%", transform: `scale(${lerp(0.2, 4, e)})` }) });
  ev(t, "tap");
}
const logo = () => `<div class="logopill"><img class="mark" src="assets/mark.png" alt=""><img class="word" src="assets/logo-wordmark.png" alt=""></div>`;
const badges = () => `<div class="badges"><div class="badge">${PLAY_SVG}<div><div class="t1">${T("gp1")}</div><div class="t2">Google Play</div></div></div>` +
  `<div class="badge">${APPLE}<div><div class="t1">${T("as1")}</div><div class="t2">App Store</div></div></div></div>`;
const ticket = () => `<div class="ticket"><div class="rib">${T("rd_rib")}</div><div class="big">${W(T("rd_big")).replace(/class="w o"/g, 'class="w g"')}</div>` +
  `<div class="code"><span class="l">${T("rd_code")}</span><span class="c">REDDECEMBER</span></div><div class="until">${T("rd_until")}</div></div>`;
const spark = () => `<svg viewBox="0 0 600 120" width="540" height="108"><path class="flat" d="M6 104 L594 104" stroke="#c3cddc" stroke-width="9" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>` +
  `<path class="upl" d="M6 104 C 70 102, 110 92, 160 86 S 250 74, 300 62 S 390 52, 440 38 S 530 22, 586 14" stroke="#fd631d" stroke-width="10" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>` +
  `<circle class="dot" cx="586" cy="14" r="13" fill="#fd631d" opacity="0"/></svg>`;
function drawSpark(id, s, d) {
  A(`${id} .upl`, s, d, (e) => ({ strokeDashoffset: 1 - e }), "inOut");
  A(`${id} .dot`, s + d - 0.1, 0.3, (e) => ({ opacity: e }));
  const dot = document.querySelector(`${id} .dot`);
  L((t) => { if (t > s + d) dot.setAttribute("r", 13 + 5 * Math.abs(Math.sin((t - s - d) * 4))); });
}
const reqCard = (body) => `<div class="card req"><div class="hd"><div class="bell">${ic("bell", 46)}</div><b>${T("req_new")}</b><i>${T("now")}</i></div>` +
  `<div class="bd">${body}</div><div class="btns"><div class="btn ghost">${T("decline")}</div><div class="btn go acc">${T("accept")}` +
  `<div class="ok">${ic("check", 44, "#fff")}${T("accepted")}</div><div class="ripple"></div></div></div>` +
  `<div class="lock">${ic("lock", 34)}${T("locked")}</div></div>`;
function reqAnim(id, s, tapT) {  // card in, bell shake, accept tap, accepted + slot locked
  A(`${id} .req`, s, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(120, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back");
  A(`${id} .bell`, s + 0.35, 0.7, (e) => ({ transform: `rotate(${Math.sin(e * Math.PI * 6) * 16 * (1 - e)}deg)` }), "lin");
  ev(s + 0.3, "notify", true);
  tap(id, `${id} .acc`, tapT);
  A(`${id} .acc .ok`, tapT + 0.1, 0.3, (e) => ({ opacity: e }));
  A(`${id} .lock`, tapT + 0.4, 0.45, (e) => ({ opacity: e, transform: `translateY(${lerp(16, 0, e)}px)` }));
  ev(tapT + 0.12, "success", true);
}

// end cards -------------------------------------------------------------------------------------------------
function endCard(t0, main, link, opts = {}) {
  const story = FMT === "story";
  let html;
  if (story) {
    html = `<div class="stTop">${logo()}<div class="col main" style="width:100%;gap:26px">${main}</div>${badges()}` +
      `<div class="tap"><span>${T("tap")}</span><span class="tapArrow">${ic("down", 66, "#fd631d")}</span></div></div>` +
      `<div class="stLink"><span class="link">${link}</span></div>`;
  } else {
    html = `<div class="full">${logo()}<div class="col main" style="width:100%;gap:${TALL ? 30 : 22}px">${main}</div>${badges()}` +
      `<div class="col" style="gap:6px"><div class="bio">${T("bio")}</div><div class="link">${link}</div></div>${opts.fine ? `<div class="fine">${T("rd_fine")}</div>` : ""}</div>`;
  }
  const id = scene(t0, LEN, html);
  ev(t0, "whoosh", true);
  A(`${id} .logopill`, t0 + 0.05, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back");
  A(`${id} .main > *`, t0 + 0.25, 0.7, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(70, 0, e)}px) scale(${lerp(0.85, 1, e)})` }), "back", 0.22);
  ev(t0 + 0.3, "impact", true);
  A(`${id} .badge`, t0 + 1.0, 0.55, (e) => ({ opacity: e, transform: `translateY(${lerp(50, 0, e)}px)` }), "out", 0.12);
  A(`${id} .link, ${id} .bio, ${id} .fine`, t0 + 1.3, 0.5, (e) => ({ opacity: e }), "out", 0.1);
  ev(t0 + 1.0, "pop");
  if (story) {
    A(`${id} .tap`, t0 + 1.4, 0.5, (e) => ({ opacity: e, transform: `translateY(${lerp(30, 0, e)}px)` }));
    const arr = document.querySelector(`${id} .tapArrow`);
    L((t) => { if (t > t0 + 1.4) arr.style.transform = `translateY(${12 * Math.abs(Math.sin((t - t0) * 4))}px)`; });
    ev(t0 + 1.45, "pop");
  }
  // gentle "breathing" of the ticket / code
  const code = document.querySelector(`${id} .code`);
  if (code) L((t) => { if (t > t0 + 1.2) code.style.transform = `scale(${1 + 0.03 * Math.sin((t - t0) * 3.2)})`; });
  return id;
}
const rdMain = () => ticket();
function bgWord(txt) { document.getElementById("bgword").textContent = txt.repeat(3); }

// ---------- K1: the empty room (hosts) ----------
function K1() {
  const P = { reel: { hook: [0, 3.6], loss: [3.6, 7.6], book: [7.6, 13.6], ctrl: [13.6, 18.2], end: 18.2 },
              post: { hook: [0, 3.5], book: [3.5, 8.6], ctrl: [8.6, 12.0], end: 12.0 },
              story: { hook: [0, 3.6], book: [3.6, 7.8], end: 7.8 } }[FMT];
  bgWord(T("k1_bg"));
  headline(P.hook, "k1_hook", true);
  if (P.loss) headline(P.loss, "k1_loss");
  headline(P.book, FMT === "story" ? "k1_story" : "k1_book");
  const days = T("days"), rows = T("rows"), lab = T("k1_cells");
  const bk = { "1_0": ["h", lab[0]], "0_2": ["s", lab[1]], "0_4": ["d", lab[2]], "1_4": ["d", ""], "2_4": ["d", ""],
               "2_0": ["m", lab[3]], "2_1": ["m", ""], "2_2": ["m", ""], "2_3": ["m", ""] };
  let cells = "";
  for (let r = 0; r < 3; r++) {
    cells += `<div class="rh">${rows[r]}</div>`;
    for (let d = 0; d < 7; d++) {
      const b = bk[`${r}_${d}`];
      cells += `<div class="cell ${b ? "bk k" + b[0] : "fr"}"><div class="e"></div><div class="x">${ic("close", 40, "#b7c2d4")}</div>` +
        `<div class="f${b && b[0] === "m" ? " m" : ""}"></div>${b && b[1] ? `<div class="lb">${b[1]}</div>` : ""}</div>`;
    }
  }
  const g0 = P.hook[0], b0 = P.book[0];
  const id = scene(g0, P.book[1], `<div class="vis"><div class="card week"><div class="top"><div class="ttl"><span class="clk" style="display:inline-grid">${ic("clock", 46, "#001f4e")}</span>${T("week")}</div>` +
    `<img src="assets/mark.png" alt="" style="height:46px"></div><div class="wg"><div></div>${days.map((d) => `<div class="dh">${d}</div>`).join("")}${cells}</div></div>` +
    `<div class="card inc"><div class="lbl"><b>${T("income")}</b><span class="sw"><i class="i1">${T("inc_flat")}</i><i class="i2 up" style="opacity:0">${T("inc_up")}</i></span></div>${spark()}</div></div>`);
  A(`${id} .week`, g0 + 0.3, 0.65, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(110, 0, e)}px)` }), "out5");
  A(`${id} .cell`, g0 + 0.5, 0.35, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back", 0.014);
  A(`${id} .inc`, g0 + 0.75, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(80, 0, e)}px)` }), "out5");
  A(`${id} .flat`, g0 + 0.95, 1.0, (e) => ({ strokeDashoffset: 1 - e }), "inOut");
  ev(g0 + 0.5, "tick"); ev(g0 + 0.75, "tick");
  const clk = document.querySelector(`${id} .clk`);
  if (P.loss) {  // time passes: every empty slot gets crossed out
    const l0 = P.loss[0];
    A(`${id} .cell.fr .x`, l0 + 0.55, 0.3, (e) => ({ opacity: Math.min(0.95, e * 1.5), transform: `scale(${lerp(1.8, 1, e)})` }), "out", 0.08);
    A(`${id} .cell.fr .x`, b0 + 0.1, 0.3, (e) => ({ opacity: 0.95 * (1 - e) }), "in");
    for (let i = 0; i < 12; i += 3) ev(l0 + 0.55 + i * 0.08, "tick");
    L((t) => { clk.style.transform = `rotate(${360 * 0.9 * Math.max(0, Math.min(t, b0) - l0)}deg)`; });
  }
  const k = FMT === "story" ? [1.0, 1.45, 1.9, 2.35] : [2.1, 2.8, 3.5, 4.3];
  const light = (sel, s, st) => {
    A(`${id} ${sel} .f`, s, 0.3, (e) => ({ opacity: e }), "out", st);
    A(`${id} ${sel}`, s, 0.5, (e) => ({ opacity: 1, transform: `scale(${1 + Math.sin(e * Math.PI) * 0.16})` }), "lin", st);
    A(`${id} ${sel} .lb`, s + 0.12, 0.45, (e) => ({ opacity: Math.min(1, e * 1.6), transform: `scale(${lerp(0.4, 1, e)})` }), "back", st);
    ev(s, "pop", true);
  };
  light(".kh", b0 + k[0], 0); light(".ks", b0 + k[1], 0); light(".kd", b0 + k[2], 0.1); light(".km", b0 + k[3], 0.09);
  drawSpark(id, b0 + k[0], k[3] - k[0] + 0.8);
  A(`${id} .flat`, b0 + k[0], 0.4, (e) => ({ opacity: 1 - e }));
  A(`${id} .i1`, b0 + k[0], 0.3, (e) => ({ opacity: 1 - e })); A(`${id} .i2`, b0 + k[0], 0.3, (e) => ({ opacity: e }));
  if (P.ctrl) {
    const [c0, c1] = P.ctrl;
    headline(P.ctrl, "k1_ctrl");
    const ch = T("k1_chips"), ci = ["tag", "inbox", "verified"];
    const cid = scene(c0, c1, `<div class="vis">${reqCard(T("k1_req"))}<div class="row" style="margin-top:34px;justify-content:center">` +
      ch.map((c, i) => `<span class="chip w1 cc">${ic(ci[i], 38, "#fd631d")}${c}</span>`).join("") + `</div></div>`);
    reqAnim(cid, c0 + 0.35, c0 + 1.75);
    A(`${cid} .cc`, c0 + 2.35, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back", 0.15);
    [0, 1, 2].forEach((i) => ev(c0 + 2.35 + i * 0.15, "pop"));
  }
  endCard(P.end, rdMain(), T("link_rd"), { fine: true });
}

// ---------- K2: why pay a whole month? (professionals) ----------
function phone(inner) { return `<div class="phone"><div class="scr">${inner}</div><div class="notch"></div></div>`; }
function mapHTML(withPins = true) {
  let h = `<div class="map"><div class="water" style="left:-60px;top:560px;width:230px;height:260px;border-radius:0 140px 0 0"></div>` +
    `<div class="park" style="left:250px;top:190px;width:180px;height:120px"></div><div class="park" style="left:30px;top:380px;width:110px;height:90px"></div>`;
  for (const [x, y, w, hh] of [[20, 180, 120, 70], [170, 180, 60, 120], [270, 330, 140, 80], [170, 330, 80, 150], [20, 490, 130, 50], [270, 430, 150, 110], [180, 560, 90, 90], [300, 580, 120, 120], [190, 680, 230, 60]])
    h += `<div class="blk" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px"></div>`;
  h += `<div class="rd" style="left:0;right:0;top:155px;height:16px"></div><div class="rd" style="left:0;right:0;top:310px;height:14px"></div>` +
    `<div class="rd big" style="left:0;right:0;top:545px;height:22px"></div><div class="rd" style="left:150px;top:0;bottom:0;width:16px"></div>` +
    `<div class="rd big" style="left:250px;top:0;bottom:0;width:20px"></div><div class="rd" style="left:0;right:0;top:660px;height:14px"></div>`;
  h += `<div class="me" style="left:236px;top:470px"></div></div>`;
  h += `<div class="search">${ic("search", 34, "#5d6c86")}<span>${T("k2_search")}</span></div>`;
  if (withPins) {
    const pins = [[118, 290, "hospital", 0], [330, 380, "couch", 1], [140, 520, "camera", 0], [320, 620, "groups", 1], [110, 700, "seat", 0]];
    const names = T("k2_pins");
    pins.forEach(([x, y, n, l], i) => { h += `<div class="pin${l ? " lft" : ""}" style="left:${x}px;top:${y}px"><div class="dr"></div><div class="pi">${ic(n, 34, "#fff")}</div><div class="pl">${names[i]}</div></div>`; });
  }
  return h;
}
function sheetHTML(pre) {
  const d = T("days"), sl = T("k2_slots");
  return `<div class="sheet"><div class="grab"></div><div class="st">${ic("couch", 38, "#fd631d")}${T("k2_sheet")}</div><div class="ss">${T("k2_pick")}</div>` +
    `<div class="days">${d.map((x, i) => `<div class="day${i === 1 ? " tue" : ""}">${x}<div class="on">${x}</div></div>`).join("")}</div>` +
    `<div class="slots">${sl.map((x, i) => `<div class="slot${i === 0 ? " na" : ""}${i === 2 ? " pm" : ""}">${x}${i ? `<div class="on">${x}</div>` : ""}</div>`).join("")}</div>` +
    `<div class="sbtn">${T("k2_send")}<div class="ripple"></div></div></div>` +
    `<div class="toast">${ic("check", 40, "#fff")}${T("k2_sent")}</div><div class="wa"><div class="wd">${ic("chat", 30, "#fff")}</div>${T("k2_wa")}</div>`;
}
function pinsIn(id, s, st) {
  A(`${id} .pin`, s, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(-60, 0, e)}px) scale(${lerp(0.4, 1, e)})` }), "back", st);
  for (let i = 0; i < 5; i++) ev(s + i * st, "pop");
  const me = document.querySelector(`${id} .me`);
  L((t) => { const k = (t * 1.2) % 1; me.style.boxShadow = `0 0 0 ${k * 40}px rgba(43,123,255,${0.35 * (1 - k)})`; });
}
function sheetAnim(id, s, taps) {  // taps: [tueT, slotT] or null (preselected); send tap follows
  A(`${id} .sheet`, s, 0.6, (e) => ({ transform: `translateY(${lerp(600, 0, e)}px)` }), "out5");
  ev(s, "whoosh");
  let sendT;
  if (taps) {
    tap(id, `${id} .day.tue`, taps[0]); A(`${id} .day.tue .on`, taps[0] + 0.08, 0.2, (e) => ({ opacity: e }));
    tap(id, `${id} .slot.pm`, taps[1]); A(`${id} .slot.pm .on`, taps[1] + 0.08, 0.2, (e) => ({ opacity: e }));
    sendT = taps[1] + 0.75;
  } else {
    A(`${id} .day.tue .on, ${id} .slot.pm .on`, s + 0.5, 0.3, (e) => ({ opacity: e }), "out", 0.25);
    ev(s + 0.5, "tick"); ev(s + 0.75, "tick");
    sendT = s + 1.35;
  }
  tap(id, `${id} .sbtn`, sendT);
  A(`${id} .toast`, sendT + 0.2, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(-90, 0, e)}px)` }), "back");
  ev(sendT + 0.22, "success", true);
  return sendT;
}
function K2() {
  const P = { reel: { hook: [0, 4.0], stamp: [4.0, 7.2], map: [7.2, 12.4], req: [12.4, 17.6], end: 17.6 },
              post: { hook: [0, 4.0], stamp: [4.0, 7.0], mapreq: [7.0, 12.0], end: 12.0 },
              story: { hook: [0, 4.0], mapreq: [4.0, 8.2], end: 8.2 } }[FMT];
  bgWord(T("k2_bg"));
  const [h0, h1] = P.hook;
  headline(P.hook, "k2_hook", true);
  let cells = "";
  for (let i = 0; i < 35; i++) cells += `<div class="mc${i % 7 === 1 && i < 28 ? " used" : ""}"><div class="u"></div></div>`;
  const leg = T("k2_leg");
  const hid = scene(h0, h1, `<div class="vis"><div class="card month"><div style="font-weight:600;font-size:32px;color:var(--muted)">${T("k2_pay")}</div>` +
    `<div style="font-weight:800;font-size:58px;letter-spacing:${AR ? 0 : -1.5}px;line-height:1.15;color:var(--ink)">${T("k2_month")}</div><div class="mg">${cells}</div>` +
    `<div class="legend"><span><s style="background:var(--navy2)"></s>${leg[0]}</span><span><s style="background:var(--orange)"></s>${leg[1]}</span></div></div></div>`);
  A(`${hid} .month`, h0 + 0.35, 0.65, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(110, 0, e)}px)` }), "out5");
  A(`${hid} .mc`, h0 + 0.5, 0.3, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.4, 1, e)})` }), "back", 0.012);
  A(`${hid} .mc.used .u`, h0 + 1.6, 0.35, (e) => ({ opacity: e, transform: `scaleY(${e})`, transformOrigin: "50% 100%" }), "out", 0.14);
  A(`${hid} .legend`, h0 + 1.4, 0.5, (e) => ({ opacity: e }));
  for (let i = 0; i < 4; i++) ev(h0 + 1.6 + i * 0.14, "tick");
  if (P.stamp) {
    const [s0, s1] = P.stamp;
    const sid = scene(s0, s1, `<div class="hlbox center" style="align-items:center"><div class="stamp">${T("k2_stamp")}<div class="strike"></div></div></div>` +
      `<div class="vis"><div class="hl">${W(T("k2_only"))}</div><div style="margin-top:50px" class="hours">${Array.from({ length: 12 }, (_, i) => `<div class="hr${i >= 8 && i <= 10 ? " pk" : ""}"><div class="on"></div></div>`).join("")}</div>` +
      `<div class="hlabels">${Array.from({ length: 12 }, (_, i) => `<span>${i % 2 ? "" : [8, 10, 12, 2, 4, 6][i / 2]}</span>`).join("")}</div>` +
      `<div class="row" style="margin-top:30px;justify-content:center"><span class="chip or slotchip">${ic("clock", 40, "#fff")}${T("k2_slot")}</span></div></div>`);
    ev(s0, "whoosh", true);
    A(`${sid} .stamp`, s0 + 0.12, 0.45, (e) => ({ opacity: Math.min(1, e * 3), transform: `scale(${lerp(2.4, 1, e)}) rotate(${lerp(-18, -7, e)}deg)` }), "out5");
    ev(s0 + 0.4, "impact", true);
    A(`${sid} .strike`, s0 + 0.85, 0.35, (e) => ({ transform: `scaleX(${e})` }), "out");
    ev(s0 + 0.85, "whoosh");
    A(`${sid} .stamp`, s0 + 1.25, 0.4, (e) => ({ opacity: lerp(1, 0.7, e), transform: `scale(${lerp(1, 0.86, e)}) rotate(-7deg)` }));
    wordsIn(sid + " .vis", s0 + 1.0, false, 0.05);
    A(`${sid} .hr`, s0 + 1.2, 0.3, (e) => ({ opacity: e, transform: `scaleY(${lerp(0.3, 1, e)})` }), "out", 0.03);
    A(`${sid} .hr.pk .on`, s0 + 1.6, 0.25, (e) => ({ opacity: e }), "out", 0.12);
    A(`${sid} .hr.pk`, s0 + 1.6, 0.4, (e) => ({ transform: `scaleY(${1 + 0.15 * Math.sin(e * Math.PI)})` }), "lin", 0.12);
    A(`${sid} .hlabels`, s0 + 1.3, 0.4, (e) => ({ opacity: e }));
    A(`${sid} .slotchip`, s0 + 2.0, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back");
    for (let i = 0; i < 3; i++) ev(s0 + 1.6 + i * 0.12, "tick"); ev(s0 + 2.0, "pop");
  }
  const chipsHTML = `<div class="row lv" style="margin-top:30px"><span class="chip w1">${`<span style="width:20px;height:20px;border-radius:50%;background:#1fb46a;display:inline-block"></span>`}${T("k2_live")}</span><span class="chip">${ic("search", 36, "#fff")}${T("k2_free")}</span></div>`;
  if (P.map) {
    const [m0, m1] = P.map;
    const mid = scene(m0, m1, `<div class="hlbox"><div class="hl">${W(T("k2_map"))}</div>${chipsHTML}</div><div class="vis">${phone(mapHTML())}</div>`);
    ev(m0, "whoosh", true);
    wordsIn(mid + " .hlbox", m0 + 0.06);
    A(`${mid} .lv .chip`, m0 + 0.6, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.6, 1, e)})` }), "back", 0.15);
    A(`${mid} .phone`, m0 + 0.15, 0.7, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(200, 0, e)}px)` }), "out5");
    pinsIn(mid, m0 + 1.0, 0.55);
  }
  if (P.req) {
    const [r0, r1] = P.req;
    const rid = scene(r0, r1, `<div class="hlbox"><div class="hl">${W(T("k2_req"))}</div></div><div class="vis">${phone(mapHTML() + sheetHTML())}</div>`);
    ev(r0, "whoosh", true);
    wordsIn(rid + " .hlbox", r0 + 0.06);
    const sendT = sheetAnim(rid, r0 + 0.2, [r0 + 1.25, r0 + 1.95]);
    A(`${rid} .toast`, sendT + 1.0, 0.3, (e) => ({ opacity: 1 - e, transform: `translateY(${lerp(0, -40, e)}px)` }), "in");
    A(`${rid} .wa`, sendT + 1.05, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(-60, 0, e)}px)` }), "back");
    ev(sendT + 1.05, "notify");
  }
  if (P.mapreq) {
    const [q0, q1] = P.mapreq;
    const qid = scene(q0, q1, `<div class="hlbox"><div class="hl">${W(T(FMT === "post" ? "k2_mapreq_post" : "k2_mapreq_story"))}</div></div><div class="vis">${phone(mapHTML() + sheetHTML())}</div>`);
    ev(q0, "whoosh", true);
    wordsIn(qid + " .hlbox", q0 + 0.06);
    A(`${qid} .phone`, q0 + 0.1, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(200, 0, e)}px)` }), "out5");
    pinsIn(qid, q0 + 0.5, 0.18);
    const sendT = sheetAnim(qid, q0 + 1.55, null);
    if (FMT === "post") {
      A(`${qid} .toast`, sendT + 0.9, 0.3, (e) => ({ opacity: 1 - e, transform: `translateY(${lerp(0, -40, e)}px)` }), "in");
      A(`${qid} .wa`, sendT + 0.95, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(-60, 0, e)}px)` }), "back"); ev(sendT + 0.95, "notify");
    }
  }
  const pins = T("k2_pins");
  endCard(P.end, `<div class="hook" style="text-align:center;font-size:${TALL ? 104 : 88}px">${W(T("k2_end"))}</div><div class="sub" style="text-align:center">${T("k2_end_sub")}</div>` +
    (FMT === "story" ? "" : `<div class="row" style="justify-content:center;gap:12px">${pins.slice(0, 4).map((p, i) => `<span class="chip" style="font-size:28px;padding:10px 22px">${ic(["hospital", "couch", "camera", "groups"][i], 32, "#fd631d")}${p}</span>`).join("")}</div>`),
    T("link_get"));
}

// ---------- K3: hotels rent by the night… (both) ----------
function K3() {
  const P = { reel: { hook: [0, 4.6], that: [4.6, 6.6], steps: [6.6, 15.6], both: [15.6, 19.4], end: 19.4 },
              post: { hook: [0, 4.6], that: [4.6, 6.4], steps: [6.4, 12.4], end: 12.4 },
              story: { hook: [0, 4.6], that: [4.6, 8.6], end: 8.6 } }[FMT];
  bgWord(T("k3_bg"));
  const [h0, h1] = P.hook, hs = h0 + 2.2;
  headline([h0, hs], "k3_hook1", true);
  headline([hs, h1], "k3_hook2", true);
  const n = T("k3_nights"), hh = T("k3_hours");
  const hid = scene(h0, h1, `<div class="vis"><div class="col" style="gap:${TALL ? 50 : 36}px;padding-top:${TALL ? 30 : 10}px">` +
    `<div class="bigic"><div class="i1">${ic("bed", 160, "#fff")}</div><div class="i2">${ic("clock", 170, "#fd631d")}</div>` +
    `<div class="moon" style="position:absolute;left:auto;top:-10px;width:90px;height:90px;inset:auto">${ic("moon", 80, "#ffc857")}</div></div>` +
    `<div class="sw" style="justify-items:center"><div class="row p1">${n.map((x) => `<span class="chip">${ic("moon", 34, "#ffc857")}${x}</span>`).join("")}</div>` +
    `<div class="row p2">${hh.map((x) => `<span class="chip or">${ic("clock", 34, "#fff")}${x}</span>`).join("")}</div></div>` +
    `<div class="row rooms" style="gap:22px">${["hospital", "work", "camera", "groups"].map((x) => `<span class="ic" style="width:110px;height:110px;border-radius:32px;background:#fff">${ic(x, 62, "#001f4e")}</span>`).join("")}</div></div></div>`);
  A(`${hid} .bigic`, h0 + 0.3, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.3, 1, e)})` }), "back");
  ev(h0 + 0.35, "pop");
  const moon = document.querySelector(`${hid} .moon`);
  L((t) => { const a = t * 1.6; moon.style.transform = `translate(${Math.cos(a) * 150 + 105}px, ${Math.sin(a) * 40 + 110}px)`; moon.style.opacity = t < hs ? 1 : Math.max(0, 1 - (t - hs) / 0.3); });
  A(`${hid} .i1`, hs - 0.05, 0.4, (e) => ({ opacity: 1 - e, transform: `rotate(${lerp(0, -90 * DIR, e)}deg) scale(${lerp(1, 0.4, e)})` }), "in");
  A(`${hid} .i2`, hs + 0.1, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `rotate(${lerp(120 * DIR, 0, e)}deg) scale(${lerp(0.4, 1, e)})` }), "back");
  A(`${hid} .p1 .chip`, h0 + 0.7, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back", 0.12);
  A(`${hid} .p1 .chip`, hs - 0.1, 0.3, (e) => ({ opacity: 1 - e, transform: `translateY(${-30 * e}px)` }), "in", 0.05);
  A(`${hid} .p2 .chip`, hs + 0.3, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back", 0.12);
  A(`${hid} .rooms .ic`, hs + 0.9, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(50, 0, e)}px)` }), "back", 0.1);
  [0, 1, 2].forEach((i) => { ev(h0 + 0.7 + i * 0.12, "tick"); ev(hs + 0.3 + i * 0.12, "tick"); });
  ev(hs, "whoosh", true);
  // That's ProHost
  const [t0, t1] = P.that, story = FMT === "story";
  const mini = T("k3_mini"), mi = ["addbox", "pin", "check"];
  const tid = scene(t0, t1, `<div class="full"><div class="bigic" style="width:${TALL ? 330 : 260}px;height:${TALL ? 330 : 260}px;background:#fff;border:none">` +
    `<div class="burst">${Array.from({ length: 12 }, (_, i) => `<i style="transform:rotate(${i * 30}deg)"></i>`).join("")}</div>` +
    `<img src="assets/mark.png" alt="" style="width:${TALL ? 230 : 180}px;position:relative"></div>` +
    `<div class="hook" style="text-align:center">${W(T("k3_that"))}</div><div class="sub tsub" style="text-align:center;max-width:860px">${T("k3_that_sub")}</div>` +
    (story ? `<div class="row msteps" style="justify-content:center;gap:16px">${mini.map((m, i) => `<span class="chip w1">${ic(mi[i], 36, "#fd631d")}${m}</span>`).join(`<span class="arr" style="display:inline-grid"><span style="display:inline-grid;transform:rotate(${AR ? 90 : -90}deg)">${ic("down", 40, "#fd631d")}</span></span>`)}</div>` : "") + `</div>`);
  ev(t0, "whoosh", true);
  A(`${tid} .bigic`, t0 + 0.05, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.2, 1, e)}) rotate(${lerp(-30, 0, e)}deg)` }), "back");
  A(`${tid} .burst i`, t0 + 0.3, 0.6, (e, i) => ({ opacity: Math.sin(e * Math.PI), transform: `rotate(${i * 30}deg) translateY(${lerp(0, -80, e)}px)` }), "out");
  ev(t0 + 0.25, "impact", true);
  wordsIn(tid + " .hook", t0 + 0.3, true, 0.08);
  A(`${tid} .tsub`, t0 + 0.8, 0.5, (e) => ({ opacity: e, transform: `translateY(${lerp(30, 0, e)}px)` }));
  if (story) { A(`${tid} .msteps > *`, t0 + 1.9, 0.4, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back", 0.18); [0, 1, 2].forEach((i) => ev(t0 + 1.9 + i * 0.36, "pop")); }
  if (P.steps) {
    const [s0, s1] = P.steps, st = T("k3_s"), si = ["addbox", "pin", "check"];
    const gap = (s1 - s0) / 3;
    const sid = scene(s0, s1, `<div class="full" style="align-items:stretch;gap:${TALL ? 30 : 22}px"><div class="eyebrow">${T("k3_how")}</div>` +
      st.map((x, i) => `<div class="card step"><div class="n">${i + 1}</div><div class="si">${ic(si[i], 64)}</div><div><b>${x[0]}</b><i>${x[1]}</i></div></div>`).join("") + `</div>`);
    ev(s0, "whoosh", true);
    A(`${sid} .eyebrow`, s0 + 0.05, 0.4, (e) => ({ opacity: e }));
    for (let i = 0; i < 3; i++) {
      const at = s0 + 0.15 + i * gap;
      A(`${sid} .step:nth-of-type(${i + 1})`, at, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-160 * DIR, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back");
      A(`${sid} .step:nth-of-type(${i + 1}) .si`, at + 0.35, 0.6, (e) => ({ transform: `scale(${1 + 0.2 * Math.sin(e * Math.PI)}) rotate(${8 * Math.sin(e * Math.PI * 2)}deg)` }), "lin");
      ev(at, "pop", true);
    }
  }
  const qa = (i) => `<div class="card qa"><span class="ic">${ic(i ? "search" : "addbox", 70, "#fff")}</span><div class="t">${W(T(i ? "k3_q2" : "k3_q1")).replace(/class="w o"/g, 'class="w o"')}</div></div>`;
  if (P.both) {
    const [q0, q1] = P.both;
    const qid = scene(q0, q1, `<div class="full" style="align-items:stretch;gap:40px">${qa(0)}${qa(1)}</div>`);
    ev(q0, "whoosh", true);
    A(`${qid} .qa`, q0 + 0.15, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(90, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back", 1.35);
    ev(q0 + 0.15, "pop", true); ev(q0 + 1.5, "pop", true);
  }
  const qaSmall = FMT === "reel" ? "" : `<div class="col qs" style="gap:18px;width:100%">${qa(0)}${qa(1)}</div>`;
  const id = endCard(P.end, (FMT === "reel" ? `<div class="hook" style="text-align:center">${W(T("k3_end"))}</div><div class="sub" style="text-align:center">${T("k3_end_sub")}</div>` : qaSmall) +
    `<div class="minibar">${ic("star", 34, "#ffc857")}<span>${T("rd_mini")}</span></div>`, T("link_get"));
  if (FMT !== "reel") document.querySelectorAll(`${id} .qa`).forEach((q) => { q.style.padding = "22px 30px"; q.querySelector(".t").style.fontSize = (AR ? 50 : 54) + "px"; q.querySelector(".ic").style.cssText += ";width:96px;height:96px"; });
}

// ---------- K4: one room, two winners (both) ----------
function K4() {
  const P = { reel: { hook: [0, 3.6], split: [3.6, 8.6], connect: [8.6, 13.6], win: [13.6, 18.4], end: 18.4 },
              post: { hook: [0, 3.6], sc: [3.6, 8.0], win: [8.0, 12.4], end: 12.4 },
              story: { hook: [0, 3.6], sc: [3.6, 8.0], end: 8.0 } }[FMT];
  bgWord(T("k4_bg"));
  const [h0, h1] = P.hook;
  headline(P.hook, "k4_hook", true);
  const bkl = T("k4_bk");
  const hid = scene(h0, h1, `<div class="vis"><div class="card clinic" style="padding:34px 38px"><div class="hd"><span class="ic" style="width:116px;height:116px;border-radius:34px;background:var(--orange-c)">${ic("hospital", 70, "#fd631d")}</span>` +
    `<div><b>${T("k4_clinic")}</b><i>${T("k4_clinic_sub")}</i></div></div>${bkl.map((b) => `<div class="bkt"><span class="ck">${ic("check", 32, "#fff")}</span>${b}</div>`).join("")}` +
    `<div class="inc" style="margin-top:14px;padding:0;box-shadow:none"><div class="lbl"><b>${T("income")}</b><i class="up">${ic("up", 30, "#1fb46a")}</i></div>${spark()}</div></div>` +
    `<div class="card homec" style="${AR ? "left" : "right"}:-10px;top:${TALL ? 600 : 590}px"><span class="ic">${ic("home", 50)}</span>${T("k4_home")}${ic("moon", 40, "#ffc857")}</div></div>`);
  A(`${hid} .clinic`, h0 + 0.3, 0.65, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(110, 0, e)}px)` }), "out5");
  A(`${hid} .bkt`, h0 + 0.95, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-80 * DIR, 0, e)}px) scale(${lerp(0.8, 1, e)})` }), "back", 0.55);
  ev(h0 + 0.95, "notify", true); ev(h0 + 1.5, "notify");
  drawSpark(hid, h0 + 1.0, 1.5);
  A(`${hid} .homec`, h0 + 1.8, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `rotate(${lerp(10, -3, e) * DIR}deg) scale(${lerp(0.6, 1, e)})` }), "back");
  ev(h0 + 1.8, "pop");
  // panes (split + connect, or the combined scene)
  const days = T("k4_days");
  const mini = (who) => `<div class="mini">${days.map((d) => `<div class="dh">${d}</div>`).join("")}` +
    days.map(() => `<div class="c${who === "o" ? " bk" : ""}"></div>`).join("") + days.map((d, i) => `<div class="c pmc${who === "t" ? " need" : ""}${i >= 1 && i <= 3 ? " sel" : ""}"><div class="f"></div></div>`).join("") + `</div>`;
  const pane = (who) => `<div class="card pane p${who}"><div class="pic" style="background:${who === "o" ? "#e6edf7" : "var(--orange-c)"}">${ic(who === "o" ? "key" : "couch", 68, who === "o" ? "#001f4e" : "#fd631d")}</div>` +
    `<b>${T(who === "o" ? "k4_owner" : "k4_ther")}</b><i style="color:${who === "o" ? "var(--muted)" : "var(--orange)"}">${T(who === "o" ? "k4_owner_c" : "k4_ther_c")}</i>${mini(who)}</div>`;
  const panes = `<div class="panes" style="gap:150px">${pane("o")}${pane("t")}<div class="nodewrap" style="left:50%;top:210px"><div class="ring"></div><div class="ring"></div>` +
    `<div class="node" style="width:124px;height:124px;margin:-62px 0 0 -62px"><img src="assets/mark.png" alt="" style="width:86px"></div></div>` +
    `<div class="beam b1" style="position:absolute;top:205px;height:10px;left:calc(50% - 75px);width:75px;transform-origin:0 50%"></div>` +
    `<div class="beam b2" style="position:absolute;top:205px;height:10px;left:50%;width:75px;transform-origin:100% 50%"></div></div>`;
  const combined = !!P.sc;
  const [p0, p1] = combined ? P.sc : [P.split[0], P.connect[1]];
  if (combined) headline(P.sc, FMT === "post" ? "k4_sc_post" : "k4_sc_story");
  else { headline(P.split, "k4_split"); headline(P.connect, "k4_connect"); }
  const pid = scene(p0, p1, `<div class="vis">${panes}<div style="margin-top:30px" class="rqw">${reqCard(T("k4_req"))}</div></div>`);
  const tOwner = combined ? p0 + 0.2 : p0 + 0.3, tTher = combined ? p0 + 0.45 : p0 + 1.9;
  A(`${pid} .po`, tOwner, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-200 * DIR, 0, e)}px)` }), "back");
  A(`${pid} .pt`, tTher, 0.6, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(200 * DIR, 0, e)}px)` }), "back");
  ev(tOwner, "pop", true); ev(tTher, "pop", true);
  A(`${pid} .po .pmc`, tOwner + 0.7, 0.4, (e) => ({ transform: `scale(${1 + 0.15 * Math.sin(e * Math.PI)})` }), "lin", 0.06);
  A(`${pid} .pt .pmc`, tTher + 0.6, 0.4, (e) => ({ transform: `scale(${1 + 0.18 * Math.sin(e * Math.PI)})` }), "lin", 0.06);
  const c0 = combined ? p0 + 1.2 : P.connect[0] + 0.3;
  A(`${pid} .b1, ${pid} .b2`, c0, 0.5, (e) => ({ transform: `scaleX(${e})` }), "out");
  A(`${pid} .node`, c0 + 0.35, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.2, 1, e)})` }), "back");
  ev(c0, "whoosh"); ev(c0 + 0.4, "impact", true);
  const rings = document.querySelectorAll(`${pid} .ring`);
  L((t) => { rings.forEach((r, i) => { const k = ((t - c0 - 0.5 + i * 0.6) % 1.2) / 1.2; const on = t > c0 + 0.5; r.style.opacity = on ? 0.8 * (1 - k) : 0; r.style.transform = `scale(${1 + k * 0.9})`; }); });
  const rq = combined ? p0 + 1.75 : P.connect[0] + 1.3;
  const tapT = combined ? p0 + 2.75 : P.connect[0] + 2.6;
  reqAnim(pid, rq, tapT);
  A(`${pid} .sel .f`, tapT + 0.35, 0.3, (e) => ({ opacity: e }), "out", 0.1);
  for (let i = 0; i < 3; i++) ev(tapT + 0.35 + i * 0.2, "tick");
  if (P.win) {
    const [w0, w1] = P.win, wl = T("k4_win"), wi = ["up", "work", "close"];
    const gap = Math.min(1.25, (w1 - w0 - 1.2) / 2);
    const wid = scene(w0, w1, `<div class="full" style="align-items:stretch;gap:${TALL ? 60 : 44}px">` + wl.map((x, i) => `<div class="win"><span class="ic">${ic(wi[i], 70, "#fd631d")}</span><div class="hl wl${i}">${W(x)}</div></div>`).join("") + `</div>`);
    ev(w0, "whoosh", true);
    for (let i = 0; i < 3; i++) {
      A(`${wid} .win:nth-child(${i + 1}) .ic`, w0 + 0.15 + i * gap, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.3, 1, e)}) rotate(${lerp(-40, 0, e)}deg)` }), "back");
      wordsIn(`${wid} .wl${i}`, w0 + 0.25 + i * gap, false, 0.06);
      ev(w0 + 0.15 + i * gap, "pop", true);
    }
  }
  const duo = `<div class="duo"><div class="card red"><span class="ic">${ic("key", 50)}</span><b>${T("k4_hosts")}</b><div class="t">${T("k4_hosts_t")}</div><i>${T("k4_hosts_i")}</i></div>` +
    `<div class="card"><span class="ic">${ic("search", 50)}</span><b>${T("k4_pros")}</b><div class="t">${T("k4_pros_t")}</div><i>${T("k4_pros_i")}</i></div></div>`;
  endCard(P.end, duo, T("link_get"));
}

({ 1: K1, 2: K2, 3: K3, 4: K4 })[V]();
window.EVENTS = EVENTS.sort((a, b) => a.t - b.t);

// background motion (slow, continuous)
const dots = document.getElementById("dots"), o1 = document.getElementById("orb1"), o2 = document.getElementById("orb2"), bw = document.getElementById("bgword");
const H = TALL ? 1920 : 1350;
L((t) => {
  dots.style.transform = `translate(${(t * 14) % 36}px, ${(t * 9) % 36}px)`;
  o1.style.transform = `translate(${560 + 220 * Math.sin(t * 0.33)}px, ${120 + 160 * Math.cos(t * 0.27)}px)`;
  o2.style.transform = `translate(${-260 + 170 * Math.cos(t * 0.23)}px, ${H - 640 + 120 * Math.sin(t * 0.31)}px)`;
  bw.style.transform = `translate(${-(t * 70) * DIR - (AR ? 2600 : 0)}px, -50%)`;
  bw.style.top = `${TALL ? 1730 : 1250}px`;
});
