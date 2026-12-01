// December 2026 Instagram video ad kit v2: one template, 4 concepts x 3 sets (reel / post / story) x 2 languages, all 9:16.
//   kit.html?v=1..4&lang=en|ar&fmt=reel|post|story
// The timeline follows the narration: kit_timing.js (written by kit.py from marketing/audio/voiceovers-kit-*/report.json) gives
// each line's real start/end; scene i runs from just before line i to just before line i+1, the last one to the end of the track.
// Deterministic: window.render(t) from engine.js; window.EVENTS is the sound cue sheet for mix.py. No URL is drawn anywhere.
const Q = new URLSearchParams(location.search);
const V = ["1", "2", "3", "4"].includes(Q.get("v")) ? Q.get("v") : "1";
const LANG = Q.get("lang") === "ar" ? "ar" : "en";
const FMT = ["reel", "post", "story"].includes(Q.get("fmt")) ? Q.get("fmt") : "reel";
const AR = LANG === "ar", STORY = FMT === "story";
const ID = `k${V}_${FMT}`;
document.documentElement.classList.add(LANG, FMT);
document.documentElement.lang = LANG;
document.body.dir = AR ? "rtl" : "ltr";
const DIR = AR ? -1 : 1;
const NLINES = { k1_reel: 5, k1_post: 4, k1_story: 3, k2_reel: 5, k2_post: 4, k2_story: 3, k3_reel: 8, k3_post: 4, k3_story: 4, k4_reel: 6, k4_post: 4, k4_story: 3 };
const TMG = ((window.KIT_TIMING || {})[LANG] || {})[ID];
let LINES, LEN;
if (TMG && TMG.lines.length === NLINES[ID]) { LINES = TMG.lines; LEN = TMG.length; }
else {  // preview before the narration exists: 3.2 s per line
  LINES = []; let t = 0.3;
  for (let i = 0; i < NLINES[ID]; i++) { LINES.push([t, t + 3.2]); t += 3.62; }
  LEN = t - 0.42 + 1.2;
}
window.KIT = { v: V, lang: LANG, fmt: FMT, length: LEN, timed: !!TMG };
// window of line i (or lines i..j): t0/t1 scene bounds, s/e speech bounds, at(f) = a moment f of the way through the speech
function win(i, j = i) {
  const t0 = i === 0 ? 0 : LINES[i][0] - 0.15, t1 = j + 1 < LINES.length ? LINES[j + 1][0] - 0.15 : LEN;
  const s = LINES[i][0], e = LINES[j][1];
  return { t0, t1, s, e, d: e - s, at: (f) => s + f * (e - s) };
}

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
  camera: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z",
  bell: "M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z",
  lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
  down: "M20 12l-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8 8-8z",
  close: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
  link: "M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z",
  person: "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
});
const APPLE = `<svg viewBox="0 0 24 24"><path fill="#fff" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>`;

// ---------- on-screen words (English | Lebanese Arabic, normal spelling). *…* = orange; | = line break ----------
const S = {
  tap: ["Tap the link", "كبوس عالرابط"], bio: ["Link in bio", "الرابط بالبايو"],
  gp1: ["GET IT ON", "احصل عليه من"], as1: ["Download on the", "حمّله من"],
  rd_rib: ["RED DECEMBER", "ديسمبر الأحمر"],
  rd_big: ["First year of|Premium *free*", "أوّل سنة|Premium *ببلاش*"],
  rd_code: ["CODE", "الكود"],
  rd_until: ["Until <b>31 Dec</b> · new hosts", "لغاية <b>31 كانون الأوّل</b> · لأصحاب المساحات الجداد"],
  rd_fine: ["1 listing, yearly plan · renews yearly unless cancelled", "مساحة وحدة، اشتراك سنوي · بيتجدّد كل سنة إلا إذا لغيتو"],
  rd_mini: ["Hosts: first year of Premium free · code <b>REDDECEMBER</b>", "لأصحاب المساحات: أوّل سنة Premium ببلاش · <b>REDDECEMBER</b>"],
  days: [["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], ["تنين", "تلاتا", "أربعا", "خميس", "جمعة", "سبت", "أحد"]],
  rows: [["AM", "PM", "Eve"], ["صبح", "ضهر", "مسا"]],
  week: ["This week", "هالجمعة"],
  income: ["Income", "الدخل"], inc_flat: ["Empty hours", "ساعات فاضية"], inc_up: ["Bookings coming in", "الحجوزات عم تفوت"],
  req_new: ["New request", "طلب جديد"], now: ["now", "هلّق"],
  decline: ["Decline", "رفض"], accept: ["Accept", "قبول"], accepted: ["Accepted", "انقبل"],
  locked: ["Slot locked · no double booking", "الموعد تسكّر · ما في حجز مرّتين"],
  // K1
  k1_bg: ["EMPTY · EMPTY · EMPTY · ", "فاضي · فاضي · فاضي · "],
  k1_hook: ["Your office is empty *most of the week.*", "مكتبك فاضي *أغلب الجمعة.*"],
  k1_loss: ["Every empty hour is *income you never see.*", "كل ساعة فاضية *مصاري عم تروح عليك.*"],
  k1_book: ["On ProHost, professionals book it *by the hour, shift, day or month.*", "عَ ProHost بيحجزوه دكاترة ومعالجين ومدرّبين *بالساعة، بالشيفت، باليوم أو بالشهر.*"],
  k1_story: ["List it on ProHost. *Professionals book its empty hours.*", "حطّو عَ ProHost، *والدكاترة والمعالجين بيحجزوا الوقت الفاضي.*"],
  k1_cells: [["2 h", "Shift", "Day", "Month"], ["ساعتين", "شيفت", "يوم", "شهر"]],
  k1_ctrl: ["You set the price. *You accept the requests.*", "إنت بتحطّ السعر. *وإنت بتقبل الطلبات.*"],
  k1_req: ["Your office · Tue · 4–7 pm", "مكتبك · التلاتا · 4–7 المسا"],
  k1_tiles: [[["Your prices", "By the hour, shift, day or month"], ["One inbox", "Every request in one place"], ["No commission", "On bookings"], ["No double booking", "Slots lock by themselves"]],
             [["أسعارك إنت", "بالساعة، بالشيفت، باليوم أو بالشهر"], ["كل الطلبات", "بمكان واحد"], ["بلا عمولة", "عالحجوزات"], ["ما في حجز مرّتين", "المواعيد بتتسكّر وحدها"]]],
  // K2
  k2_bg: ["1 MONTH · 1 MONTH · ", "شهر كامل · شهر كامل · "],
  k2_hook: ["Paying a whole month *for a workspace you use 6 hours a week?*", "عم تدفع شهر كامل *عَ مكتب بتستعملو 6 ساعات بالجمعة؟*"],
  k2_pay: ["You pay for", "عم تدفع عَ"], k2_month: ["the whole month", "الشهر كلّو"],
  k2_leg: [["Paid", "Used"], ["مدفوع", "مستعمل"]],
  k2_stamp: ["1 MONTH", "شهر كامل"],
  k2_only: ["Only the *hours you need.*", "بس *الساعات اللي بدّك ياها.*"],
  k2_slot: ["Tue · 4–7 pm", "التلاتا · 4–7 المسا"],
  k2_map: ["Find a space *on the map.*", "لاقي مساحتك *عالخريطة.*"],
  k2_live: ["Live availability", "شو فاضي هلّق"], k2_free: ["Free to search", "البحث ببلاش"],
  k2_search: ["Search workspaces", "دوّر عَ مكتب أو عيادة"],
  k2_pins: [["Clinic", "Therapy space", "Studio", "Meeting space", "Office"], ["عيادة", "عيادة نفسية", "استوديو", "قاعة اجتماعات", "مكتب"]],
  k2_req: ["Pick your hours. *Send a request.*", "نقّي ساعاتك. *وبعات طلب.*"],
  k2_mapreq_post: ["Find a space, pick your hours, *send a request.*", "لاقي مكان، نقّي ساعاتك، *وبعات طلب.*"],
  k2_mapreq_story: ["On ProHost, book *only what you need.*", "عَ ProHost، احجز *بس اللي بدّك ياه.*"],
  k2_sheet: ["Therapy space", "عيادة نفسية"], k2_pick: ["Pick a day and hours", "نقّي النهار والساعات"],
  k2_slots: [["9–12", "12–4", "4–7 pm"], ["9–12", "12–4", "4–7 المسا"]],
  k2_send: ["Send request", "بعات الطلب"], k2_sent: ["Request sent", "انبعت الطلب"],
  k2_wa: ["Accepted · chat on WhatsApp", "انقبل · احكي عَ WhatsApp"],
  k2_end: ["Free for *professionals.*", "البحث والحجز *ببلاش.*"],
  k2_end_sub: ["Search and book for free. Download ProHost.", "نزّل ProHost ودوّر عَ مكانك."],
  // K3
  k3_bg: ["BY THE HOUR · BY THE HOUR · ", "بالساعة · بالساعة · بالساعة · "],
  k3_hook1: ["Hotels rent *by the night.*", "الفنادق بتأجّر *بالليلة.*"],
  k3_hook2: ["What if offices and clinics rented *by the hour?*", "وإذا المكاتب والعيادات صارت تتأجّر *بالساعة؟*"],
  k3_nights: [["1 night", "2 nights", "3 nights"], ["ليلة", "ليلتين", "3 ليالي"]],
  k3_hours: [["1 h", "2 h", "3 h"], ["ساعة", "ساعتين", "3 ساعات"]],
  k3_that: ["That's *ProHost.*", "هيدا هوّي *ProHost.*"],
  k3_that_sub: ["Offices, clinics and studios by the hour, the shift, the day or the month.", "مكاتب، عيادات واستوديوهات بالساعة، بالشيفت، باليوم أو بالشهر."],
  k3_how: ["How it works", "كيف بيمشي الحال"],
  k3_s: [[["Owners list a space", "With their own prices"], ["Professionals find it on the map", "Live availability, free to search"], ["Request, accept, work.", "Then talk on WhatsApp"]],
         [["صاحب المكان بيعرض مساحتو", "وبيحطّ أسعارو"], ["اللي بدّو مكان بيلاقيه عالخريطة", "وبيشوف شو فاضي هلّق"], ["طلب، قبول، وبلّش شغل.", "والحكي عَ WhatsApp"]]],
  k3_mini: [["By the hour", "Shift", "Day"], ["بالساعة", "شيفت", "يوم"]],
  k3_two: ["Two sides. *One app.*", "طرفين. *وتطبيق واحد.*"],
  k3_q1: ["Have a space? *List it.*", "عندك مساحة؟ *اعرضها.*"],
  k3_q2: ["Need one? *Book it.*", "بدّك وحدة؟ *احجزها.*"],
  k3_end: ["Download *ProHost*", "نزّل *ProHost*"],
  k3_end_sub: ["For space owners and professionals.", "لأصحاب المساحات وللي بدّن مكان."],
  // K4
  k4_bg: ["2 WINNERS · 2 WINNERS · ", "رابحين · رابحين · رابحين · "],
  k4_hook: ["This clinic earns *while its owner is at home.*", "هالعيادة عم تجيب مصاري *وصاحبها قاعد بالبيت.*"],
  k4_clinic: ["Clinic", "العيادة"], k4_clinic_sub: ["Listed on ProHost", "معروضة عَ ProHost"],
  k4_bk: [["Booked · Tue 4–7 pm", "Booked · Thu 2–6 pm"], ["محجوزة · التلاتا 4–7 المسا", "محجوزة · الخميس 2–6 بعد الضهر"]],
  k4_home: ["Owner · at home", "صاحبها · بالبيت"],
  k4_owner_hl: ["Its owner has *empty afternoons.*", "صاحبها عندو *بعد الضهر فاضي.*"],
  k4_ther_hl: ["A therapist *needs those afternoons.*", "ومعالج نفسي *بدّو هالوقت بالزبط.*"],
  k4_owner: ["Owner", "صاحب العيادة"], k4_owner_c: ["Empty afternoons", "بعد الضهر فاضي"],
  k4_ther: ["Therapist", "معالج نفسي"], k4_ther_c: ["Needs afternoons", "بدّو بعد الضهر"],
  k4_days: [["Mon", "Tue", "Wed", "Thu", "Fri"], ["تنين", "تلاتا", "أربعا", "خميس", "جمعة"]],
  k4_connect: ["ProHost *connects them.*", "ProHost *بيجمعهن.*"],
  k4_sc_post: ["ProHost matches its empty afternoons *with a therapist who needs them.*", "ProHost بيوصّل بعد الضهر الفاضي *لمعالج نفسي بحاجتو.*"],
  k4_sc_story: ["ProHost fills its empty hours *with professionals who need them.*", "ProHost بيعبّي الوقت الفاضي *بدكاترة ومعالجين بحاجتو.*"],
  k4_req: ["Tue–Thu · afternoons", "التلاتا–الخميس · بعد الضهر"],
  k4_win: [["Owner *earns.*", "Therapist *works.*", "No one pays for *empty hours.*"], ["صاحب المكان *بيربح.*", "المعالج *بيشتغل.*", "وما حدا بيدفع *عالفاضي.*"]],
  k4_hosts: ["Hosts", "لأصحاب المساحات"], k4_hosts_t: ["First year of Premium free", "أوّل سنة Premium ببلاش"],
  k4_hosts_i: ["Code <span class='ltr'>REDDECEMBER</span> · until 31 Dec", "الكود <span class='ltr'>REDDECEMBER</span> · لغاية 31 كانون الأوّل"],
  k4_pros: ["Professionals", "للي بدّن مكان"], k4_pros_t: ["Free to search and book", "البحث والحجز ببلاش"],
  k4_pros_i: ["By the hour, shift, day or month", "بالساعة، بالشيفت، باليوم أو بالشهر"],
};
const T = (k) => S[k][AR ? 1 : 0];

// ---------- helpers ----------
const STAGE = document.getElementById("stage");
const EVENTS = [];
const ev = (t, k, major = false) => EVENTS.push({ t: Math.round(t * 1000) / 1000, k, major });
const ic = (n, s = 44, c = "currentColor") => icon(n, s, c);
const popIn = (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` });
const riseIn = (dy) => (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(dy, 0, e)}px)` });
function W(str) {  // words → spans; *…* orange; | line break; a clitic or a number stays with the next word
  str = str.replace(/ـ /g, "ـ ").replace(/(^| |\*)(عَ|و) /g, "$1$2 ").replace(/(\d) /g, "$1 ");
  let on = false; const out = [];
  for (const tok of str.split(/(\*|\|)/)) {
    if (tok === "*") { on = !on; continue; }
    if (tok === "|") { out.push("<br>"); continue; }
    for (const w of tok.split(/ +/).filter(Boolean)) out.push(`<span class="w${on ? " o" : ""}">${w}</span>`);
  }
  return out.join(" ").replace(/ <br> /g, "<br>");
}
let SID = 0;
function scene(t0, t1, html) {
  const el = document.createElement("div");
  el.className = "scene"; el.id = "s" + (++SID); el.innerHTML = html; STAGE.appendChild(el);
  const id = "#" + el.id;
  A(id, t0, 0.001, (e) => ({ opacity: e >= 1 ? 1 : 0 }), "lin");
  if (t1 < LEN - 0.01) A(id, t1 - 0.28, 0.28, (e) => ({ opacity: 1 - e, transform: `translateY(${-46 * e}px) scale(${1 - 0.02 * e})` }), "in");
  if (t0 > 0.05) ev(t0 + 0.1, "whoosh", true);
  return id;
}
function wordsIn(sel, s, big = false, st = 0.06) {
  A(sel + " .w", s, big ? 0.6 : 0.48, (e, i, p) => ({
    opacity: Math.min(1, p * 3), transform: `translateY(${lerp(big ? 80 : 46, 0, e)}px) scale(${lerp(big ? 1.4 : 1.12, 1, e)})`,
    filter: `blur(${Math.max(0, (big ? 14 : 8) * (1 - p * 2.4))}px)` }), "out5", st);
}
function headline(w, key, hook = false) {  // headline in the upper third
  const txt = T(key), long = hook && txt.replace(/\*/g, "").length > 46;
  const id = scene(w.t0, w.t1, `<div class="hlbox"><div class="${hook ? "hook" : "hl"}${long ? " long" : ""}">${W(txt)}</div></div>`);
  const st = Math.min(hook ? 0.07 : 0.05, (w.d * 0.6) / Math.max(1, txt.split(/\s+/).length));
  wordsIn(id, Math.max(0.04, w.t0 + 0.04), hook, st);
  if (hook) {
    const n = txt.split("*")[0].split(/\s+/).filter(Boolean).length;
    A(`${id} .w.o`, w.t0 + 0.06 + n * st + 0.55, 0.5, (e) => ({ transform: `scale(${1 + 0.07 * Math.sin(e * Math.PI)})` }), "lin", 0.03);
    ev(w.t0 + 0.08, "impact", true);
  } else ev(w.t0 + 0.06, "pop");
  return id;
}
function relPos(el, box) {  // centre of el in box's coordinate space (layout only, no transforms)
  let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
  while (el && el !== box) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
  return [x, y];
}
function tap(boxSel, sel, t) {  // a fingertip moves in, presses, leaves (drawn inside boxSel)
  const box = document.querySelector(boxSel), f = document.createElement("div");
  f.className = "finger"; box.appendChild(f);
  let p = null; const at = () => p || (p = relPos(document.querySelector(sel), box));
  tracks.push({ el: f, start: t - 0.5, dur: 0.45, ease: "inOut", i: 0, fn: (e) => { const [x, y] = at();
    return { opacity: Math.min(1, e * 2.5), left: `${lerp(x + 140 * DIR, x, e)}px`, top: `${lerp(y + 220, y, e)}px`, transform: "scale(1)" }; } });
  tracks.push({ el: f, start: t, dur: 0.2, ease: "out", i: 0, fn: (e) => { const [x, y] = at();
    return { left: `${x}px`, top: `${y}px`, opacity: 1, transform: `scale(${1 - 0.28 * Math.sin(e * Math.PI)})` }; } });
  tracks.push({ el: f, start: t + 0.3, dur: 0.32, ease: "in", i: 0, fn: (e) => { const [x, y] = at();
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
const spark = () => `<svg viewBox="0 0 600 120" width="${AR ? 520 : 520}" height="104"><path class="flat" d="M6 104 L594 104" stroke="#c3cddc" stroke-width="9" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>` +
  `<path class="upl" d="M6 104 C 70 102, 110 92, 160 86 S 250 74, 300 62 S 390 52, 440 38 S 530 22, 586 14" stroke="#fd631d" stroke-width="10" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>` +
  `<circle class="dot" cx="586" cy="14" r="13" fill="#fd631d" opacity="0"/></svg>`;
function drawSpark(id, s, d) {
  A(`${id} .upl`, s, d, (e) => ({ strokeDashoffset: 1 - e }), "inOut");
  A(`${id} .dot`, s + d - 0.1, 0.3, (e) => ({ opacity: e }));
  const dot = document.querySelector(`${id} .dot`);
  L((t) => { if (t > s + d) dot.setAttribute("r", 13 + 5 * Math.abs(Math.sin((t - s - d) * 4))); });
}
const reqCard = (body) => `<div class="card req"><div class="hd"><div class="bell">${ic("bell", 54)}</div><b>${T("req_new")}</b><i>${T("now")}</i></div>` +
  `<div class="bd">${body}</div><div class="btns"><div class="btn ghost">${T("decline")}</div><div class="btn go acc">${T("accept")}` +
  `<div class="ok">${ic("check", 50, "#fff")}${T("accepted")}</div><div class="ripple"></div></div></div>` +
  `<div class="lock">${ic("lock", 38)}${T("locked")}</div></div>`;
function reqAnim(id, s, tapT) {  // card in, bell shake, accept tap, accepted + slot locked
  A(`${id} .req`, s, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(120, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back");
  A(`${id} .bell`, s + 0.3, 0.7, (e) => ({ transform: `rotate(${Math.sin(e * Math.PI * 6) * 16 * (1 - e)}deg)` }), "lin");
  ev(s + 0.25, "notify", true);
  tap(id, `${id} .acc`, tapT);
  A(`${id} .acc .ok`, tapT + 0.1, 0.3, (e) => ({ opacity: e }));
  A(`${id} .lock`, tapT + 0.35, 0.4, (e) => ({ opacity: e, transform: `translateY(${lerp(16, 0, e)}px)` }));
  ev(tapT + 0.12, "success", true);
}
function bgWord(txt) { document.getElementById("bgword").textContent = txt.repeat(3); }

// end card: logo, main block, badges, then "Link in bio" (reel/post) or "Tap the link" above the sticker band (story)
function endCard(w, main, opts = {}) {
  let html;
  if (STORY) {
    html = `<div class="stTop">${logo()}<div class="col main" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:26px">${main}</div>${badges()}` +
      `<div class="tap"><span>${T("tap")}</span><span class="tapArrow">${ic("down", 74, "#fd631d")}</span></div></div>`;
  } else {
    html = `<div class="full">${logo()}<div class="main" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:30px">${main}</div>${badges()}` +
      `<div class="bio">${ic("link", 50, "#fd631d")}<span>${T("bio")}</span></div>${opts.fine ? `<div class="fine">${T("rd_fine")}</div>` : ""}</div>`;
  }
  const id = scene(w.t0, LEN, html), t0 = w.t0;
  A(`${id} .logopill`, t0 + 0.05, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back");
  A(`${id} .main > *`, t0 + 0.2, 0.65, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(70, 0, e)}px) scale(${lerp(0.85, 1, e)})` }), "back", 0.2);
  ev(t0 + 0.25, "impact", true);
  const tb = Math.min(t0 + 1.0, w.at(0.45));
  A(`${id} .badge`, tb, 0.5, (e) => ({ opacity: e, transform: `translateY(${lerp(50, 0, e)}px)` }), "out", 0.12);
  ev(tb, "pop");
  const tl = Math.max(tb + 0.4, w.at(0.75));  // the call to action lands with its words
  A(`${id} .bio, ${id} .fine, ${id} .tap`, tl, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.7, 1, e)})` }), "back", 0.1);
  ev(tl, "pop", true);
  const arr = document.querySelector(`${id} .tapArrow`);
  if (arr) L((t) => { if (t > tl) arr.style.transform = `translateY(${14 * Math.abs(Math.sin((t - tl) * 4))}px)`; });
  const code = document.querySelector(`${id} .code`);
  if (code) L((t) => { if (t > t0 + 1.2) code.style.transform = `scale(${1 + 0.03 * Math.sin((t - t0) * 3.2)})`; });
  return id;
}

// ---------- K1: the empty office (hosts) ----------
function K1() {
  const n = LINES.length, ws = Array.from({ length: n }, (_, i) => win(i));
  const P = FMT === "reel" ? { hook: 0, loss: 1, book: 2, ctrl: 3, end: 4 } : FMT === "post" ? { hook: 0, book: 1, ctrl: 2, end: 3 } : { hook: 0, book: 1, end: 2 };
  bgWord(T("k1_bg"));
  headline(ws[P.hook], "k1_hook", true);
  if (P.loss !== undefined) headline(ws[P.loss], "k1_loss");
  headline(ws[P.book], STORY ? "k1_story" : "k1_book");
  const days = T("days"), rows = T("rows"), lab = T("k1_cells");
  const bk = { "1_0": ["h", lab[0]], "0_2": ["s", lab[1]], "0_4": ["d", lab[2]], "1_4": ["d", ""], "2_4": ["d", ""],
               "2_0": ["m", lab[3]], "2_1": ["m", ""], "2_2": ["m", ""], "2_3": ["m", ""] };
  let cells = "";
  for (let r = 0; r < 3; r++) {
    cells += `<div class="rh">${rows[r]}</div>`;
    for (let d = 0; d < 7; d++) {
      const b = bk[`${r}_${d}`];
      cells += `<div class="cell ${b ? "bk k" + b[0] : "fr"}"><div class="e"></div><div class="x">${ic("close", 46, "#b7c2d4")}</div>` +
        `<div class="f${b && b[0] === "m" ? " m" : ""}"></div>${b && b[1] ? `<div class="lb">${b[1]}</div>` : ""}</div>`;
    }
  }
  const g = win(P.hook, P.book), b = ws[P.book];
  const id = scene(g.t0, g.t1, `<div class="vis"><div class="card week"><div class="top"><div class="ttl"><span class="clk" style="display:inline-grid">${ic("clock", 52, "#001f4e")}</span>${T("week")}</div>` +
    `<img src="assets/mark.png" alt="" style="height:52px"></div><div class="wg"><div></div>${days.map((d) => `<div class="dh">${d}</div>`).join("")}${cells}</div></div>` +
    `<div class="card inc"><div class="lbl"><b>${T("income")}</b><span class="sw"><i class="i1">${T("inc_flat")}</i><i class="i2 up" style="opacity:0">${T("inc_up")}</i></span></div>${spark()}</div></div>`);
  A(`${id} .week`, 0.25, 0.6, riseIn(110), "out5");
  A(`${id} .cell`, 0.42, 0.32, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.5, 1, e)})` }), "back", 0.013);
  A(`${id} .inc`, 0.65, 0.55, riseIn(80), "out5");
  A(`${id} .flat`, 0.85, 0.9, (e) => ({ strokeDashoffset: 1 - e }), "inOut");
  ev(0.42, "tick"); ev(0.65, "tick");
  if (P.loss !== undefined) {  // time passes: every empty slot gets crossed out
    const l = ws[P.loss], clk = document.querySelector(`${id} .clk`);
    const st = (l.d * 0.75) / 12;
    A(`${id} .cell.fr .x`, l.s + 0.1, 0.28, (e) => ({ opacity: Math.min(0.95, e * 1.5), transform: `scale(${lerp(1.8, 1, e)})` }), "out", st);
    A(`${id} .cell.fr .x`, b.t0 + 0.1, 0.3, (e) => ({ opacity: 0.95 * (1 - e) }), "in");
    for (let i = 0; i < 12; i += 3) ev(l.s + 0.1 + i * st, "tick");
    L((t) => { clk.style.transform = `rotate(${360 * Math.max(0, Math.min(t, b.t0) - l.s)}deg)`; });
  }
  // the four ways to book light up with the words "hour / shift / day / month"
  const fr = STORY ? [0.4, 0.52, 0.64, 0.76] : AR ? [0.55, 0.67, 0.79, 0.9] : [0.47, 0.6, 0.73, 0.86];
  const k = fr.map((f) => b.at(f));
  const light = (sel, s, st) => {
    A(`${id} ${sel} .f`, s, 0.3, (e) => ({ opacity: e }), "out", st);
    A(`${id} ${sel}`, s, 0.5, (e) => ({ opacity: 1, transform: `scale(${1 + Math.sin(e * Math.PI) * 0.16})` }), "lin", st);
    A(`${id} ${sel} .lb`, s + 0.12, 0.45, (e) => ({ opacity: Math.min(1, e * 1.6), transform: `scale(${lerp(0.4, 1, e)})` }), "back", st);
    ev(s, "pop", true);
  };
  light(".kh", k[0], 0); light(".ks", k[1], 0); light(".kd", k[2], 0.08); light(".km", k[3], 0.07);
  drawSpark(id, k[0], Math.max(0.8, b.e - k[0]));
  A(`${id} .flat`, k[0], 0.4, (e) => ({ opacity: 1 - e }));
  A(`${id} .i1`, k[0], 0.3, (e) => ({ opacity: 1 - e })); A(`${id} .i2`, k[0], 0.3, (e) => ({ opacity: e }));
  if (P.ctrl !== undefined) {
    const c = ws[P.ctrl];
    headline(c, "k1_ctrl");
    const tl = T("k1_tiles"), ti = ["tag", "inbox", "verified", "lock"];
    const cid = scene(c.t0, c.t1, `<div class="vis">${reqCard(T("k1_req"))}<div class="tiles">` +
      tl.map((x, i) => `<div class="tile"><span class="ic">${ic(ti[i], 48, "#fff")}</span><b>${x[0]}</b><i>${x[1]}</i></div>`).join("") + `</div></div>`);
    const tapT = Math.max(c.s + 1.1, c.at(0.4));
    reqAnim(cid, c.t0 + 0.15, tapT);
    A(`${cid} .tile`, tapT + 0.3, 0.5, popIn, "back", Math.min(0.25, (c.e - tapT) / 5));
    [0, 1, 2, 3].forEach((i) => ev(tapT + 0.3 + i * Math.min(0.25, (c.e - tapT) / 5), "pop"));
  }
  endCard(ws[P.end], ticket(), { fine: !STORY });
}

// ---------- K2: why pay a whole month? (professionals) ----------
const phone = (inner) => `<div class="phonebox"><div class="phone"><div class="scr">${inner}</div><div class="notch"></div></div></div>`;
function mapHTML() {
  let h = `<div class="map"><div class="water" style="left:-60px;top:560px;width:230px;height:260px;border-radius:0 140px 0 0"></div>` +
    `<div class="park" style="left:250px;top:190px;width:180px;height:120px"></div><div class="park" style="left:30px;top:380px;width:110px;height:90px"></div>`;
  for (const [x, y, w, hh] of [[20, 180, 120, 70], [170, 180, 60, 120], [270, 330, 140, 80], [170, 330, 80, 150], [20, 490, 130, 50], [270, 430, 150, 110], [180, 560, 90, 90], [300, 580, 120, 120], [190, 680, 230, 60]])
    h += `<div class="blk" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px"></div>`;
  h += `<div class="rd" style="left:0;right:0;top:155px;height:16px"></div><div class="rd" style="left:0;right:0;top:310px;height:14px"></div>` +
    `<div class="rd big" style="left:0;right:0;top:545px;height:22px"></div><div class="rd" style="left:150px;top:0;bottom:0;width:16px"></div>` +
    `<div class="rd big" style="left:250px;top:0;bottom:0;width:20px"></div><div class="rd" style="left:0;right:0;top:660px;height:14px"></div>`;
  h += `<div class="me" style="left:236px;top:470px"></div></div><div class="search">${ic("search", 34, "#5d6c86")}<span>${T("k2_search")}</span></div>`;
  const pins = [[118, 290, "hospital", 0], [330, 380, "couch", 1], [140, 520, "camera", 0], [320, 620, "groups", 1], [110, 700, "work", 0]];
  const names = T("k2_pins");
  pins.forEach(([x, y, nm, l], i) => { h += `<div class="pin${l ? " lft" : ""}" style="left:${x}px;top:${y}px"><div class="dr"></div><div class="pi">${ic(nm, 34, "#fff")}</div><div class="pl">${names[i]}</div></div>`; });
  return h;
}
function sheetHTML() {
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
function sheetFlow(id, s, taps, sendT) {  // sheet up; day + hours picked (tapped or preset); send; toast
  const scr = `${id} .scr`;
  A(`${id} .sheet`, s, 0.55, (e) => ({ transform: `translateY(${lerp(600, 0, e)}px)` }), "out5");
  ev(s, "whoosh");
  if (taps) {
    tap(scr, `${id} .day.tue`, taps[0]); A(`${id} .day.tue .on`, taps[0] + 0.08, 0.2, (e) => ({ opacity: e }));
    tap(scr, `${id} .slot.pm`, taps[1]); A(`${id} .slot.pm .on`, taps[1] + 0.08, 0.2, (e) => ({ opacity: e }));
  } else {
    A(`${id} .day.tue .on, ${id} .slot.pm .on`, s + 0.45, 0.3, (e) => ({ opacity: e }), "out", 0.22);
    ev(s + 0.45, "tick"); ev(s + 0.67, "tick");
  }
  tap(scr, `${id} .sbtn`, sendT);
  A(`${id} .toast`, sendT + 0.2, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(-90, 0, e)}px)` }), "back");
  ev(sendT + 0.22, "success", true);
}
function waIn(id, t) {
  A(`${id} .toast`, t, 0.3, (e) => ({ opacity: 1 - e, transform: `translateY(${lerp(0, -40, e)}px)` }), "in");
  A(`${id} .wa`, t + 0.05, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(-60, 0, e)}px)` }), "back");
  ev(t + 0.05, "notify");
}
function K2() {
  const n = LINES.length, ws = Array.from({ length: n }, (_, i) => win(i));
  const P = FMT === "reel" ? { hook: 0, stamp: 1, map: 2, req: 3, end: 4 } : FMT === "post" ? { hook: 0, stamp: 1, mapreq: 2, end: 3 } : { hook: 0, mapreq: 1, end: 2 };
  bgWord(T("k2_bg"));
  const h = ws[P.hook];
  headline(h, "k2_hook", true);
  let cells = "";
  for (let i = 0; i < 35; i++) cells += `<div class="mc${i % 7 === 1 && i < 28 ? " used" : ""}"><div class="u"></div></div>`;
  const leg = T("k2_leg");
  const hid = scene(h.t0, h.t1, `<div class="vis"><div class="card month"><div style="font-weight:600;font-size:36px;color:var(--muted)">${T("k2_pay")}</div>` +
    `<div style="font-weight:800;font-size:66px;letter-spacing:${AR ? 0 : -1.5}px;line-height:1.15;color:var(--ink)">${T("k2_month")}</div><div class="mg">${cells}</div>` +
    `<div class="legend"><span><s style="background:var(--navy2)"></s>${leg[0]}</span><span><s style="background:var(--orange)"></s>${leg[1]}</span></div></div></div>`);
  A(`${hid} .month`, 0.3, 0.6, riseIn(110), "out5");
  A(`${hid} .mc`, 0.45, 0.3, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.4, 1, e)})` }), "back", 0.011);
  const tu = Math.min(1.5, h.at(0.55));
  A(`${hid} .mc.used .u`, tu, 0.35, (e) => ({ opacity: e, transform: `scaleY(${e})`, transformOrigin: "50% 100%" }), "out", 0.13);
  A(`${hid} .legend`, tu - 0.2, 0.5, (e) => ({ opacity: e }));
  for (let i = 0; i < 4; i++) ev(tu + i * 0.13, "tick");
  if (P.stamp !== undefined) {
    const s = ws[P.stamp];
    const sid = scene(s.t0, s.t1, `<div class="hlbox"><div class="hl">${W(T("k2_only"))}</div></div>` +
      `<div class="vis" style="gap:44px"><div style="text-align:center"><div class="stamp">${T("k2_stamp")}<div class="strike"></div></div></div>` +
      `<div><div class="hours">${Array.from({ length: 12 }, (_, i) => `<div class="hr${i >= 8 && i <= 10 ? " pk" : ""}"><div class="on"></div></div>`).join("")}</div>` +
      `<div class="hlabels">${Array.from({ length: 12 }, (_, i) => `<span>${i % 2 ? "" : [8, 10, 12, 2, 4, 6][i / 2]}</span>`).join("")}</div></div>` +
      `<div class="row" style="justify-content:center"><span class="chip or slotchip">${ic("clock", 44, "#fff")}${T("k2_slot")}</span></div></div>`);
    A(`${sid} .stamp`, s.t0 + 0.08, 0.4, (e) => ({ opacity: Math.min(1, e * 3), transform: `scale(${lerp(2.4, 1, e)}) rotate(${lerp(-18, -7, e)}deg)` }), "out5");
    ev(s.t0 + 0.35, "impact", true);
    const tk = Math.max(s.t0 + 0.55, s.at(0.22));
    A(`${sid} .strike`, tk, 0.3, (e) => ({ transform: `scaleX(${e})` }), "out");
    ev(tk, "whoosh");
    A(`${sid} .stamp`, tk + 0.35, 0.35, (e) => ({ opacity: lerp(1, 0.7, e), transform: `scale(${lerp(1, 0.86, e)}) rotate(-7deg)` }));
    wordsIn(sid + " .hlbox", tk + 0.1, false, 0.05);
    A(`${sid} .hr`, tk + 0.2, 0.28, (e) => ({ opacity: e, transform: `scaleY(${lerp(0.3, 1, e)})` }), "out", 0.025);
    const tp = Math.max(tk + 0.5, s.at(0.65));
    A(`${sid} .hr.pk .on`, tp, 0.25, (e) => ({ opacity: e }), "out", 0.11);
    A(`${sid} .hr.pk`, tp, 0.4, (e) => ({ transform: `scaleY(${1 + 0.15 * Math.sin(e * Math.PI)})` }), "lin", 0.11);
    A(`${sid} .hlabels`, tk + 0.3, 0.4, (e) => ({ opacity: e }));
    A(`${sid} .slotchip`, tp + 0.35, 0.45, popIn, "back");
    for (let i = 0; i < 3; i++) ev(tp + i * 0.11, "tick"); ev(tp + 0.35, "pop");
  }
  const chips = `<div class="row lv" style="margin-top:28px"><span class="chip w1"><span style="width:22px;height:22px;border-radius:50%;background:#1fb46a;display:inline-block"></span>${T("k2_live")}</span><span class="chip">${ic("search", 40, "#fff")}${T("k2_free")}</span></div>`;
  if (P.map !== undefined) {
    const m = ws[P.map];
    const mid = scene(m.t0, m.t1, `<div class="hlbox"><div class="hl">${W(T("k2_map"))}</div>${chips}</div><div class="vis">${phone(mapHTML())}</div>`);
    wordsIn(mid + " .hlbox", m.t0 + 0.04);
    A(`${mid} .lv .chip`, m.t0 + 0.5, 0.45, popIn, "back", 0.15);
    A(`${mid} .phone`, m.t0 + 0.1, 0.6, riseIn(200), "out5");
    pinsIn(mid, m.at(0.18), Math.min(0.55, (m.d * 0.6) / 5));
  }
  if (P.req !== undefined) {
    const r = ws[P.req];
    const rid = scene(r.t0, r.t1, `<div class="hlbox"><div class="hl">${W(T("k2_req"))}</div></div><div class="vis">${phone(mapHTML() + sheetHTML())}</div>`);
    wordsIn(rid + " .hlbox", r.t0 + 0.04);
    const t1 = Math.max(r.t0 + 0.9, r.at(0.12)), t2 = Math.max(t1 + 0.6, r.at(0.3)), t3 = Math.max(t2 + 0.6, r.at(0.5));
    sheetFlow(rid, r.t0 + 0.15, [t1, t2], t3);
    waIn(rid, Math.max(t3 + 0.8, r.at(0.78)));
  }
  if (P.mapreq !== undefined) {
    const q = ws[P.mapreq];
    const qid = scene(q.t0, q.t1, `<div class="hlbox"><div class="hl">${W(T(FMT === "post" ? "k2_mapreq_post" : "k2_mapreq_story"))}</div></div><div class="vis">${phone(mapHTML() + sheetHTML())}</div>`);
    wordsIn(qid + " .hlbox", q.t0 + 0.04);
    A(`${qid} .phone`, q.t0 + 0.08, 0.55, riseIn(200), "out5");
    pinsIn(qid, q.t0 + 0.4, 0.16);
    const ss = Math.max(q.t0 + 1.4, q.at(0.35)), send = Math.max(ss + 1.2, q.at(0.62));
    sheetFlow(qid, ss, null, send);
    if (q.e - send > 1.3) waIn(qid, send + 0.9);
  }
  const pins = T("k2_pins"), pi = ["hospital", "couch", "camera", "groups", "work"];
  endCard(ws[P.end], `<div class="hook" style="text-align:center">${W(T("k2_end"))}</div><div class="sub" style="text-align:center">${T("k2_end_sub")}</div>` +
    `<div class="row" style="justify-content:center;gap:14px">${pins.map((p, i) => `<span class="chip" style="font-size:32px;padding:12px 26px">${ic(pi[i], 36, "#fd631d")}${p}</span>`).join("")}</div>`);
}

// ---------- K3: hotels rent by the night… (both) ----------
function stepCard(i, sm) {
  const st = T("k3_s")[i], si = ["addbox", "pin", "check"];
  return `<div class="card step s${i}${sm ? " sm" : ""}"><div class="n">${i + 1}</div><div class="si">${ic(si[i], sm ? 58 : 78)}</div><div><b>${st[0]}</b><i>${st[1]}</i></div></div>`;
}
const qa = (i, sm) => `<div class="card qa q${i}${sm ? " sm" : ""}"><span class="ic">${ic(i ? "search" : "addbox", sm ? 64 : 86, "#fff")}</span><div class="t">${W(T(i ? "k3_q2" : "k3_q1"))}</div></div>`;
function K3() {
  const n = LINES.length, ws = Array.from({ length: n }, (_, i) => win(i));
  // reel: hook1, hook2, that, step1, step2, step3, qa, end · post: hook1, hook2, that+steps, end(qa) · story: hook1, hook2, that, end(qa)
  bgWord(T("k3_bg"));
  const h1 = ws[0], h2 = ws[1], hh = win(0, 1);
  headline(h1, "k3_hook1", true);
  headline(h2, "k3_hook2", true);
  const nn = T("k3_nights"), hs = T("k3_hours");
  const hid = scene(hh.t0, hh.t1, `<div class="vis" style="gap:56px"><div class="bigic"><div class="i1">${ic("bed", 210, "#fff")}</div><div class="i2">${ic("clock", 230, "#fd631d")}</div>` +
    `<div class="moon" style="position:absolute;width:110px;height:110px;inset:auto;left:0;top:0">${ic("moon", 100, "#ffc857")}</div></div>` +
    `<div class="sw" style="justify-items:center"><div class="row p1">${nn.map((x) => `<span class="chip">${ic("moon", 40, "#ffc857")}${x}</span>`).join("")}</div>` +
    `<div class="row p2">${hs.map((x) => `<span class="chip or">${ic("clock", 40, "#fff")}${x}</span>`).join("")}</div></div>` +
    `<div class="row rooms" style="gap:26px;justify-content:center">${["hospital", "work", "camera", "groups"].map((x) => `<span class="ic" style="width:136px;height:136px;border-radius:38px;background:#fff">${ic(x, 76, "#001f4e")}</span>`).join("")}</div></div>`);
  const sw = h2.t0 + 0.1;
  A(`${hid} .bigic`, 0.25, 0.55, popIn, "back"); ev(0.3, "pop");
  const moon = document.querySelector(`${hid} .moon`);
  L((t) => { const a = t * 1.6; moon.style.transform = `translate(${Math.cos(a) * 200 + 155}px, ${Math.sin(a) * 50 + 155}px)`; moon.style.opacity = t < sw ? 1 : Math.max(0, 1 - (t - sw) / 0.3); });
  A(`${hid} .i1`, sw - 0.05, 0.35, (e) => ({ opacity: 1 - e, transform: `rotate(${lerp(0, -90 * DIR, e)}deg) scale(${lerp(1, 0.4, e)})` }), "in");
  A(`${hid} .i2`, sw + 0.1, 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `rotate(${lerp(120 * DIR, 0, e)}deg) scale(${lerp(0.4, 1, e)})` }), "back");
  A(`${hid} .p1 .chip`, 0.6, 0.42, popIn, "back", 0.1);
  A(`${hid} .p1 .chip`, sw - 0.1, 0.28, (e) => ({ opacity: 1 - e, transform: `translateY(${-30 * e}px)` }), "in", 0.04);
  A(`${hid} .p2 .chip`, sw + 0.3, 0.42, popIn, "back", 0.1);
  A(`${hid} .rooms .ic`, Math.max(sw + 0.6, h2.at(0.45)), 0.42, riseIn(50), "back", 0.09);
  [0, 1, 2].forEach((i) => { ev(0.6 + i * 0.1, "tick"); ev(sw + 0.3 + i * 0.1, "tick"); });
  // That's ProHost
  const tw = ws[2], post = FMT === "post";
  const mini = T("k3_mini"), mi = ["clock", "work", "event"];
  let thatHTML;
  if (post) {  // the reveal and the three steps in one scene
    thatHTML = `<div class="hlbox"><div style="display:flex;align-items:center;gap:30px"><div class="bigic lg" style="width:190px;height:190px;background:#fff;border:none;margin:0">` +
      `<img src="assets/mark.png" alt="" style="width:130px;position:relative"></div><div class="hook">${W(T("k3_that"))}</div></div></div>` +
      `<div class="vis" style="gap:26px">${[0, 1, 2].map((i) => stepCard(i, true)).join("")}</div>`;
  } else {
    thatHTML = `<div class="full"><div class="bigic lg" style="width:440px;height:440px;background:#fff;border:none">` +
      `<div class="burst">${Array.from({ length: 12 }, (_, i) => `<i style="transform:rotate(${i * 30}deg)"></i>`).join("")}</div>` +
      `<img src="assets/mark.png" alt="" style="width:310px;position:relative"></div>` +
      `<div class="col" style="display:flex;flex-direction:column;align-items:center;gap:30px"><div class="hook" style="text-align:center">${W(T("k3_that"))}</div>` +
      `<div class="sub tsub" style="text-align:center;max-width:900px">${T("k3_that_sub")}</div></div>` +
      (STORY ? `<div class="row msteps" style="justify-content:center;gap:16px">${mini.map((m, i) => `<span class="chip w1">${ic(mi[i], 40, "#fd631d")}${m}</span>`).join("")}</div>` : "") + `</div>`;
  }
  const tid = scene(tw.t0, tw.t1, thatHTML);
  A(`${tid} .bigic.lg`, tw.t0 + 0.05, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.2, 1, e)}) rotate(${lerp(-30, 0, e)}deg)` }), "back");
  A(`${tid} .burst i`, tw.t0 + 0.25, 0.6, (e, i) => ({ opacity: Math.sin(e * Math.PI), transform: `rotate(${i * 30}deg) translateY(${lerp(0, -90, e)}px)` }), "out");
  ev(tw.t0 + 0.2, "impact", true);
  wordsIn(tid + " .hook", tw.t0 + 0.25, true, 0.08);
  A(`${tid} .tsub`, tw.t0 + 0.6, 0.45, riseIn(30));
  if (post) {
    [0.3, 0.55, 0.78].forEach((f, i) => { const at = tw.at(f); A(`${tid} .step.s${i}`, at, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-160 * DIR, 0, e)}px)` }), "back"); ev(at, "pop", true); });
  }
  if (STORY) { A(`${tid} .msteps > *`, tw.at(0.45), 0.4, popIn, "back", 0.18); [0, 1, 2].forEach((i) => ev(tw.at(0.45) + i * 0.18, "pop")); }
  if (FMT === "reel") {  // one step per line
    const sw3 = win(3, 5);
    const sid = scene(sw3.t0, sw3.t1, `<div class="full" style="justify-content:center;gap:34px;align-items:stretch"><div class="eyebrow">${T("k3_how")}</div>${[0, 1, 2].map((i) => stepCard(i, false)).join("")}</div>`);
    A(`${sid} .eyebrow`, sw3.t0 + 0.05, 0.4, (e) => ({ opacity: e }));
    for (let i = 0; i < 3; i++) {
      const at = ws[3 + i].s - 0.05;
      A(`${sid} .step.s${i}`, at, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-160 * DIR, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back");
      A(`${sid} .step.s${i} .si`, at + 0.35, 0.6, (e) => ({ transform: `scale(${1 + 0.2 * Math.sin(e * Math.PI)}) rotate(${8 * Math.sin(e * Math.PI * 2)}deg)` }), "lin");
      ev(at, "pop", true);
    }
    const q = ws[6];
    const qid = scene(q.t0, q.t1, `<div class="hlbox"><div class="hl">${W(T("k3_two"))}</div></div><div class="vis" style="gap:40px">${qa(0)}${qa(1)}</div>`);
    wordsIn(qid + " .hlbox", q.t0 + 0.04);
    A(`${qid} .qa.q0`, q.t0 + 0.1, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(90, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back");
    A(`${qid} .qa.q1`, q.at(0.5), 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(90, 0, e)}px) scale(${lerp(0.9, 1, e)})` }), "back");
    ev(q.t0 + 0.1, "pop", true); ev(q.at(0.5), "pop", true);
  }
  const main = FMT === "reel" ? `<div class="hook" style="text-align:center">${W(T("k3_end"))}</div><div class="sub" style="text-align:center">${T("k3_end_sub")}</div>`
    : `<div style="width:100%;display:flex;flex-direction:column;gap:20px">${qa(0, true)}${qa(1, true)}</div>`;
  endCard(ws[n - 1], main + `<div class="minibar">${ic("star", 38, "#ffc857")}<span>${T("rd_mini")}</span></div>`);
}

// ---------- K4: one room, two winners (both) ----------
function K4() {
  const n = LINES.length, ws = Array.from({ length: n }, (_, i) => win(i));
  // reel: hook, owner, therapist, connect, win, end · post: hook, match, win, end · story: hook, match, end
  bgWord(T("k4_bg"));
  const h = ws[0];
  headline(h, "k4_hook", true);
  const bkl = T("k4_bk");
  const hid = scene(h.t0, h.t1, `<div class="vis" style="gap:0"><div class="card clinic"><div class="hd"><span class="ic" style="width:132px;height:132px;border-radius:38px;background:var(--orange-c)">${ic("hospital", 80, "#fd631d")}</span>` +
    `<div><b>${T("k4_clinic")}</b><i>${T("k4_clinic_sub")}</i></div></div>${bkl.map((b) => `<div class="bkt"><span class="ck">${ic("check", 36, "#fff")}</span>${b}</div>`).join("")}` +
    `<div class="inc" style="margin-top:18px;padding:0;box-shadow:none"><div class="lbl"><b>${T("income")}</b><i class="up">${ic("up", 36, "#1fb46a")}</i></div>${spark()}</div></div>` +
    `<div class="card homec"><span class="ic">${ic("home", 58)}</span>${T("k4_home")}${ic("moon", 46, "#ffc857")}</div></div>`);
  A(`${hid} .clinic`, 0.25, 0.6, riseIn(110), "out5");
  const tb = Math.min(0.9, h.at(0.3));
  A(`${hid} .bkt`, tb, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-80 * DIR, 0, e)}px) scale(${lerp(0.8, 1, e)})` }), "back", 0.45);
  ev(tb, "notify", true); ev(tb + 0.45, "notify");
  drawSpark(hid, tb + 0.1, 1.3);
  A(`${hid} .homec`, Math.min(1.6, h.at(0.62)), 0.5, (e) => ({ opacity: Math.min(1, e * 2), transform: `rotate(${lerp(10, -3, e) * DIR}deg) scale(${lerp(0.6, 1, e)})` }), "back");
  ev(Math.min(1.6, h.at(0.62)), "pop");
  // the two sides
  const days = T("k4_days");
  const mini = (who) => `<div class="mini">${days.map((d) => `<div class="dh">${d}</div>`).join("")}` +
    days.map(() => `<div class="c${who === "o" ? " bk" : ""}"></div>`).join("") + days.map((d, i) => `<div class="c pmc${who === "t" ? " need" : ""}${i >= 1 && i <= 3 ? " sel" : ""}"><div class="f"></div></div>`).join("") + `</div>`;
  const pane = (who) => `<div class="card pane p${who}"><div class="pic" style="background:${who === "o" ? "#e6edf7" : "var(--orange-c)"}">${ic(who === "o" ? "key" : "couch", 74, who === "o" ? "#001f4e" : "#fd631d")}</div>` +
    `<b>${T(who === "o" ? "k4_owner" : "k4_ther")}</b><i style="color:${who === "o" ? "var(--muted)" : "var(--orange)"}">${T(who === "o" ? "k4_owner_c" : "k4_ther_c")}</i>${mini(who)}</div>`;
  const panes = `<div class="panes">${pane("o")}${pane("t")}<div class="nodewrap" style="top:330px"><div class="ring"></div><div class="ring"></div><div class="node"><img src="assets/mark.png" alt=""></div></div>` +
    `<div class="beam b1" style="top:325px;left:calc(50% - 75px);transform-origin:0 50%"></div><div class="beam b2" style="top:325px;left:50%;transform-origin:100% 50%"></div></div>`;
  const reel = FMT === "reel";
  const pw = reel ? win(1, 3) : ws[1];
  if (reel) { headline(ws[1], "k4_owner_hl"); headline(ws[2], "k4_ther_hl"); headline(ws[3], "k4_connect"); }
  else headline(ws[1], FMT === "post" ? "k4_sc_post" : "k4_sc_story");
  const pid = scene(pw.t0, pw.t1, `<div class="vis" style="gap:30px">${panes}${reqCard(T("k4_req"))}</div>`);
  const tO = reel ? ws[1].t0 + 0.15 : pw.t0 + 0.15, tT = reel ? ws[2].t0 + 0.15 : pw.t0 + 0.4;
  A(`${pid} .po`, tO, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(-200 * DIR, 0, e)}px)` }), "back");
  A(`${pid} .pt`, tT, 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateX(${lerp(200 * DIR, 0, e)}px)` }), "back");
  ev(tO, "pop", true); ev(tT, "pop", true);
  A(`${pid} .po .pmc`, tO + 0.6, 0.4, (e) => ({ transform: `scale(${1 + 0.15 * Math.sin(e * Math.PI)})` }), "lin", 0.06);
  A(`${pid} .pt .pmc`, tT + 0.55, 0.4, (e) => ({ transform: `scale(${1 + 0.18 * Math.sin(e * Math.PI)})` }), "lin", 0.06);
  const c0 = reel ? ws[3].t0 + 0.2 : Math.max(pw.t0 + 1.0, pw.at(0.25));
  A(`${pid} .b1, ${pid} .b2`, c0, 0.45, (e) => ({ transform: `scaleX(${e})` }), "out");
  A(`${pid} .node`, c0 + 0.3, 0.5, popIn, "back");
  ev(c0, "whoosh"); ev(c0 + 0.35, "impact", true);
  const rings = document.querySelectorAll(`${pid} .ring`);
  L((t) => { rings.forEach((r, i) => { const k = ((t - c0 - 0.45 + i * 0.6) % 1.2 + 1.2) % 1.2 / 1.2; const on = t > c0 + 0.45; r.style.opacity = on ? 0.8 * (1 - k) : 0; r.style.transform = `scale(${1 + k * 0.9})`; }); });
  const rq = reel ? Math.max(c0 + 0.5, ws[3].at(0.25)) : Math.max(c0 + 0.5, pw.at(0.45));
  const tapT = reel ? Math.max(rq + 0.8, ws[3].at(0.62)) : Math.max(rq + 0.8, pw.at(0.75));
  A(`${pid} .panes`, rq - 0.35, 0.5, (e) => ({ transform: `translateY(${lerp(190, 0, e)}px)` }), "inOut");
  reqAnim(pid, rq, tapT);
  A(`${pid} .sel .f`, tapT + 0.3, 0.3, (e) => ({ opacity: e }), "out", 0.1);
  for (let i = 0; i < 3; i++) ev(tapT + 0.3 + i * 0.2, "tick");
  if (FMT !== "story") {
    const w = ws[reel ? 4 : 2], wl = T("k4_win"), wi = ["up", "work", "close"];
    const wid = scene(w.t0, w.t1, `<div class="full" style="justify-content:center;gap:120px">` + wl.map((x, i) => `<div class="win"><span class="ic">${ic(wi[i], 100, "#fd631d")}</span><div class="hl wl${i}">${W(x)}</div></div>`).join("") + `</div>`);
    [0.02, 0.3, 0.58].forEach((f, i) => {
      const at = Math.max(w.t0 + 0.1, w.at(f));
      A(`${wid} .win:nth-child(${i + 1}) .ic`, at, 0.45, (e) => ({ opacity: Math.min(1, e * 2), transform: `scale(${lerp(0.3, 1, e)}) rotate(${lerp(-40, 0, e)}deg)` }), "back");
      wordsIn(`${wid} .wl${i}`, at + 0.08, false, 0.05);
      ev(at, "pop", true);
    });
  }
  const duo = `<div class="duo"><div class="card red"><span class="ic">${ic("key", 58)}</span><b>${T("k4_hosts")}</b><div class="t">${T("k4_hosts_t")}</div><i>${T("k4_hosts_i")}</i></div>` +
    `<div class="card"><span class="ic">${ic("search", 58)}</span><b>${T("k4_pros")}</b><div class="t">${T("k4_pros_t")}</div><i>${T("k4_pros_i")}</i></div></div>`;
  const ew = ws[n - 1], eid = endCard(ew, duo);
  // hosts card with the first sentence, professionals card with the second
  A(`${eid} .duo .card:last-child`, Math.max(ew.t0 + 0.8, ew.at(0.5)), 0.55, (e) => ({ opacity: Math.min(1, e * 2), transform: `translateY(${lerp(60, 0, e)}px)` }), "back");
  ev(Math.max(ew.t0 + 0.8, ew.at(0.5)), "pop", true);
}

({ 1: K1, 2: K2, 3: K3, 4: K4 })[V]();
window.EVENTS = EVENTS.filter((e) => e.t < LEN - 0.3).sort((a, b) => a.t - b.t);

// background motion (slow, continuous)
const dots = document.getElementById("dots"), o1 = document.getElementById("orb1"), o2 = document.getElementById("orb2"), bw = document.getElementById("bgword");
L((t) => {
  dots.style.transform = `translate(${(t * 14) % 36}px, ${(t * 9) % 36}px)`;
  o1.style.transform = `translate(${560 + 220 * Math.sin(t * 0.33)}px, ${120 + 160 * Math.cos(t * 0.27)}px)`;
  o2.style.transform = `translate(${-260 + 170 * Math.cos(t * 0.23)}px, ${1280 + 120 * Math.sin(t * 0.31)}px)`;
  bw.style.transform = `translateX(${-(t * 70) * DIR - (AR ? 2600 : 0)}px)`;
});
