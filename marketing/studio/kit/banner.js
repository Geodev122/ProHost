#!/usr/bin/env node
/**
 * Grid banner: ONE picture across a row of three feed posts (the owner's ask, 11 Dec 2026: "they must make one picture").
 *
 * A banner page draws one panorama of 3104 x 1350 (class .pano). The profile grid shows each 4:5 post as a centre 3:4
 * crop (1012 of its 1080 px), so the panorama is three visible strips of 1012 plus a 34 px bleed at each end:
 *   post i (0 = left) = x i*1012 … i*1012+1080        the grid shows x 34+1012i … 34+1012(i+1): no jump at the seams.
 * In the feed each post shows 34 px of its neighbour's picture on the shared side; that is expected.
 *
 * usage: node banner.js <page.html[?query]> [--out dir] [--name stem] [--below a.jpg,b.jpg,c.jpg] [--quality 95]
 *        node banner.js --sheet <dir> [--kind row|profile] [--out file.jpg] [--cols 2]
 *
 * Writes  <stem>-1.jpg <stem>-2.jpg <stem>-3.jpg   the three posts, grid order (1 = left; post 3 first, 1 last)
 *         <stem>-pano.jpg                          the whole panorama
 *         <stem>-row.jpg                           the profile's top row as the grid shows it (3:4 crops, 3 px gaps)
 *         <stem>-profile.jpg                       a phone profile with the new row above the row under it (--below)
 * Lint (printed, exit code 1 on errors): text crossing a seam (x 1046 / 2058, ±10 px) or sitting in the 34 px bleed is an
 * error; text within 40 px of a seam or 50 px of the top or bottom is a warning. Mark decorative text with data-lint-ignore.
 * A page that draws with script sets window.bannerReady = false first and true when it is done.
 */
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const W = 3104, H = 1350, TILE = 1080, STEP = 1012, BLEED = 34, SEAMS = [1046, 2058];
const A = { _: [] };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith("--")) { A._.push(a); continue; }
  const k = a.slice(2), n = process.argv[i + 1];
  if (n === undefined || n.startsWith("--")) A[k] = true; else { A[k] = n; i++; }
}
const LIVE = path.resolve(__dirname, "../../live");
const LAUNCH = { args: ["--force-color-profile=srgb", "--font-render-hinting=none", "--allow-file-access-from-files"] };
const url = (p) => pathToFileURL(path.resolve(p)).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function rowHtml(files, width) {
  const gap = 3, w = (width - 2 * gap) / 3, h = w * 4 / 3;
  return `<div style="display:flex;gap:${gap}px;width:${width}px">` + files.map((f) =>
    `<div style="width:${w}px;height:${h}px;background:#ddd url('${url(f)}') center/cover no-repeat"></div>`).join("") + `</div>`;
}

async function shoot(browser, html, w, h, file, q) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const tmp = file.replace(/\.jpg$/, ".tmp.html");   // a file page may load local images; an in-memory one may not
  fs.writeFileSync(tmp, html);
  await page.goto(url(tmp), { waitUntil: "load" });
  fs.unlinkSync(tmp);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, type: "jpeg", quality: q, fullPage: true });
  await page.close();
}

const PROFILE_FONT = `font-family:Inter,'Helvetica Neue',Arial,sans-serif;`;
function profileHtml(rows, mark) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face{font-family:Inter;font-weight:400;src:url('${url(path.resolve(__dirname, "../../social/assets/fonts/inter-latin-400-normal.woff2"))}')}
    @font-face{font-family:Inter;font-weight:600;src:url('${url(path.resolve(__dirname, "../../social/assets/fonts/inter-latin-600-normal.woff2"))}')}
    body{margin:0;background:#fff;${PROFILE_FONT}color:#111}
    .top{display:flex;align-items:center;gap:44px;padding:40px 40px 18px}
    .av{width:170px;height:170px;border-radius:50%;border:2px solid #e3e3e3;display:grid;place-items:center;background:#fff}
    .av img{width:112px}
    .st{display:flex;gap:56px;font-size:30px}.st b{display:block;font-size:36px;font-weight:600}
    .nm{padding:0 40px 26px;font-size:30px;font-weight:600}
    .tabs{display:flex;justify-content:space-around;border-top:1px solid #e6e6e6;padding:22px 0 18px;font-size:26px;color:#999}
    .tabs b{color:#111;font-weight:600}
  </style></head><body>
    <div class="top"><div class="av"><img src="${url(mark)}"></div>
      <div class="st"><span><b>prohost.app</b>profile preview</span></div></div>
    <div class="nm">ProHost</div>
    <div class="tabs"><b>Posts</b><span>Reels</span><span>Tagged</span></div>
    ${rows.map((r) => rowHtml(r, 1080)).join('<div style="height:3px"></div>')}
  </body></html>`;
}

async function banner() {
  const page0 = A._[0];
  if (!page0) { console.error("usage: node banner.js <page.html[?query]> [--out dir] [--name stem] [--below a,b,c]"); process.exit(2); }
  const [file, query] = page0.split("?");
  const stem = A.name || path.basename(file, ".html");
  const out = path.resolve(A.out || path.join(path.dirname(file), "out"));
  fs.mkdirSync(out, { recursive: true });
  const q = Number(A.quality || 95);
  const below = String(A.below || "post04.jpg,post05.jpg,post06.jpg").split(",").map((f) => (path.isAbsolute(f) || fs.existsSync(f) ? f : path.join(LIVE, f)));

  const browser = await chromium.launch(LAUNCH);
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(url(file) + (query ? "?" + query : ""), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.bannerReady !== false, null, { timeout: 30000 });
  await page.waitForTimeout(200);

  const lint = await page.evaluate(({ SEAMS, W, H, BLEED }) => {
    const res = { errors: [], warnings: [], size: null };
    const pano = document.querySelector(".pano");
    if (!pano) { res.errors.push("no .pano element"); return res; }
    const pr = pano.getBoundingClientRect();
    res.size = [Math.round(pr.width), Math.round(pr.height)];
    const walker = document.createTreeWalker(pano, NodeFilter.SHOW_TEXT);
    const seen = new Map();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const el = n.parentElement;
      if (el.closest("[data-lint-ignore], script, style, title, defs")) continue;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      // HTML text wider than its own box (clipped by a parent's overflow or clip-path, or just spilling out)
      for (let b = el; b && b !== pano && !(b instanceof SVGElement); b = b.parentElement) {
        if (getComputedStyle(b).display === "inline") continue;
        if (b.scrollWidth > b.clientWidth + 2) { const k = "overflow" + n.nodeValue; if (!seen.has(k)) { seen.set(k, 1); res.errors.push(`"${n.nodeValue.trim().slice(0, 32)}" is wider than its box (${b.scrollWidth} > ${b.clientWidth} px)`); } }
        break;
      }
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        if (b.width < 1 || b.height < 1) continue;
        const x0 = b.left - pr.left, x1 = b.right - pr.left, y0 = b.top - pr.top, y1 = b.bottom - pr.top;
        const label = n.nodeValue.trim().slice(0, 32);
        const add = (kind, msg) => { const k = kind + msg + label; if (!seen.has(k)) { seen.set(k, 1); res[kind].push(`"${label}" ${msg}`); } };
        for (const s of SEAMS) {
          if (x0 < s + 10 && x1 > s - 10) add("errors", `crosses the seam at x ${s} (${Math.round(x0)}–${Math.round(x1)})`);
          else if (x0 < s + 40 && x1 > s - 40) add("warnings", `is within 40 px of the seam at x ${s}`);
        }
        if (x0 < BLEED || x1 > W - BLEED) add("errors", `sits in the 34 px bleed (${Math.round(x0)}–${Math.round(x1)})`);
        if (y0 < 50 || y1 > H - 50) add("warnings", `is within 50 px of the top or bottom edge`);
      }
    }
    return res;
  }, { SEAMS, W, H, BLEED });
  if (lint.size && (lint.size[0] !== W || lint.size[1] !== H)) lint.errors.push(`.pano is ${lint.size.join("x")}, expected ${W}x${H}`);
  for (const e of errs) lint.errors.push("page error: " + e);

  const panoPng = path.join(out, `${stem}-pano.png`);
  await page.screenshot({ path: panoPng, clip: { x: 0, y: 0, width: W, height: H } });
  await page.screenshot({ path: path.join(out, `${stem}-pano.jpg`), type: "jpeg", quality: 90, clip: { x: 0, y: 0, width: W, height: H } });
  const tiles = [];
  for (let i = 0; i < 3; i++) {
    const f = path.join(out, `${stem}-${i + 1}.jpg`);
    await page.screenshot({ path: f, type: "jpeg", quality: q, clip: { x: i * STEP, y: 0, width: TILE, height: H } });
    tiles.push(f);
  }
  await page.close();

  await shoot(browser, `<body style="margin:0;background:#fff">${rowHtml(tiles, 1620)}</body>`, 1620, 720, path.join(out, `${stem}-row.jpg`), 90);
  const mark = path.resolve(__dirname, "../../social/assets/mark.png");
  await shoot(browser, profileHtml([tiles, below], mark), 1080, 1400, path.join(out, `${stem}-profile.jpg`), 90);
  await browser.close();
  fs.unlinkSync(panoPng);

  console.log(`${stem}: lint ${lint.errors.length} errors / ${lint.warnings.length} warnings`);
  for (const e of lint.errors) console.log("  ERROR " + e);
  for (const w of lint.warnings) console.log("  warn  " + w);
  console.log(`  wrote ${out}/${stem}-{1,2,3,pano,row,profile}.jpg`);
  process.exitCode = lint.errors.length ? 1 : 0;
}

async function sheet() {
  const dir = path.resolve(A.sheet === true ? "." : A.sheet);
  const kind = A.kind || "row";
  const cols = Number(A.cols || 2);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(`-${kind}.jpg`)).sort();
  if (!files.length) { console.error(`no *-${kind}.jpg in ${dir}`); process.exit(2); }
  const cw = kind === "row" ? 1000 : 600;
  const cells = files.map((f) => {
    const label = f.replace(`-${kind}.jpg`, "").replace(/^c(\d+)-/, (m, n) => `${Number(n)} · `).replace(/-/g, " ");
    return `<figure style="margin:0"><img src="${url(path.join(dir, f))}" style="width:${cw}px;display:block">
      <figcaption style="font:600 30px Inter,Arial,sans-serif;padding:12px 4px 0;color:#111">${esc(label)}</figcaption></figure>`;
  }).join("");
  const html = `<body style="margin:0;background:#fff;padding:40px"><div style="display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:44px 40px">${cells}</div></body>`;
  const out = path.resolve(A.out || path.join(dir, `sheet-${kind}.jpg`));
  const browser = await chromium.launch(LAUNCH);
  await shoot(browser, html, cols * cw + (cols - 1) * 40 + 80, 400, out, 85);
  await browser.close();
  console.log(`sheet: ${files.length} images → ${out}`);
}

(A.sheet ? sheet() : banner()).catch((e) => { console.error(e); process.exit(1); });
