#!/usr/bin/env node
/* Instagram carousel exporter: one HTML page with several <section class="slide"> → one PNG per slide (ready to
 * upload, in order), a contact sheet with lint boxes, and the profile-grid crop of slide 1 (the cover).
 *
 * usage: node carousel.js <page.html[?query]> [--out dir] [--name stem] [--jpg]
 * The page uses motion.js + S.scene({ w: 1080, h: 1350, dur: 1, safe: "feed" }); every slide fills the canvas.
 * Lint per slide: text overlap, off-canvas, outside the safe zone, small or clipped text (motion.js rules).
 * outputs: <stem>-01.png … <stem>-NN.png, <stem>_sheet.png, <stem>_grid.png, <stem>_lint.json
 */
"use strict";
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const url = require("url");
const { buildSheet } = require("./sheet");

const argv = process.argv.slice(2);
const A = { _: [] };
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { A._.push(argv[i]); continue; }
  const k = argv[i].slice(2), n = argv[i + 1];
  if (n === undefined || n.startsWith("--")) A[k] = true; else { A[k] = n; i++; }
}
if (!A._[0]) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]); process.exit(1); }
const [file, query] = A._[0].split("?");
const abs = path.resolve(file);
const stem = A.name || path.basename(file, ".html") + (query ? "-" + query.replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "") : "");
const outDir = path.resolve(A.out || path.join(path.dirname(abs), "out"));
fs.mkdirSync(outDir, { recursive: true });
const out = (s) => path.join(outDir, stem + s);
const show = (p) => { const r = path.relative(process.cwd(), p); return r.startsWith("..") ? p : r; };

(async () => {
  const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--font-render-hinting=none", "--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url.pathToFileURL(abs).href + (query ? "?" + query : ""));
  const meta = await page.evaluate(async () => {
    await Promise.all(Array.from(document.fonts).map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
    return window.META ? { w: window.META.w, h: window.META.h } : { w: 1080, h: 1350 };
  });
  await page.setViewportSize({ width: meta.w, height: meta.h });
  const n = await page.evaluate(() => document.querySelectorAll(".slide").length);
  if (!n) throw new Error("no <section class=\"slide\"> in the page");
  const items = [], lint = [];
  for (let i = 0; i < n; i++) {
    const res = await page.evaluate((i) => {
      const slides = Array.from(document.querySelectorAll(".slide"));
      slides.forEach((s, j) => { s.style.display = j === i ? "" : "none"; });
      if (window.render) window.render(0);
      return window.__lint ? window.__lint(0) : { issues: [], safe: null };
    }, i);
    const f = out(`-${String(i + 1).padStart(2, "0")}.${A.jpg ? "jpg" : "png"}`);
    await page.screenshot({ path: f, ...(A.jpg ? { type: "jpeg", quality: 95 } : {}) });
    items.push({ file: f, label: `slide ${i + 1}/${n}`, boxes: res.issues.map((x) => ({ ...x.box, sev: x.sev })), safe: res.safe });
    for (const x of res.issues) lint.push({ slide: i + 1, sev: x.sev, type: x.type, text: x.text });
  }
  await buildSheet(browser, items, out("_sheet.png"), { W: meta.w, H: meta.h, cols: Math.min(n, 5), thumbW: 280, safe: items[0].safe, title: `${stem} · ${n} slides · ${meta.w}×${meta.h}` });
  // Profile grid (3:4): the first slide, centre-cropped.
  const gw = Math.round((meta.h * 3) / 4);
  await page.evaluate(() => { const s = Array.from(document.querySelectorAll(".slide")); s.forEach((x, j) => { x.style.display = j === 0 ? "" : "none"; }); if (window.render) window.render(0); });
  await page.screenshot({ path: out("_grid.png"), clip: { x: Math.round((meta.w - gw) / 2), y: 0, width: Math.min(gw, meta.w), height: meta.h } });
  const rep = { errors: lint.filter((x) => x.sev === "error").length, warnings: lint.filter((x) => x.sev === "warn").length, issues: lint };
  fs.writeFileSync(out("_lint.json"), JSON.stringify(rep, null, 1));
  console.log(`lint: ${rep.errors} error(s), ${rep.warnings} warning(s)`);
  for (const x of lint) console.log(`  ${x.sev === "error" ? "ERROR" : "warn "} slide ${x.slide} ${x.type.padEnd(18)} ${x.text}`);
  if (errors.length) console.log("page errors:\n  " + errors.join("\n  "));
  console.log(`slides: ${show(out("-01"))}… (${n})`);
  console.log(`sheet:  ${show(out("_sheet.png"))}`);
  console.log(`grid:   ${show(out("_grid.png"))}`);
  await browser.close();
  if (A.strict && rep.errors) process.exit(2);
})().catch((e) => { console.error(e); process.exit(1); });
