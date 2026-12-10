// Builds items.json and the preview media for the Instagram approval page ("ProHost on Instagram",
// https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8) for the Red December boost ad and grid row (10 Dec 2026).
// Captions and alt text come from the studio project's caption.md (one source); the files from marketing/red-december-boost/.
// usage: node marketing/red-december-boost/approval/build.js [--site <dir>]   then   node .../assemble.js [<dir>]
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../../.."), KIT = ROOT + "/marketing/red-december-boost";
const PROJ = ROOT + "/marketing/studio/projects/2026-12-10-red-december-boost";
const SITE = process.argv.includes("--site") ? path.resolve(process.argv[process.argv.indexOf("--site") + 1]) : path.join(__dirname, "site");
const MED = SITE + "/media";
fs.mkdirSync(MED, { recursive: true });
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
const dur = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();

// ---- captions (caption.md: code blocks in order, "Alt:" lines after each English tile)
const md = fs.readFileSync(PROJ + "/caption.md", "utf8");
const blocks = [...md.matchAll(/```\n([\s\S]*?)\n```/g)].map((m) => m[1].trim());
if (blocks.length !== 8) throw new Error("caption.md: expected 8 caption blocks, found " + blocks.length);
const alts = [...md.matchAll(/^Alt: "(.+)"$/gm)].map((m) => m[1]);
const adAlt = (md.match(/\*\*Alt text:\*\* "(.+)"/) || [])[1];
const split = (cap) => { const l = cap.split("\n"), i = l.findIndex((x) => /^#/.test(x.trim())); return { caption: l.slice(0, i).join("\n").trim(), hashtags: l.slice(i).join(" ").trim(), captionFull: cap }; };

const LINK = "https://pro-host.tech/reddecember?utm_source=instagram";
const SELF = "boost it yourself on the day in Ads Manager or with the Boost button in the app (it is paid, so only you can start it)";
const ad = (lang, cap, other) => ({
  id: "rd_ad_" + lang, kind: "ad", kindName: "boost ad", verb: "Boost the ad", selfOnly: SELF, conceptName: "Red December", lang,
  audience: "Clinic and office owners who could list their space (new hosts)",
  hook: lang === "en" ? "Your clinic costs you money every day." : "عيادتك عم تكلّفك مصاري كلّ يوم.",
  headline: lang === "en" ? "Your first year of Premium, free" : "أوّل سنة Premium ببلاش",
  button: "Learn more (or Download)", adLink: `${LINK}&utm_medium=paid_social&utm_campaign=red_december&utm_content=boost_${lang}`,
  alt: adAlt, file: `marketing/red-december-boost/ad-${lang}.mp4`, coverFile: `marketing/red-december-boost/cover-${lang}.jpg`,
  ...split(cap), translation: other, translationLang: lang === "en" ? "Arabic" : "English",
  cover: `media/ad-${lang}_cover.jpg`, coverFull: `media/ad-${lang}_cover-full.jpg`, frames: `media/ad-${lang}_frames.jpg`, video: `media/ad-${lang}.mp4`,
});
const AR_ALT = {
  "03": "منشور كحلي مع شعار ProHost: لأصحاب العيادات والمكاتب. مكتبك فاضي نصّ الجمعة؟ حطّ مكتبك، عيادتك أو الستوديو تبعك على ProHost هالشهر. شريط برتقالي: ديسمبر الأحمر.",
  "02": "منشور أبيض: ديسمبر الأحمر، 12 شهر Premium ببلاش، فوق شريط برتقالي معقود بفيونكة.",
  "01": "منشور كحلي: استعمل الكود REDDECEMBER. نزّل ProHost وحطّ مساحتك قبل 31 كانون الأوّل. شريط برتقالي: نزّل ProHost، الرابط بالبايو.",
};
// Posting order 03 → 02 → 01 in both sets: the first post ends up on the right of the row, the last on the left.
const tile = (lang, n, role, pos, cap, alt) => ({ n, role, pos, file: `marketing/red-december-boost/grid/${lang}-${n}.jpg`,
  img: `media/grid-${lang}-${n}.jpg`, full: `media/grid-${lang}-${n}-full.jpg`, caption: cap, alt });
const triptych = {
  id: "rd_triptych", kind: "post", kindName: "3 grid posts", verb: "Post the three tiles of", conceptName: "Red December", lang: "en/ar",
  audience: "Clinic and office owners who open the profile (new hosts)",
  hook: "Empty half the week? · مكتبك فاضي نصّ الجمعة؟",
  bioLink: `${LINK}&utm_medium=post&utm_campaign=red_december&utm_content=grid_row`,
  sets: {
    en: [tile("en", "03", "The code", "right", blocks[2], alts[0]), tile("en", "02", "The offer", "middle", blocks[3], alts[1]),
      tile("en", "01", "The hook", "left", blocks[4], alts[2])],
    ar: [tile("ar", "03", "The hook", "right", blocks[5], AR_ALT["03"]), tile("ar", "02", "The offer", "middle", blocks[6], AR_ALT["02"]),
      tile("ar", "01", "The code", "left", blocks[7], AR_ALT["01"])],
  },
};
const feed = [ad("en", blocks[0], blocks[1]), ad("ar", blocks[1], blocks[0]), triptych];
feed.forEach((x, i) => { x.order = i + 1; x.dates = ["2026-12-11"]; });

// ---- media
for (const it of feed.filter((x) => x.kind === "ad")) {
  const src = path.join(ROOT, it.file), cov = path.join(ROOT, it.coverFile);
  ff("-i", cov, "-vf", "scale=540:960", "-q:v", "4", path.join(SITE, it.cover));
  ff("-i", cov, "-q:v", "3", path.join(SITE, it.coverFull));
  const d = dur(src); it.seconds = Math.round(d * 10) / 10;
  it.info = `${it.seconds} s · 1080×1920 · ${(fs.statSync(src).size / 1048576).toFixed(1)} MB`;
  const ts = [0.08, 0.3, 0.6, 0.97].map((f) => (d * f).toFixed(2));
  ff(...ts.flatMap((t) => ["-ss", t, "-i", src]), "-filter_complex",
    ts.map((_, i) => `[${i}:v]scale=270:480,trim=end_frame=1[f${i}]`).join(";") + ";" + ts.map((_, i) => `[f${i}]`).join("") + "hstack=4",
    "-frames:v", "1", "-q:v", "4", path.join(SITE, it.frames));
  ff("-i", src, "-vf", "scale=540:960", "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "80k", "-movflags", "+faststart", path.join(SITE, it.video));
}
for (const set of Object.values(triptych.sets)) for (const t of set) {
  ff("-i", path.join(ROOT, t.file), "-vf", "scale=432:540", "-q:v", "4", path.join(SITE, t.img));
  ff("-i", path.join(ROOT, t.file), "-q:v", "3", path.join(SITE, t.full));
}
for (let k = 1; k <= 6; k++) { const n = String(k).padStart(2, "0"); ff("-i", `${ROOT}/marketing/live/post${n}.jpg`, "-vf", "scale=360:-2", "-q:v", "4", `${MED}/live${n}.jpg`); }
ff("-i", ROOT + "/marketing/social/assets/mark.png", "-vf", "scale=90:-1", MED + "/mark.png");

// ---- schedule: one row per item (the ads and the grid row all start Fri 11 Dec). Keys never reuse the cancelled plan's dates.
const schedule = [
  { date: "2026-12-11", key: "2026-12-11-ad-en", feed: "rd_ad_en", stories: [], linkLabel: "Ad link", bio: feed[0].adLink.replace("https://", "") },
  { date: "2026-12-11", key: "2026-12-11-ad-ar", feed: "rd_ad_ar", stories: [], linkLabel: "Ad link", bio: feed[1].adLink.replace("https://", "") },
  { date: "2026-12-11", key: "2026-12-11-grid", feed: "rd_triptych", stories: [], bio: triptych.bioLink.replace("https://", "") },
];
const out = { generated: "2026-12-10", reviewLabel: "the Red December ad and grid posts", reviewDue: "2026-12-10", feed, stories: [], schedule };
fs.writeFileSync(path.join(__dirname, "items.json"), JSON.stringify(out, null, 1));
console.log("items", feed.length, "schedule", schedule.length, "site", SITE);
