#!/usr/bin/env node
/* Thumbnail + title test: shows a thumbnail with its title where viewers meet it (home feed, search row, "up next"
 * column), on a light and a dark feed, down to 168x94 px, with a duration badge in the corner. Read the PNG it writes:
 * if the thumbnail's text can't be read at the smallest size or the badge covers it, change the thumbnail.
 *
 * usage: node thumbtest.js <thumb.png|jpg> --title "Title" [--channel "Channel"] [--views "12K views · 2 days ago"]
 *                          [--badge 8:42] [--out <file.png>]
 *        several candidates side by side: node thumbtest.js a.png b.png --title "A" --title2 "B" ...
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
if (!A._.length || !A.title) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]); process.exit(1); }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fontDir = path.resolve(__dirname, "../../social/assets/fonts");
const cands = A._.map((f, i) => ({
  src: "data:image/" + (/\.jpe?g$/i.test(f) ? "jpeg" : "png") + ";base64," + fs.readFileSync(path.resolve(f)).toString("base64"),
  title: A[i ? "title" + (i + 1) : "title"] || A.title,
  name: path.basename(f),
}));
const channel = A.channel || "Channel name";
const meta = A.views || "12K views · 2 days ago";
const badge = A.badge || "8:42";

const thumb = (c, w) => `<div class="th" style="width:${w}px;height:${Math.round((w * 9) / 16)}px"><img src="${c.src}"><span class="badge">${esc(badge)}</span></div>`;
const column = (c, theme) => `
  <section class="${theme}">
    <h2>${theme} · ${esc(c.name)}</h2>
    <div class="label">Home feed (phone width)</div>
    <div class="home">${thumb(c, 360)}
      <div class="row"><div class="av"></div><div><div class="t t2">${esc(c.title)}</div><div class="m">${esc(channel)} · ${esc(meta)}</div></div></div>
    </div>
    <div class="label">Search</div>
    <div class="row">${thumb(c, 246)}<div><div class="t t2">${esc(c.title)}</div><div class="m">${esc(meta)}</div><div class="m">${esc(channel)}</div></div></div>
    <div class="label">Up next (smallest)</div>
    <div class="row">${thumb(c, 168)}<div><div class="t t2 s">${esc(c.title)}</div><div class="m">${esc(channel)}</div></div></div>
    <div class="label">Title length: ${c.title.length} characters${c.title.length > 55 ? " (over 55: may be cut on phones)" : ""}</div>
  </section>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:400;src:url("file://${fontDir}/inter-latin-400-normal.woff2")}
@font-face{font-family:Inter;font-weight:600;src:url("file://${fontDir}/inter-latin-600-normal.woff2")}
@font-face{font-family:Cairo;font-weight:600;src:url("file://${fontDir}/cairo-arabic-600-normal.woff2");unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
body{margin:0;display:flex;font-family:Inter,Cairo,sans-serif}
section{width:420px;padding:20px 24px 28px}
.light{background:#fff;color:#0f0f0f}.dark{background:#0f0f0f;color:#f1f1f1}
h2{font-size:13px;font-weight:600;opacity:.55;margin:0 0 14px;text-transform:uppercase;letter-spacing:.06em}
.label{font-size:11px;opacity:.5;margin:18px 0 8px;text-transform:uppercase;letter-spacing:.06em}
.th{position:relative;flex:none;border-radius:10px;overflow:hidden;background:#888}
.th img{width:100%;height:100%;object-fit:cover;display:block}
.badge{position:absolute;right:5px;bottom:5px;background:rgba(0,0,0,.8);color:#fff;font-size:11px;font-weight:600;padding:1px 4px;border-radius:4px}
.row{display:flex;gap:10px;align-items:flex-start}.home .row{margin-top:10px}
.av{flex:none;width:34px;height:34px;border-radius:50%;background:#9aa4b2}
.t{font-size:15px;font-weight:600;line-height:1.35}.t.s{font-size:13px}
.t2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.m{font-size:12px;opacity:.65;margin-top:3px}
</style></head><body>${cands.map((c) => column(c, "light") + column(c, "dark")).join("")}</body></html>`;

(async () => {
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 840 * cands.length, height: 400 }, deviceScaleFactor: 2 });
  const tmp = path.join(path.dirname(path.resolve(A._[0])), ".thumbtest.html");
  fs.writeFileSync(tmp, html);
  await page.goto("file://" + tmp);
  await page.evaluate(() => document.fonts.ready);
  const out = path.resolve(A.out || A._[0].replace(/\.(png|jpe?g)$/i, "") + "_thumbtest.png");
  await page.screenshot({ path: out, fullPage: true });
  fs.unlinkSync(tmp);
  await browser.close();
  console.log(out);
})().catch((e) => { console.error(e); process.exit(1); });
