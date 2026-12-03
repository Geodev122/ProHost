// Contact sheet: a grid of stills with timestamps, the safe zone (dashed) and lint boxes (red = error, amber = warn).
// Transparent stills sit on a checkerboard so halos and stray pixels show. Used by render.js and contact.js.
"use strict";
const fs = require("fs");
const path = require("path");
const url = require("url");

async function buildSheet(browser, items, outPath, o) {
  const W = o.W, H = o.H;
  const cols = o.cols || (W >= H ? 3 : 4);
  const tw = o.thumbW || (W >= H ? 520 : 300);
  const k = tw / W, th = Math.round(H * k);
  const checker = o.checker
    ? "background: repeating-conic-gradient(#bfc6d1 0 25%, #8d96a3 0 50%) 0 0 / 24px 24px;"
    : "background:#000;";
  const cells = items
    .map((it) => {
      const boxes = (it.boxes || [])
        .map((b) => `<div class="b ${b.sev}" style="left:${b.x * k}px;top:${b.y * k}px;width:${Math.max(2, b.w * k)}px;height:${Math.max(2, b.h * k)}px"></div>`)
        .join("");
      const s = o.safe;
      const safe = s ? `<div class="safe" style="left:${s.left * k}px;top:${s.top * k}px;width:${(s.right - s.left) * k}px;height:${(s.bottom - s.top) * k}px"></div>` : "";
      const n = (it.boxes || []).length;
      return `<figure><div class="f" style="width:${tw}px;height:${th}px;${checker}"><img src="${url.pathToFileURL(it.file).href}" style="width:${tw}px;height:${th}px">${safe}${boxes}</div>
        <figcaption><b>${it.label}</b>${n ? ` <span class="n">${n} issue${n > 1 ? "s" : ""}</span>` : ""}</figcaption></figure>`;
    })
    .join("");
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:16px;background:#111827;font:600 15px/1.3 "DejaVu Sans",sans-serif;color:#e5e7eb}
    h1{font-size:17px;margin:0 0 12px} .g{display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:14px}
    figure{margin:0} .f{position:relative;overflow:hidden;border-radius:6px} img{display:block;position:absolute;inset:0}
    .b{position:absolute;outline:2px solid #ef4444;background:rgba(239,68,68,.15)} .b.warn{outline-color:#f59e0b;background:rgba(245,158,11,.12)}
    .safe{position:absolute;outline:1.5px dashed rgba(56,189,248,.85)} figcaption{margin-top:6px} .n{color:#fca5a5}
  </style><h1>${o.title || ""}</h1><div class="g">${cells}</div>`;
  const tmp = outPath + ".html";
  fs.writeFileSync(tmp, html);
  const page = await browser.newPage({ viewport: { width: 32 + cols * tw + (cols - 1) * 14, height: 200 }, deviceScaleFactor: 1 });
  await page.goto(url.pathToFileURL(path.resolve(tmp)).href);
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete));
  await page.screenshot({ path: outPath, fullPage: true });
  await page.close();
  fs.unlinkSync(tmp);
  return outPath;
}

module.exports = { buildSheet };
