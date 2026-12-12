// Builds the media and items.json for the Instagram approval page ("ProHost on Instagram",
// https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8). Then `node assemble.js <site>` writes <site>/index.html.
// usage: node marketing/kit-december/approval/build.js [--site <dir>] [--no-video]   (default site dir: ./site, not committed)
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../../.."), KIT = ROOT + "/marketing/kit-december";
const SITE = process.argv.includes("--site") ? path.resolve(process.argv[process.argv.indexOf("--site") + 1]) : path.join(__dirname, "site"), MED = SITE + "/media";
fs.mkdirSync(MED, { recursive: true });
const COV = ROOT + "/marketing/studio/projects/2026-12-03-kit-december-grid-covers/out";
const GC = KIT + "/grid-covers";
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
const dur = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
const skipVideo = process.argv.includes("--no-video");

const md = fs.readFileSync(KIT + "/README.md", "utf8");
const lines = md.split("\n");
// Sections by anchor
const sec = {};
let cur = null;
for (const l of lines) {
  const m = l.match(/^<a id="([a-z0-9-]+)"><\/a>/);
  if (m) { cur = m[1]; sec[cur] = []; continue; }
  if (cur) sec[cur].push(l);
}
const field = (s, name) => { const l = s.find((x) => x.startsWith(`- **${name}:**`) || x.startsWith(`- **${name}**`)); return l || ""; };
const code = (s, after) => {
  const i = s.findIndex((x) => x.startsWith(after));
  if (i < 0) return null;
  const a = s.indexOf("```", i), b = s.indexOf("```", a + 1);
  return s.slice(a + 1, b).join("\n");
};
const CONCEPT = { v1: "The empty office", v2: "Why pay a whole month?", v3: "Hotels rent by the night…", v4: "One clinic, two winners" };
const THEME = { v1: "dark", v2: "light", v3: "dark", v4: "light" };
const items = {};
for (const [anchor, s] of Object.entries(sec)) {
  const [kind, v, lang] = anchor.split("-"); // reel-v1-en
  const fileM = field(s, "File").match(/\[`([^`]+)`\]\(([^)]+)\) \(([^)]+)\)/);
  const rel = fileM[2], stem = path.basename(rel, ".mp4");
  const audience = (field(s, "Post as").match(/\*\*Audience:\*\* ([^·]+)/) || [])[1]?.trim();
  const hook = field(s, "Hook").replace("- **Hook:** ", "").trim();
  const it = { id: `dec_${kind}_${v}_${lang}`, anchor, kind, concept: v, conceptName: CONCEPT[v], lang, audience, hook,
    file: `marketing/kit-december/${rel}`, info: fileM[3], stem };
  if (kind === "story") {
    it.link = (field(s, "Link sticker").match(/`([^`]+)`/) || [])[1];
    it.sticker = field(s, "Sticker text").replace(/- \*\*Sticker text\*\* \(Stories have no caption\): /, "").trim();
  } else {
    it.bioLink = (field(s, "Link").match(/`([^`]+)`/) || [])[1];
    const capLang = lang === "en" ? "English" : "Arabic";
    const cap = code(s, `Caption (${capLang})`);
    const capLines = cap.split("\n");
    const tagIdx = capLines.findIndex((x) => /^#/.test(x.trim()));
    it.captionFull = cap;
    it.caption = capLines.slice(0, tagIdx).join("\n").trim();
    it.hashtags = capLines.slice(tagIdx).join(" ").trim();
    it.translation = code(s, "<details><summary>Same caption in");
    it.translationLang = lang === "en" ? "Arabic" : "English";
    it.gridCover = `media/grid-${v}-${lang}.jpg`;
    it.gridCoverFull = `media/grid-${v}-${lang}-full.jpg`;
    it.gridTheme = THEME[v];
  }
  it.kitCover = `media/${stem}_cover.jpg`;
  it.frames = `media/${stem}_frames.jpg`;
  it.video = `media/${stem}.mp4`;
  items[it.id] = it;
}

// Schedule from the README table, re-dated from Sun 6 Dec (nothing posted by 5 Dec). Approvals are only the owner's own clicks.
const NEW_DATES = ["2026-12-06", "2026-12-07", "2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15",
  "2026-12-17", "2026-12-19", "2026-12-21", "2026-12-23", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"];
const tStart = lines.findIndex((l) => l.startsWith("| Date | Feed"));
const rows = [];
for (let i = tStart + 2; lines[i] && lines[i].startsWith("|"); i++) {
  const c = lines[i].split("|").slice(1, -1).map((x) => x.trim());
  const ids = (cell) => [...cell.matchAll(/\(#([a-z0-9-]+)\)/g)].map((m) => { const [k, v, l] = m[1].split("-"); return `dec_${k}_${v}_${l}`; });
  rows.push({ oldDate: c[0], feed: ids(c[1])[0] || null, stories: ids(c[2]), bio: (c[3].match(/`([^`]+)`/) || [])[1] || null });
}
if (rows.length !== NEW_DATES.length) throw new Error("rows " + rows.length);
const schedule = rows.map((r, i) => ({ date: NEW_DATES[i], ...r }));
let n = 0;
for (const r of schedule) {
  if (r.feed) { const it = items[r.feed]; it.order = ++n; it.dates = [r.date]; if (r.bio) it.bioLink = "https://" + r.bio; }
  for (const s of r.stories) { (items[s].dates ||= []).push(r.date); }
}
// Story order = first date
const stories = Object.values(items).filter((x) => x.kind === "story").sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.id.localeCompare(b.id));
stories.forEach((s, i) => (s.order = "S" + (i + 1)));

// captions.json Stories that are ready (manual link sticker)
const cj = JSON.parse(fs.readFileSync(ROOT + "/marketing/social/captions.json", "utf8"));
const extra = [
  { id: "story_office", lang: "en", date: "2026-12-24" },
  { id: "story_office_ar", lang: "ar", date: "2026-12-25" },
].map((x, i) => ({ id: x.id, kind: "story-image", lang: x.lang, inCaptionsJson: true, conceptName: "List your office (office owners)",
  audience: "Hosts (office owners between sessions)", link: cj[x.id].link, file: "public/social/" + cj[x.id].file,
  image: "media/" + cj[x.id].file, dates: [x.date], order: "S" + (stories.length + i + 1) }));

// ---- media
for (const it of Object.values(items)) {
  const src = path.join(ROOT, it.file), cov = src.replace(/\.mp4$/, "_cover.jpg");
  ff("-i", cov, "-vf", "scale=540:960", "-q:v", "4", path.join(SITE, it.kitCover));
  const d = dur(src); it.seconds = Math.round(d * 10) / 10;
  const ts = [0.12, 0.38, 0.64, 0.93].map((f) => (d * f).toFixed(2));
  ff(...ts.flatMap((t) => ["-ss", t, "-i", src]), "-filter_complex",
    ts.map((_, i) => `[${i}:v]scale=270:480,trim=end_frame=1[f${i}]`).join(";") + ";" + ts.map((_, i) => `[f${i}]`).join("") + "hstack=4",
    "-frames:v", "1", "-q:v", "4", path.join(SITE, it.frames));
  if (!skipVideo) ff("-i", src, "-vf", "scale=540:960", "-c:v", "libx264", "-preset", "veryfast", "-crf", "31", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", path.join(SITE, it.video));
}
fs.mkdirSync(GC, { recursive: true });
const SLUG = { v1: "empty-office", v2: "whole-month", v3: "by-the-hour", v4: "two-winners" };
for (const v of ["v1", "v2", "v3", "v4"]) for (const l of ["en", "ar"]) {
  const png = `${COV}/${v}-${l}-${THEME[v]}_t00.00.png`;
  ff("-i", png, "-q:v", "2", `${MED}/grid-${v}-${l}-full.jpg`);
  ff("-i", png, "-vf", "scale=540:960", "-q:v", "4", `${MED}/grid-${v}-${l}.jpg`);
  ff("-i", png, "-q:v", "2", `${GC}/grid-cover-${v}-${SLUG[v]}-${l}.jpg`);
}
for (const x of extra) ff("-i", path.join(ROOT, x.file), "-vf", "scale=540:960", "-q:v", "4", path.join(SITE, x.image));
for (const k of ["01", "02", "03"]) ff("-i", `${ROOT}/marketing/live/post${k}.jpg`, "-vf", "scale=360:450", "-q:v", "4", `${MED}/live${k}.jpg`);

const feed = Object.values(items).filter((x) => x.kind !== "story").sort((a, b) => a.order - b.order);
const out = { generated: "2026-12-05", feed, stories: [...stories, ...extra], schedule };
fs.writeFileSync(path.join(__dirname, "items.json"), JSON.stringify(out, null, 1));
console.log("feed", feed.length, "stories", stories.length + extra.length);
