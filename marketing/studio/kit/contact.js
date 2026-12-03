#!/usr/bin/env node
/* Contact sheet for ANY video (Remotion renders, editor exports, downloads): the self-check after every render.
 * usage: node contact.js <video> [--n 8 | --every 1 | --at 0.5,2,4.2] [--cols 4] [--out <sheet.png>] [--safe vertical|feed|landscape]
 * Transparent videos (ProRes 4444, VP9 alpha) are shown on a checkerboard. Prints the still paths so they can be opened.
 */
"use strict";
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { buildSheet } = require("./sheet");

const argv = process.argv.slice(2);
const A = { _: [] };
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { A._.push(argv[i]); continue; }
  const k = argv[i].slice(2), n = argv[i + 1];
  if (n === undefined || n.startsWith("--")) A[k] = true; else { A[k] = n; i++; }
}
if (!A._[0]) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]); process.exit(1); }

const video = path.resolve(A._[0]);
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,codec_name,pix_fmt:stream_tags=alpha_mode:format=duration", "-of", "json", video]).toString());
const st = probe.streams[0];
const D = parseFloat(probe.format.duration);
const tag = (k) => Object.entries(st.tags || {}).find(([n]) => n.toLowerCase() === k)?.[1];
const vp9Alpha = st.codec_name === "vp9" && tag("alpha_mode") === "1"; // Matroska writes ALPHA_MODE
const alpha = vp9Alpha || /yuva|rgba|argb|bgra|gbrap/.test(st.pix_fmt || "");
let times;
if (A.at) times = String(A.at).split(",").map(Number);
else if (A.every) { const s = +A.every; times = []; for (let t = 0; t < D - 0.02; t += s) times.push(+t.toFixed(3)); }
else { const n = +(A.n || 8); times = Array.from({ length: n }, (_, i) => ((D - 0.06) * i) / (n - 1)); }

const stem = video.replace(/\.[^.]+$/, "");
const outSheet = path.resolve(A.out || stem + "_sheet.png");
const dir = path.join(path.dirname(outSheet), path.basename(stem) + "_frames");
fs.mkdirSync(dir, { recursive: true });
const items = times.map((t) => {
  const f = path.join(dir, `t${t.toFixed(2).padStart(6, "0")}.png`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(t), ...(vp9Alpha ? ["-c:v", "libvpx-vp9"] : []), "-i", video, "-frames:v", "1", ...(alpha ? ["-pix_fmt", "rgba"] : []), f]);
  return { file: f, label: `${t.toFixed(2)} s` };
});

const SAFE = { vertical: [250, 450, 70, 150], story: [220, 300, 60, 60], feed: [60, 60, 70, 70], landscape: [54, 54, 96, 96] };
let safe = null;
if (A.safe && SAFE[A.safe]) {
  const [t, b, l, r] = SAFE[A.safe], k = st.width / (A.safe === "landscape" ? 1920 : 1080);
  safe = { left: l * k, top: t * k, right: st.width - r * k, bottom: st.height - b * k };
}
(async () => {
  const browser = await chromium.launch();
  await buildSheet(browser, items, outSheet, { W: st.width, H: st.height, cols: A.cols ? +A.cols : undefined, checker: alpha, safe,
    title: `${path.basename(video)} · ${st.width}×${st.height} · ${D.toFixed(2)} s · ${st.codec_name}${alpha ? " · alpha" : ""}` });
  await browser.close();
  const show = (p) => { const r = path.relative(process.cwd(), p); return r.startsWith("..") ? p : r; };
  console.log("sheet:  " + show(outSheet));
  console.log("frames: " + show(dir) + "/ (" + items.length + ")");
})();
