#!/usr/bin/env node
// Text-only check of the interactive 3D building on / and /ar (public/home3d.css + public/home3d.js). No screenshots: it reads
// bounding boxes, elementFromPoint, overflow and console errors in headless Chromium and exits 1 on any problem.
//   node scripts/website/check-home3d.js
// Checks, per page and screen width (320 to 1280 px, touch and mouse):
//   - the building is built (6 rooms), the page has no horizontal scroll and no script error;
//   - every room label is on top at its own centre (clickable), and nothing pokes out of the scene;
//   - the booking chips and the pin never cover a label, each other or the scene edge at any idle pose (sway and hover range)
//     with and without the tour's floor lift;
//   - a first tap on a room shows its card, a second opens its landing page;
//   - with motion allowed the scroll reveal runs; without JS the old hero (phone or photo) stays.
// Run it after any change to the building, its labels, the chips or the scene sizes.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const PUB = path.join(__dirname, "..", "..", "public");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp4": "video/mp4", ".json": "application/json" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  let f = path.join(PUB, p);
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html"; // clean URLs, as on the host
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(data);
  });
});

const WIDTHS = [
  ["desktop", { width: 1280, height: 900 }], ["wide", { width: 1181, height: 800 }], ["mid", { width: 1024, height: 768 }],
  ["tablet", { width: 820, height: 1180 }], ["phone", { width: 390, height: 844 }, true], ["small", { width: 360, height: 740 }, true],
  ["xs", { width: 320, height: 640 }, true],
];

async function checkWidth(browser, base, pagePath, name, viewport, touch, problems) {
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce", hasTouch: !!touch, isMobile: !!touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("response", r => { if (r.url().startsWith(base) && r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  await page.goto(base + pagePath, { waitUntil: "load" });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const s = document.querySelector(".b3"); if (s) s.scrollIntoView({ block: "center", behavior: "instant" }); });
  await page.waitForTimeout(300);
  const tag = `${pagePath} ${name}`;
  const res = await page.evaluate(() => {
    const scene = document.querySelector(".b3");
    if (!scene) return { missing: true };
    const world = scene.querySelector(".world"), sb = scene.getBoundingClientRect(), floors = [...scene.querySelectorAll(".fl")];
    const R = e => e.getBoundingClientRect();
    const inter = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const outside = r => r.left < sb.left - 1 || r.right > sb.right + 1 || r.top < sb.top - 1 || r.bottom > sb.bottom + 1;
    const out = [];
    const rooms = scene.querySelectorAll(".rm").length;
    const labels = [...scene.querySelectorAll(".lb")];
    labels.forEach(l => {
      const r = R(l), top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      if (!top || top.closest(".lb") !== l) out.push("label not on top: " + l.textContent);
      if (outside(r)) out.push("label outside the scene: " + l.textContent);
    });
    const chips = [...scene.querySelectorAll(".ch")].filter(c => getComputedStyle(c).display !== "none");
    const seen = new Set();
    for (const rz of [-46, -42, -38, -34, -30]) for (const rx of [56, 58, 60]) for (const lift of [0, 34]) {
      world.style.setProperty("--rz", rz + "deg"); world.style.setProperty("--rx", rx + "deg");
      floors.forEach((f, i) => { f.style.transform = "translateZ(" + (i * 140 + (i ? lift : 0)) + "px)"; });
      scene.querySelector(".pinb").style.setProperty("--bz", (280 + lift + 64) + "px");
      const marks = [...scene.querySelectorAll(".lb, .pin")];
      chips.forEach((c, ci) => {
        const r = R(c), msg = [];
        if (outside(r)) msg.push("chip " + ci + " outside the scene");
        marks.forEach(m => { if (inter(r, R(m))) msg.push("chip " + ci + " covers " + (m.textContent || "the pin")); });
        chips.forEach((d, di) => { if (di > ci && inter(r, R(d))) msg.push("chips " + ci + " and " + di + " overlap"); });
        msg.forEach(m => { const k = m + " (pose " + rz + "/" + rx + ", lift " + lift + ")"; if (!seen.has(m)) { seen.add(m); out.push(k); } });
      });
    }
    return { rooms, chips: chips.length, overflowX: document.scrollingElement.scrollWidth - innerWidth, out };
  });
  if (res.missing) { problems.push(tag + ": no 3D scene"); await ctx.close(); return; }
  if (res.rooms !== 6) problems.push(`${tag}: ${res.rooms} rooms, expected 6`);
  if (res.overflowX > 0) problems.push(`${tag}: horizontal scroll of ${res.overflowX}px`);
  res.out.forEach(m => problems.push(`${tag}: ${m}`));
  // Tap a room twice: the card first, then its landing page.
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector(".b3").scrollIntoView({ block: "center", behavior: "instant" })); await page.waitForTimeout(300);
  const href = touch ? "/clinic-room-rental" : "/training-room-rental";
  const lb = page.locator(`.b3 .rm[href="${href}"] .lb`);
  await lb.click(); await page.waitForTimeout(200);
  const card = await page.evaluate(() => document.querySelector(".b3-card").textContent);
  const cardLink = await page.evaluate(() => { const a = document.querySelector(".b3-card a"); return a && a.getAttribute("href"); });
  if (cardLink !== href) problems.push(`${tag}: first tap did not show the room's card (card link ${cardLink})`);
  await lb.click(); await page.waitForTimeout(700);
  if (!page.url().endsWith(href)) problems.push(`${tag}: second tap did not open ${href} (at ${page.url()})`);
  errors.forEach(e => problems.push(`${tag}: ${e}`));
  console.log(`${tag}: ${res.rooms} rooms, ${res.chips} chips, card "${card.slice(0, 40)}…"`);
  await ctx.close();
}

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const problems = [];
  for (const pagePath of ["/", "/ar"]) {
    for (const [name, vp, touch] of WIDTHS) await checkWidth(browser, base, pagePath, name, vp, touch, problems);
    // Motion allowed: the intro settles, the chips fade in, the scroll reveal runs.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push("pageerror: " + e.message));
    await page.goto(base + pagePath, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    const chipsIn = await page.evaluate(() => !!document.querySelector(".b3-chips.in"));
    if (!chipsIn) problems.push(`${pagePath} motion: the chips did not fade in after the intro`);
    const rv = await page.evaluate(async () => {
      const all = [...document.querySelectorAll(".rv")];
      if (!all.length) return { total: 0, shown: 0 };
      all[all.length - 1].scrollIntoView({ block: "center" });
      await new Promise(r => setTimeout(r, 1500));
      return { total: all.length, shown: document.querySelectorAll(".rv.in").length };
    });
    if (rv.total && !rv.shown) problems.push(`${pagePath} motion: nothing revealed after scrolling`);
    errors.forEach(e => problems.push(`${pagePath} motion: ${e}`));
    console.log(`${pagePath} motion: chips in ${chipsIn}, revealed ${rv.shown}/${rv.total}`);
    await ctx.close();
    // Without JS the old hero stays and nothing overflows.
    const nojs = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await nojs.newPage();
    await p.goto(base + pagePath, { waitUntil: "load" });
    const nj = await p.evaluate(() => {
      const f = document.querySelector(".hero-visual > .phone, .hero-visual > .hero-img");
      return { fallback: f ? getComputedStyle(f).display : "missing", scene: !!document.querySelector(".b3"), overflowX: document.scrollingElement.scrollWidth - innerWidth };
    });
    if (nj.fallback === "none" || nj.fallback === "missing" || nj.scene || nj.overflowX > 0) problems.push(`${pagePath} no-JS: ${JSON.stringify(nj)}`);
    console.log(`${pagePath} no-JS: hero ${nj.fallback}`);
    await nojs.close();
  }
  await browser.close();
  server.close();
  if (problems.length) { console.log(`\n${problems.length} problem(s):\n` + problems.map(p => "  - " + p).join("\n")); process.exit(1); }
  console.log("\nhome3d: OK");
})().catch(e => { console.error(e); server.close(); process.exit(1); });
