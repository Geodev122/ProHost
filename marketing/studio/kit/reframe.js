#!/usr/bin/env node
/* Reel from footage: trims any video (phone clip, screen recording, 16:9 edit) and reframes it for Instagram, with
 * transparent overlays (Remotion ProRes 4444 / WebM alpha, e.g. SectionTitle or AnimatedCounter) placed at set times,
 * loudness at -14 LUFS, H.264 + AAC with faststart (what Instagram transcodes best), and a cover frame.
 *
 * usage: node reframe.js <video> [--aspect 9x16|4x5|1x1] [--start 2.5] [--end 31] [--mode crop|pad|blur]
 *                        [--focus 0.5] [--focus-y 0.5] [--bg #001f4e] [--overlay title.mov@0.4,count.mov@6]
 *                        [--fps 30] [--mute] [--lufs -14] [--cover 1.2] [--out <file.mp4>]
 *   --mode crop  fill the frame, crop the rest; --focus picks the x centre (0 left … 1 right), --focus-y the y centre
 *          pad   the whole picture on a flat brand navy (grid look; the empty bands can hold a title overlay)
 *          blur  the whole picture over a blurred copy of itself (for footage where navy bands look wrong)
 *   --overlay file@t   each overlay starts at t seconds of the output, scaled to the output width, centred; repeat with commas
 *   --cover t          also writes <stem>_cover.jpg (that frame of the output) for igpublish's "cover", or design one with
 *                      templates/cover-9x16.html (the grid look) and use that instead
 * Then: node contact.js <out.mp4> --safe vertical   (look at the frames), and mix.js <out.mp4> --keep-audio for music.
 */
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const argv = process.argv.slice(2);
const A = { _: [] };
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { A._.push(argv[i]); continue; }
  const k = argv[i].slice(2), n = argv[i + 1];
  if (n === undefined || n.startsWith("--")) A[k] = true; else { A[k] = n; i++; }
}
if (!A._[0]) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]); process.exit(1); }

const SIZES = { "9x16": [1080, 1920], "4x5": [1080, 1350], "1x1": [1080, 1080] };
const aspect = A.aspect || "9x16";
if (!SIZES[aspect]) throw new Error(`--aspect must be one of ${Object.keys(SIZES).join(", ")}`);
const [W, H] = SIZES[aspect];
const mode = A.mode || "crop";
if (!["crop", "pad", "blur"].includes(mode)) throw new Error("--mode must be crop, pad or blur");
const num = (v, d) => (v === undefined || v === true ? d : Number(v));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const focus = clamp01(num(A.focus, 0.5)), focusY = clamp01(num(A["focus-y"], 0.5));
const fps = num(A.fps, 30), lufs = num(A.lufs, -14);
const bg = String(A.bg || "#001f4e").replace("#", "0x");

const input = path.resolve(A._[0]);
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", input]).toString());
const vs = probe.streams.find((s) => s.codec_type === "video");
if (!vs) throw new Error("no video stream in " + input);
const hasAudio = probe.streams.some((s) => s.codec_type === "audio") && !A.mute;
const full = parseFloat(probe.format.duration);
const start = num(A.start, 0), end = Math.min(num(A.end, full), full);
const dur = end - start;
if (!(dur > 0)) throw new Error(`nothing to keep between ${start} s and ${end} s (the video is ${full.toFixed(2)} s)`);

const stem = path.basename(input).replace(/\.[^.]+$/, "");
const out = path.resolve(A.out || path.join(path.dirname(input), "out", `${stem}_${aspect}.mp4`));
fs.mkdirSync(path.dirname(out), { recursive: true });

// Inputs: the footage (fast seek to --start, read --end - --start seconds), then each overlay, offset to its start time.
const args = ["-y", "-v", "error", "-ss", String(start), "-t", dur.toFixed(3), "-i", input];
const overlays = (A.overlay ? String(A.overlay).split(",") : []).filter(Boolean).map((o) => {
  const at = o.lastIndexOf("@");
  return { file: path.resolve(at > 0 ? o.slice(0, at) : o), t: at > 0 ? Number(o.slice(at + 1)) : 0 };
});
for (const o of overlays) {
  if (!fs.existsSync(o.file)) throw new Error("overlay not found: " + o.file);
  args.push("-itsoffset", String(o.t), "-i", o.file);
}

const f = [];
if (mode === "crop") {
  f.push(`[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-${W})*${focus}:(ih-${H})*${focusY},setsar=1[base0]`);
} else if (mode === "pad") {
  f.push(`[0:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1[base0]`);
} else {
  f.push(`[0:v]split[bg0][fg0]`,
    `[bg0]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},gblur=sigma=40,eq=brightness=-0.12[bg1]`,
    `[fg0]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg1]`,
    `[bg1][fg1]overlay=(W-w)/2:(H-h)/2,setsar=1[base0]`);
}
let last = "base0";
overlays.forEach((o, i) => {
  // Scaled to the output width, centred; shown from its start until it ends (eof_action=pass), invisible before.
  f.push(`[${i + 1}:v]scale=${W}:-2,format=yuva420p[ov${i}]`,
    `[${last}][ov${i}]overlay=(W-w)/2:(H-h)/2:eof_action=pass:enable='gte(t,${o.t})'[base${i + 1}]`);
  last = `base${i + 1}`;
});
f.push(`[${last}]fps=${fps},format=yuv420p[v]`);
args.push("-filter_complex", f.join(";"), "-map", "[v]");
if (hasAudio) args.push("-map", "0:a:0", "-af", `loudnorm=I=${lufs}:TP=-1.5:LRA=11,aresample=48000`, "-c:a", "aac", "-b:a", "192k", "-ar", "48000");
else args.push("-an");
args.push("-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "18", "-maxrate", "25M", "-bufsize", "50M",
  "-g", String(fps * 2), "-movflags", "+faststart", "-t", dur.toFixed(3), out);
execFileSync("ffmpeg", args, { stdio: "inherit" });

const show = (p) => { const r = path.relative(process.cwd(), p); return r.startsWith("..") ? p : r; };
console.log(`reel:   ${show(out)}  ${W}x${H} ${fps} fps ${dur.toFixed(2)} s, mode ${mode}${overlays.length ? `, ${overlays.length} overlay(s)` : ""}${hasAudio ? `, audio at ${lufs} LUFS` : ", no audio"}`);
if (aspect === "9x16" && (dur < 3 || dur > 180)) console.log(`note:   Reels run 3 s to 3 min in the app (this one is ${dur.toFixed(1)} s); 7-30 s is the sweet spot for reach.`);
if (A.cover !== undefined) {
  const t = Math.min(num(A.cover, 0), Math.max(0, dur - 0.05));
  const cover = out.replace(/\.mp4$/i, "") + "_cover.jpg";
  execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(t), "-i", out, "-frames:v", "1", "-q:v", "2", cover]);
  console.log(`cover:  ${show(cover)}  (frame at ${t} s; test it: node covertest.js ${show(cover)} --grid …)`);
}
console.log(`check:  node ${show(path.join(__dirname, "contact.js"))} ${show(out)} --safe ${aspect === "9x16" ? "vertical" : "feed"}`);
