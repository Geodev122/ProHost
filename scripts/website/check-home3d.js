#!/usr/bin/env node
// Text-only check of the home page in both languages (made by home.js) and of its own 3D, films and words. Exits 1 on any problem.
//   node scripts/website/check-home3d.js          needs Playwright's Chromium; the films need Chrome itself (H.264), used when it is there
// - / and /ar are the same page: same parts, classes, pictures and links in the same order; the Arabic one holds no English sentence;
// - no claim that is over or not true (WORDS) on any page of the site;
// - 320 to 1440 px: no sideways scroll; the building's names stand on their floors, never over each other, a note or the edge; they can be tapped:
//   the first tap tells about the room, the second opens its page;
// - the 3D comes in by itself over the pictures, without moving the page; names stay apart however the building turns; drag, tap, lost graphics;
// - it stays a picture with motion off, data saver, no graphics chip, no scripts;
// - the films start by themselves without a tap, muted, also when the phone first refuses; with motion off they wait.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const PUB = path.join(__dirname, "..", "..", "public"), bad = [], say = (ok, what) => { if (!ok) bad.push(what); };
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp4": "video/mp4" };
const server = http.createServer((q, r) => {
  let f = path.join(PUB, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith(path.sep)) f += "index.html"; if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html";
  if (!f.startsWith(PUB) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const size = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ""), head = { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Accept-Ranges": "bytes" };
  if (m) { const a = +m[1], b = m[2] ? +m[2] : size - 1; r.writeHead(206, { ...head, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r); }
  r.writeHead(200, { ...head, "Content-Length": size }); fs.createReadStream(f).pipe(r);
});

/** Claims that ended or are not what the app does (owner, 1 Jan 2027: booking is no longer advertised as free; checked against the code). */
const WORDS = [/free[\s ]*to[\s ]*(book|download)/i, /book(ing)?[^.<]{0,30}\b(is|are|for) free\b/i, /\bfree for professionals/i, /مجان/, /phone[- ]verified|verified (phone|professionals)|أرقام هاتف موث|مهنيين موث/i, /red ?december|months free|first year free/i, /every week for|weekly pattern|regular weekly/i, /\bstudio\b/i];
function words() {
  for (const f of fs.readdirSync(PUB).filter((f) => f.endsWith(".html") && !/^(privacy|terms|admin|redeem|delete-account)/.test(f))) { const t = fs.readFileSync(path.join(PUB, f), "utf8"); WORDS.forEach((w) => { const m = w.exec(t); if (m) bad.push(`${f} says "${t.slice(Math.max(0, m.index - 30), m.index + 50).replace(/\s+/g, " ")}"`); }); }
}
async function same(browser, base) {
  const read = async (p) => { const c = await browser.newContext({ javaScriptEnabled: false }), g = await c.newPage(); await g.goto(base + p); const r = await g.evaluate(() => {
    const parts = [...document.body.querySelectorAll("*")].filter((e) => !e.closest("h1,h2,h3,p,li,summary,label,option,.chip,.copy,.offer-pill,.big,.note span,.brand,.nav nav,.foot nav,script") || e.matches("h1,h2,h3,p,li,summary,label,option,.chip")).map((e) => e.tagName + "." + e.className + (e.id ? "#" + e.id : "") + (e.dataset.model || e.dataset.room || "") + (e.matches("img") ? e.getAttribute("src").replace(/-(en|ar)\./, "-xx.") : "") + (e.matches("a") ? (e.getAttribute("href") || "").replace(/utm_campaign=\w+/, "").replace(/^\/(ar)?$/, "/home") : ""));
    const latin = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode.data.trim(), e = w.currentNode.parentElement; if (e.closest("script,[lang=en],[dir=ltr],.play,.hp")) continue; if ((t.match(/[A-Za-z]{3,}/g) || []).filter((x) => !/^(ProHost|Premium|Google|Play|App|Store|iPhone|iPad|Android|pro|host|tech|admin|WhatsApp)$/.test(x)).length) latin.push(t.slice(0, 60)); }
    return { parts, latin, links: document.querySelectorAll(".nav nav a").length, foot: document.querySelectorAll(".foot nav a").length, look: document.querySelector("style").textContent.length }; }); await c.close(); return r; };
  const [en, ar] = [await read("/"), await read("/ar")]; const i = en.parts.findIndex((x, k) => x !== ar.parts[k]);
  say(i < 0 && en.parts.length === ar.parts.length, `the two languages differ at part ${i}: "${en.parts[i]}" / "${ar.parts[i]}"`); say(en.links === ar.links && en.foot === ar.foot && en.look === ar.look, "the menus, footers or styles of the two languages differ"); ar.latin.forEach((t) => bad.push(`/ar holds English: "${t}"`));
  console.log(`same page: ${en.parts.length} parts, ${en.links} menu and ${en.foot} footer links in each language`);
}

const open = async (browser, url, { w = 390, h = 844, reduce = false, js = true, init, mobile = true } = {}) => {
  const phone = w < 901, c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone && mobile, hasTouch: phone, javaScriptEnabled: js, reducedMotion: reduce ? "reduce" : "no-preference" }); if (init) await c.addInitScript(init);
  const p = await c.newPage(); p.errors = []; p.seen = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_|Context Lost/i.test(m.text())) p.errors.push(m.text()); }); p.on("response", (r) => { p.seen.push(r.url()); if (/127\.0\.0\.1/.test(r.url()) && r.status() >= 400) p.errors.push(r.status() + " " + r.url()); });
  await p.goto(url, { waitUntil: "load" }); if (js) await p.evaluate(() => document.fonts.ready); return p;
};
const close = async (p, tag) => { p.errors.forEach((e) => bad.push(`${tag}: ${e}`)); await p.context().close(); };
/** Names and notes of the building: none over another, none past the page's edge. */
const APART = () => { const R = (e) => e.getBoundingClientRect(), on = (e) => getComputedStyle(e).display !== "none", out = [], all = [...document.querySelectorAll(".room"), ...[...document.querySelectorAll(".note")].filter(on)];
  all.forEach((a, i) => { const x = R(a), n = a.textContent.trim(); if (x.left < 0 || x.right > innerWidth) out.push(`"${n}" past the edge`); all.slice(i + 1).forEach((b) => { const y = R(b); if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) out.push(`"${n}" over "${b.textContent.trim()}"`); }); }); return out; };

async function widths(browser, base, p) {
  await Promise.all([[320, 640], [360, 740], [390, 844], [430, 932], [820, 1180], [1024, 768], [1180, 820], [1440, 900]].map(async ([w, h]) => {
    const g = await open(browser, base + p, { w, h, reduce: true, mobile: false }), tag = `${p} ${w}px`;
    const r = await g.evaluate((W) => ({ over: document.scrollingElement.scrollWidth - W, wide: [...document.querySelectorAll("main *, header *, footer *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > W + 1 || b.left < -1) && !e.closest(".b3-view, .hp, .inc-view, .menu"); }).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width || 0).slice(-6).map((e) => e.tagName + "." + e.className + Math.round(e.getBoundingClientRect().left) + ".." + Math.round(e.getBoundingClientRect().right)), nav: document.querySelector(".nav").clientHeight, rooms: document.querySelectorAll(".room").length, tall: [...document.querySelectorAll(".room")].some((e) => e.clientHeight > 34) }), w);
    say(r.over <= 0, `${tag}: sideways scroll of ${r.over}px: ${r.wide}`); say(r.nav < 76, `${tag}: the header wraps (${r.nav}px)`); say(r.rooms === 6 && !r.tall, `${tag}: room names ${r.rooms}`);
    (await g.evaluate(APART)).forEach((x) => bad.push(`${tag}: ${x}`));
    const room = g.locator('.room[data-room="therapy"]'); await room.click(); const link = await g.evaluate(() => { const a = document.querySelector(".b3-card a"); return a && a.getAttribute("href"); }); say(link === "/therapy-room-rental", `${tag}: the first tap does not tell about the room (${link})`);
    await room.click(); await g.waitForURL(/therapy-room-rental/, { timeout: 15000, waitUntil: "commit" }).catch(() => bad.push(`${tag}: the second tap does not open the room's page`)); await close(g, tag);
  }));
  console.log(`${p}: 8 widths`);
}
async function live(browser, base, p) {
  for (const [w, h] of [[390, 844], [320, 640], [1280, 900]]) {
    const tag = `3D ${p} ${w}px`, g = await open(browser, base + p + "?test3d=test", { w, h }), top = () => g.evaluate(() => Math.round(document.querySelector("#owners").getBoundingClientRect().top + scrollY)), before = await top();
    await g.evaluate(() => document.querySelector(".b3").scrollIntoView({ block: "center", behavior: "instant" })); await g.waitForSelector(".hero-visual.is-3d", { timeout: 60000 }); say(Math.abs(before - await top()) < 2, `${tag}: the page moved when the 3D came in`);
    await g.evaluate(() => window.prohost3d.site.all.then(() => window.prohost3d.site.frame(0))); const seen = new Set();
    for (const turn of [-60, -38, -14]) { await g.evaluate((t) => { const s = document.querySelector(".b3"), b = s.getBoundingClientRect(), ev = (n, x) => s.dispatchEvent(new PointerEvent(n, { pointerId: 9, pointerType: "touch", clientX: x, clientY: b.top + 60, bubbles: true })); ev("pointerdown", 200); ev("pointermove", 210); ev("pointermove", 200 - (t - window.prohost3d.site.info().turn) * 4); ev("pointerup", 0); window.prohost3d.site.on(1.5); }, turn); const at = Math.round(await g.evaluate(() => window.prohost3d.site.info().turn)); (await g.evaluate(APART)).forEach((x) => seen.add(`${x} (turned to ${at})`)); }
    seen.forEach((x) => bad.push(`${tag}: ${x}`));
    await g.evaluate(() => window.prohost3d.site.room("office")); say(await g.evaluate(() => /office-space/.test(document.querySelector(".b3-card a").href) && document.querySelector('.room[data-room="office"]').classList.contains("on")), `${tag}: the room is not shown`);
    for (const q of ["#how .ico", "#pros .phone3d", "#contact .ico"]) { await g.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), q); let on = false; for (let i = 0; i < 40 && !on; i++) { await g.waitForTimeout(150); on = await g.evaluate((s) => { window.prohost3d.site.frame(0.05); return !!document.querySelector(s + ".is-3d"); }, q); } say(on, `${tag}: ${q} stays a picture`); }
    const ok = await g.evaluate(() => { const c = document.querySelector("#contact .ico canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n / (d.length / 4); }); say(ok > 0.05 && ok < 0.9, `${tag}: a small model is not painted (${ok})`);
    await g.evaluate(() => window.prohost3d.site.lose()); await g.waitForTimeout(300); say(await g.evaluate(() => !document.querySelector(".is-3d") && !document.querySelector(".b3-view canvas")), `${tag}: after losing the graphics the pictures do not come back`); await close(g, tag);
  }
  for (const [what, o] of [["motion off", { reduce: true }], ["data saver", { init: () => Object.defineProperty(navigator, "connection", { value: { saveData: true } }) }], ["no graphics", { init: () => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : f.call(this, k, ...a); }; } }], ["no graphics chip", {}], ["no scripts", { js: false }]]) {
    const g = await open(browser, base + p, o), tag = `${what} ${p}`; if (o.js !== false) await g.waitForTimeout(700); say(!g.seen.some((u) => /\/3d\/(site|shared)|\.glb/.test(u)), `${tag}: the 3D loads`); const b = await g.locator(".b3-view img").boundingBox(); say(b && b.width > 250 && await g.locator(".room").count() === 6, `${tag}: no picture`); await close(g, tag);
  }
  console.log(`${p}: live 3D and its pictures`);
}
async function films(base, p) {
  let b; try { b = await chromium.launch({ channel: "chrome" }); } catch { console.log("films: Chrome is not here, skipped"); return; }
  const state = (g) => g.evaluate(() => [...document.querySelectorAll("video")].map((v) => ({ t: v.currentTime, paused: v.paused, muted: v.muted, err: v.error && v.error.message, w: v.videoWidth })));
  for (const [what, o] of [["phone", {}], ["computer", { w: 1440, h: 900 }], ["refused at first", { init: () => { const f = HTMLMediaElement.prototype.play; window.no = true; HTMLMediaElement.prototype.play = function () { if (window.no) { this.pause(); return Promise.reject(new DOMException("no", "NotAllowedError")); } return f.call(this); }; addEventListener("touchstart", () => { window.no = false; }, true); } }], ["motion off", { reduce: true }]]) {
    const g = await open(b, base + p, o), tag = `films ${p} ${what}`;
    for (const i of [0, 1]) {
      await g.evaluate((k) => { const v = document.querySelectorAll("video")[k]; if (window.no) { v.removeAttribute("autoplay"); v.pause(); } v.scrollIntoView({ block: "center", behavior: "instant" }); }, i);
      if (what === "refused at first") { await g.waitForTimeout(300); await g.touchscreen.tap(8, 400); }
      const t0 = Date.now(); let s; do { await g.waitForTimeout(100); s = (await state(g))[i]; } while (Date.now() - t0 < 4000 && !(s.t > 0.2) && what !== "motion off"); if (what === "motion off") await g.waitForTimeout(700), s = (await state(g))[i];
      if (what === "motion off") say(s.paused && s.t === 0, `${tag}: film ${i + 1} moves`); else { say(!s.paused && s.t > 0.2 && s.muted && s.w === 720, `${tag}: film ${i + 1} does not play by itself ${JSON.stringify(s)}`); console.log(`${tag}: film ${i + 1} playing ${Date.now() - t0} ms after it is in view`); }
    }
    await close(g, tag);
  }
  await b.close();
}
(async () => {
  await new Promise((d) => server.listen(0, "127.0.0.1", d)); const base = `http://127.0.0.1:${server.address().port}`;
  const own = async (f, ...a) => { const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); try { await f(b, base, ...a); } catch (e) { bad.push(`${f.name} ${a}: ${e.message.split("\n")[0]}`); } finally { await b.close(); } };
  words(); await own(same); await Promise.all(["/", "/ar"].flatMap((p) => [own(widths, p), films(base, p).catch((e) => bad.push(`films ${p}: ${e.message.split("\n")[0]}`))])); await Promise.all([own(live, "/"), own(live, "/ar")]);
  server.closeAllConnections(); server.close();
  if (bad.length) { console.log(`\n${bad.length} problem(s):\n` + bad.map((x) => "  - " + x).join("\n")); process.exit(1); } console.log("\nhome page: OK");
})();
