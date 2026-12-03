#!/usr/bin/env node
/* Instagram cover test: shows a Reel cover or a post where people meet it, at phone size (390 px wide):
 *   - the profile grid (3:4 tiles, centre crop), on light and dark, between its neighbours
 *   - the Reels tab (9:16 tiles)                                        (9:16 covers)
 *   - full screen with the app's chrome: top bar, right-hand buttons, handle, caption line (9:16 covers)
 *   - the home feed with the caption's first ~125 characters and "more" (4:5 posts)
 * Read the PNG it writes: the cover's words must read in the small grid tile, nothing important may sit under the
 * buttons or the caption, and the caption's visible start must carry the hook.
 *
 * usage: node covertest.js <cover.png|jpg> [--caption "First line of the caption…"] [--handle prohost.app]
 *                          [--grid prev1.png,prev2.png,…] [--reels reel1.png,…] [--out <file.png>]
 * --grid:  up to 5 of your latest grid images (newest first) to see the new tile next to them.
 * --reels: up to 5 of your latest Reel covers (9:16) for the Reels tab (grid posts don't appear there).
 * Rhythm: with --grid, it compares the cover's brightness (the part the grid shows) with the newest tile. The @prohost.app
 * grid alternates navy and paper, so the same kind twice in a row prints a warning (exit code stays 0).
 */
"use strict";
const { chromium } = require("playwright");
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

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const dataUrl = (f) => "data:image/" + (/\.jpe?g$/i.test(f) ? "jpeg" : "png") + ";base64," + fs.readFileSync(path.resolve(f)).toString("base64");
const fontDir = path.resolve(__dirname, "../../social/assets/fonts");
const coverFile = path.resolve(A._[0]);
const cover = dataUrl(coverFile);
const list = (v) => (v ? String(v).split(",") : []).filter(Boolean).slice(0, 5).map(dataUrl);
const neighbours = list(A.grid);
const reels = list(A.reels);
const handle = esc(A.handle || "your.handle");
const caption = String(A.caption || "Caption's first line goes here, it carries the hook");
const rtl = /[֐-ࣿ]/.test(caption);

(async () => {
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const probe = await browser.newPage();
  // Size of the cover, and the mean brightness (0 black … 1 white) of what the grid shows of each image: its centre 3:4.
  const { w, h, lum } = await probe.evaluate(async (srcs) => {
    const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
    const luma = (img) => {
      const W = img.naturalWidth, H = img.naturalHeight, ch = Math.min(H, W * 4 / 3), y0 = (H - ch) / 2;
      const c = document.createElement("canvas"); c.width = 48; c.height = 64;
      const g = c.getContext("2d"); g.drawImage(img, 0, y0, W, ch, 0, 0, 48, 64);
      const d = g.getImageData(0, 0, 48, 64).data; let s = 0;
      for (let k = 0; k < d.length; k += 4) s += (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
      return s / (d.length / 4);
    };
    const imgs = await Promise.all(srcs.map(load));
    return { w: imgs[0].naturalWidth, h: imgs[0].naturalHeight, lum: imgs.map(luma) };
  }, [cover, ...neighbours.slice(0, 1)]);
  await probe.close();
  const ratio = h / w;
  const reel = ratio > 1.6; // 9:16 (Reel / Story) vs 4:5 or square (post)
  const kind = (l) => (l < 0.5 ? "dark (navy)" : "light (paper)");
  let rhythm = "";
  if (lum.length > 1) {
    const same = (lum[0] < 0.5) === (lum[1] < 0.5);
    rhythm = same
      ? `rhythm: WARNING the cover is ${kind(lum[0])} like the newest grid tile (${lum[0].toFixed(2)} vs ${lum[1].toFixed(2)}); the grid alternates navy and paper: switch the theme (?theme=${lum[1] < 0.5 ? "light" : "dark"})`
      : `rhythm: OK the cover is ${kind(lum[0])}, the newest grid tile is ${kind(lum[1])} (${lum[0].toFixed(2)} vs ${lum[1].toFixed(2)})`;
  }

  const tile = (src, mark) => `<div class="tile${mark ? " me" : ""}">${src ? `<img src="${src}">` : ""}</div>`;
  const gridTiles = [tile(cover, true), ...neighbours.map((s) => tile(s)), ...Array.from({ length: Math.max(0, 5 - neighbours.length) }, () => tile(null))];
  const grid = (theme) => `
    <section class="${theme}"><h2>Profile grid · ${theme}</h2>
      <div class="phone"><div class="prof"><div class="av"></div><div><b>${handle}</b><div class="m">posts · followers · following</div></div></div>
      <div class="grid">${gridTiles.join("")}</div></div>
      <p class="note">Grid tiles are 3:4: ${reel ? "the cover loses 240 px at the top and bottom" : "the post loses about 34 px at each side"}.</p>
    </section>`;
  const reelsTab = `
    <section class="light"><h2>Reels tab</h2>
      <div class="phone"><div class="rgrid">${[cover, ...reels].map((s, i) => `<div class="rt${i ? "" : " me"}"><img src="${s}"><span class="plays">▶ 12.4K</span></div>`).join("")}
      ${Array.from({ length: Math.max(0, 5 - reels.length) }, () => '<div class="rt"></div>').join("")}</div></div>
      <p class="note">The view count sits bottom-left of each tile.</p>
    </section>`;
  const full = `
    <section class="dark"><h2>Full screen · app chrome</h2>
      <div class="screen"><img src="${cover}">
        <div class="top">Reels</div>
        <div class="side"><i></i><i></i><i></i><i></i><i class="sq"></i></div>
        <div class="bottom"><div class="who"><span class="av s"></span><b>${handle}</b><span class="follow">Follow</span></div>
          <div class="cap" dir="${rtl ? "rtl" : "ltr"}">${esc(caption)}</div><div class="audio">♫ Original audio</div></div>
      </div>
      <p class="note">Words under the buttons or the caption area are lost.</p>
    </section>`;
  const visible = caption.length > 125 ? esc(caption.slice(0, 125).replace(/\s+\S*$/, "")) + "… <span class='more'>more</span>" : esc(caption);
  const feed = `
    <section class="light"><h2>Home feed</h2>
      <div class="phone"><div class="who f"><span class="av s"></span><b>${handle}</b></div>
        <div class="post" style="aspect-ratio:${w}/${h}"><img src="${cover}"></div>
        <div class="acts">♡ ◯ ➤</div>
        <div class="fcap" dir="${rtl ? "rtl" : "ltr"}"><b>${handle}</b> ${visible}</div></div>
      <p class="note">About 125 characters show before "more" (${caption.length} in this caption).</p>
    </section>`;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:400;src:url("file://${fontDir}/inter-latin-400-normal.woff2")}
@font-face{font-family:Inter;font-weight:600;src:url("file://${fontDir}/inter-latin-600-normal.woff2")}
@font-face{font-family:Cairo;font-weight:600;src:url("file://${fontDir}/cairo-arabic-600-normal.woff2");unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
body{margin:0;display:flex;align-items:flex-start;font-family:Inter,Cairo,sans-serif;background:#e5e7eb}
section{padding:18px 20px 22px;width:390px}
.light{background:#fff;color:#0f0f0f}.dark{background:#000;color:#f5f5f5}
h2{font-size:12px;font-weight:600;opacity:.55;margin:0 0 12px;text-transform:uppercase;letter-spacing:.06em}
.note{font-size:11px;opacity:.6;margin:10px 0 0;line-height:1.4}
.phone{width:390px}
.prof{display:flex;gap:12px;align-items:center;margin-bottom:12px;font-size:14px}.m{font-size:11px;opacity:.6;margin-top:2px}
.av{width:54px;height:54px;border-radius:50%;background:#9aa4b2;flex:none}.av.s{width:28px;height:28px;display:inline-block;vertical-align:middle}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}
.tile{aspect-ratio:3/4;background:#c9ced6;overflow:hidden;position:relative}.dark .tile{background:#2a2a2a}
.tile img,.rt img,.post img,.screen>img{width:100%;height:100%;object-fit:cover;display:block}
.tile.me{outline:3px solid #f25f4c;outline-offset:-3px;z-index:1}
.rgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}
.rt{aspect-ratio:9/16;background:#c9ced6;position:relative;overflow:hidden}.rt.me{outline:3px solid #f25f4c;outline-offset:-3px}
.plays{position:absolute;left:6px;bottom:5px;color:#fff;font-size:11px;font-weight:600;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.screen{position:relative;width:390px;aspect-ratio:9/16;overflow:hidden;border-radius:12px;color:#fff}
.top{position:absolute;top:14px;left:16px;font-weight:600;font-size:18px;text-shadow:0 1px 4px rgba(0,0,0,.6)}
.side{position:absolute;right:12px;bottom:110px;display:flex;flex-direction:column;gap:18px}
.side i{width:26px;height:26px;border-radius:50%;border:2.5px solid #fff;display:block;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))}
.side i.sq{border-radius:6px;width:24px;height:24px;background:#888}
.bottom{position:absolute;left:14px;right:60px;bottom:16px;text-shadow:0 1px 4px rgba(0,0,0,.7);font-size:13px}
.who{display:flex;align-items:center;gap:8px;font-size:13px}.who.f{margin-bottom:8px}
.follow{border:1px solid rgba(255,255,255,.8);border-radius:6px;padding:2px 8px;font-size:12px}
.cap{margin-top:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:280px}
.audio{margin-top:6px;font-size:12px;opacity:.9}
.post{width:390px;overflow:hidden;background:#ddd}
.acts{font-size:20px;margin:8px 2px;letter-spacing:8px}
.fcap{font-size:13px;line-height:1.4}.more{opacity:.55}
</style></head><body>${grid("light")}${grid("dark")}${reel ? reelsTab + full : feed}</body></html>`;

  const page = await browser.newPage({ viewport: { width: 4 * 430, height: 400 }, deviceScaleFactor: 2 });
  const tmp = path.join(path.dirname(coverFile), ".covertest.html");
  fs.writeFileSync(tmp, html);
  await page.goto("file://" + tmp);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => {}))); });
  const width = await page.evaluate(() => Math.ceil(document.body.scrollWidth));
  await page.setViewportSize({ width, height: 400 });
  const out = path.resolve(A.out || coverFile.replace(/\.(png|jpe?g)$/i, "") + "_covertest.png");
  await page.screenshot({ path: out, fullPage: true });
  fs.unlinkSync(tmp);
  await browser.close();
  console.log(out);
  if (rhythm) console.log(rhythm);
})().catch((e) => { console.error(e); process.exit(1); });
