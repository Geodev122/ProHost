#!/usr/bin/env node
// Text-only check of what home-top.json can switch on (the incentive section, its links, the side menu, the quick button), in every state and on
// both home pages. It works on a copy of public/, so the switches themselves stay as they are. Needs Playwright's Chromium; with axe-core installed
// it also runs axe on each page.   node scripts/website/check-home-top.js      exits 1 on any problem.
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
let axe = ""; try { axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch { console.log("axe-core not installed: skipped"); }
const ROOT = path.join(__dirname, "..", ".."), bad = [], say = (ok, what) => { if (!ok) bad.push(what); };
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp4": "video/mp4" };

/** A copy of the site with these switches, served on its own port. */
function site(name, args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "home-top-")), pub = path.join(dir, "public");
  fs.cpSync(path.join(ROOT, "public"), pub, { recursive: true });
  fs.mkdirSync(path.join(dir, "scripts", "website"), { recursive: true });
  for (const f of ["home-top.js", "home-top.json", "home.js", "home.css", "build-seo-pages.js", "seo-pages.js", "site3d/places.json"]) fs.cpSync(path.join(__dirname, f), path.join(dir, "scripts", "website", f));
  for (const a of args) execFileSync("node", [path.join(dir, "scripts", "website", "home-top.js"), ...a], { stdio: "pipe" });
  const file = (u) => { let f = path.join(pub, decodeURIComponent(u.split(/[?#]/)[0])); if (f.endsWith(path.sep)) f += "index.html"; if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html"; return f.startsWith(pub) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };
  const server = http.createServer((q, r) => { const f = file(q.url); if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done({ name, pub, file, base: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); } })));
}
async function open(browser, s, p, { w = 390, h = 844, js = true, reduce = false, init, query = "" } = {}) {
  const phone = w < 901, ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, javaScriptEnabled: js, reducedMotion: reduce ? "reduce" : "no-preference" });
  if (init) await ctx.addInitScript(init);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await ctx.newPage(), seen = []; page.errors = []; page.seen = seen;
  page.on("pageerror", (e) => page.errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED/.test(m.text())) page.errors.push(m.text()); });
  page.on("response", (r) => { if (r.url().startsWith(s.base)) { seen.push(r.url().slice(s.base.length)); if (r.status() >= 400) page.errors.push(r.status() + " " + r.url()); } });
  await page.goto(s.base + p + query, { waitUntil: "load" }); await page.waitForTimeout(250);
  return page;
}
const done = async (page, tag) => { page.errors.forEach((e) => bad.push(`${tag}: ${e}`)); await page.context().close(); };
const KNOWN = ["/privacy", "/terms", "/delete-account", "/academy"];   // served by firebase.json / _redirects, not by a file of the same name

/** True once the page says so, within two seconds. */
const soon = (page, f) => page.waitForFunction(f, null, { timeout: 3000, polling: 100 }).then(() => true, () => false);

async function off(browser, s) {
  const was = {};
  for (const p of ["/", "/ar"]) {
    const html = fs.readFileSync(s.file(p), "utf8"), page = await open(browser, s, p, { w: 320, h: 640 }), tag = `off ${p}`;
    say(!/\/refer\?|incentive\.|class="inc"|quick\.|class="menu"/.test(html), `${tag}: something of a part that is off is in the page`);
    say(await page.evaluate(() => document.querySelector("main").firstElementChild.matches(".hero")), `${tag}: the page does not open with the app's own section`);
    say(!page.seen.some((u) => /incentive|quick/.test(u)), `${tag}: it loads files of a part that is off`);
    await done(page, tag);
    // How far the page already went past a narrow phone's edge without the section: the section may not add to it.
    was[p] = {}; for (const w of [320, 360, 390]) { const q = await open(browser, s, p, { w, h: 640, reduce: true }); was[p][w] = await q.evaluate((v) => document.scrollingElement.scrollWidth - v, w); await done(q, tag); }
    console.log(`${tag}: past the edge already, without the section: ${JSON.stringify(was[p])}`);
  }
  for (const f of fs.readdirSync(s.pub).filter((f) => f.endsWith(".html") && !/^refer/.test(f))) say(!/href="\/refer/.test(fs.readFileSync(path.join(s.pub, f), "utf8")), `off: ${f} links to /refer`);
  return was;
}

async function on(browser, s, p) {
  for (const [w, h] of [[320, 640], [360, 740], [390, 844], [820, 1180], [1024, 768], [1180, 820], [1220, 820], [1440, 900]]) {
    const page = await open(browser, s, p, { w, h, reduce: true }), tag = `on ${p} ${w}px`;
    const r = await page.evaluate((W) => {
      const R = (q) => document.querySelector(q).getBoundingClientRect(), shown = (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== "none"; };
      const cta = R(".inc-act .btn"), nav = document.querySelector("header.top .nav").getBoundingClientRect();
      return { first: document.querySelector("main").firstElementChild.matches(".inc"), overflow: document.scrollingElement.scrollWidth - W, wide: [...document.querySelectorAll('body *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > W + 1 || b.left < -1) && !e.closest('.inc-view, .b3-view, .hp, .menu'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className), inc: Math.round(R(".inc").height), h1: Math.round(R("h1").top), cta: cta.bottom, ctaOnTop: !!document.elementFromPoint(cta.x + cta.width / 2, cta.y + cta.height / 2).closest(".inc-act .btn"),
        steps: document.querySelectorAll(".inc-steps li").length, lines: [...document.querySelectorAll(".inc-steps li")].map((l) => Math.round(l.clientHeight)), nav: shown("header.top .nav nav"), button: shown("header.top .menu-btn"), navHeight: nav.height, img: document.querySelector(".inc-view img").naturalWidth };
    }, w);
    say(r.first && r.steps === 3 && r.img > 0, `${tag}: section not first, or its picture or steps are missing`);
    say(r.overflow <= (s.was[p][w] || 0), `${tag}: sideways scroll of ${r.overflow}px: ${r.wide}`); say(r.cta < h && r.ctaOnTop, `${tag}: the join button is not in reach on the first screen`);
    say(r.h1 < h * 0.86 || h < 800, `${tag}: the app's own headline starts at ${r.h1}px of ${h}`); say(r.nav !== r.button, `${tag}: the menu and its button should never show together`); say(r.navHeight < 72, `${tag}: the header wraps (${r.navHeight}px)`);
    if (w === 320 || r.button) {
      await page.click("header.top .menu-btn"); await page.waitForTimeout(60);
      const m = await page.evaluate(() => { const d = document.getElementById("menu"), b = d.getBoundingClientRect(), rtl = document.documentElement.dir === "rtl"; return { open: d.open, inside: d.contains(document.activeElement), edge: rtl ? Math.round(b.left) : Math.round(innerWidth - b.right), first: d.querySelector("nav a").getAttribute("href"), small: [...d.querySelectorAll("a, button")].filter((x) => x.getBoundingClientRect().height < 44).length, n: d.querySelectorAll("nav a").length, exp: document.querySelector("header.top .menu-btn").getAttribute("aria-expanded") }; });
      say(m.open && m.inside && (m.edge === 0 || w < 375) && m.exp === "true", `${tag}: the side menu did not open at the edge with the focus in it ${JSON.stringify(m)}`); say(/^\/refer\?/.test(m.first) && m.n > 5 && !m.small, `${tag}: side menu links ${JSON.stringify(m)}`);
      await page.keyboard.press("Escape");
      say(await soon(page, () => !document.getElementById("menu").open && document.activeElement.matches(".menu-btn") && document.documentElement.style.overflow === ""), `${tag}: Escape does not close the menu and give the focus back ${await page.evaluate(() => [document.getElementById("menu").open, document.activeElement.outerHTML.slice(0, 60), document.documentElement.style.overflow].join(" / "))}`);
      await page.click("header.top .menu-btn"); await page.mouse.click(p === "/ar" ? w - 8 : 8, h - 30);
      say(await soon(page, () => !document.getElementById("menu").open), `${tag}: a tap outside does not close the menu`);
    }
    if (axe && (w === 390 || w === 1440)) {
      if (w === 390) await page.click("header.top .menu-btn");
      for (const state of w === 390 ? ["menu open", "page"] : ["page"]) {
        if (state === "page" && w === 390) await page.keyboard.press("Escape");
        await page.evaluate(axe); const v = await page.evaluate((q) => axe.run(q).then((r) => r.violations.map((x) => x.id + ": " + x.nodes.map((n) => n.target.join(" ") + " " + (n.any[0] ? n.any[0].message : "")).join(" | "))), state === "page" ? { include: [["header.top nav"], ["header.top .menu-btn"], [".inc"]] } : { include: [["#menu"]] });
        v.forEach((x) => bad.push(`${tag} axe (${state}) ${x}`));
      }
    }
    if (w === 390) console.log(`${tag}: section ${r.inc}px, app headline at ${r.h1}px`); if (w === 1440) console.log(`${tag}: section ${r.inc}px, app headline at ${r.h1}px`);
    say(!page.seen.some((u) => /3d\/incentive|models\.glb/.test(u)), `${tag}: with reduced motion the 3D must not load`);
    await done(page, tag);
  }
  // Every link of the new parts leads to a page that is there.
  const html = fs.readFileSync(s.file(p), "utf8"), part = (html.match(/<section class="inc"[\s\S]*?<\/section>/) || [""])[0] + (html.match(/<dialog[\s\S]*?<\/dialog>/) || [""])[0] + (html.match(/<footer[\s\S]*?<\/footer>/) || [""])[0];
  const links = [...new Set([...part.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&")))];
  for (const l of links) { if (/^(mailto:|https:)/.test(l)) continue; const [u, hash] = l.split("#"); const f = u ? s.file(u) : s.file(p); say(f || KNOWN.includes(u), `on ${p}: ${l} leads nowhere`); if (hash && f) say(new RegExp(`id="${hash}"`).test(fs.readFileSync(f, "utf8")), `on ${p}: ${l}: no such place on the page`); }
  console.log(`on ${p}: ${links.length} links checked`);

  // The scene: it comes in over the picture, follows taps, drags and the pause button; the page does not move when it comes.
  let page = await open(browser, s, p, { query: "?inc=test" }), tag = `3D ${p}`;
  const before = await page.evaluate(() => document.querySelector(".hero").getBoundingClientRect().top);
  await page.waitForSelector(".inc-stage.is-3d canvas", { timeout: 60000 });
  say(Math.abs(before - await page.evaluate(() => document.querySelector(".hero").getBoundingClientRect().top)) < 1, `${tag}: the page moved when the 3D came in`);
  const stage = await page.locator(".inc-stage").boundingBox(), rtl = p === "/ar", third = (n) => stage.x + stage.width * (rtl ? 1 - n : n);
  await page.click(".inc-pause"); say(/Play|شغّل/.test(await page.getAttribute(".inc-pause", "aria-label")), `${tag}: the pause button does not change`);
  for (const [i, x] of [[0, 0.17], [1, 0.5], [2, 0.83]]) { await page.mouse.click(third(x), stage.y + stage.height * 0.88); await page.waitForTimeout(40); say(await page.evaluate((k) => [...document.querySelectorAll(".inc-steps li")].findIndex((l) => l.classList.contains("on")) === k, i), `${tag}: a tap on block ${i + 1} does not show its step`); }
  const px = () => page.evaluate(() => { document.querySelector(".inc-stage").inc3d.tick(0.05, 30); return document.querySelector(".inc-view canvas").toDataURL().length; });
  const a = await px(); await page.mouse.move(stage.x + 200, stage.y + 100); await page.mouse.down(); await page.mouse.move(stage.x + 90, stage.y + 100, { steps: 4 }); await page.mouse.up(); say(a !== await px(), `${tag}: dragging does not turn it`);
  await page.evaluate(() => { document.querySelector(".inc-view canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(); }); await page.waitForTimeout(200);
  say(await page.evaluate(() => !document.querySelector(".inc-view canvas") && getComputedStyle(document.querySelector(".inc-view img")).opacity === "1"), `${tag}: after losing the graphics the picture does not come back`);
  page.errors = page.errors.filter((e) => !/Context Lost/i.test(e)); await done(page, tag);
  // Where it should stay a picture.
  for (const [what, opt] of [["very slow connection", { init: () => Object.defineProperty(navigator, "connection", { value: { effectiveType: "2g" } }) }], ["data saver", { init: () => Object.defineProperty(navigator, "connection", { value: { saveData: true } }) }], ["little memory", { init: () => Object.defineProperty(navigator, "deviceMemory", { value: 1 }) }], ["no 3D support", { init: () => { HTMLCanvasElement.prototype.getContext = () => null; } }], ["no scripts", { js: false }]]) {
    page = await open(browser, s, p, opt); await page.waitForTimeout(opt.js === false ? 0 : 2800); tag = `${what} ${p}`;
    say(!page.seen.some((u) => /3d\/incentive|models\.glb/.test(u)), `${tag}: the 3D loads`);
    const box = await page.locator(".inc-view img").boundingBox(); say(box && box.width > 200, `${tag}: no picture`); await done(page, tag);
  }
}

async function quick(browser, s, p, withProgram) {
  const page = await open(browser, s, p, { query: "" }), tag = `quick ${p}${withProgram ? "" : " (program off)"}`; await page.waitForSelector(".quick.in"); await soon(page, () => !document.querySelector(".quick").getAnimations().length);
  const q = ".quick-btn", state = () => page.evaluate(() => { const l = document.getElementById("quick-list"); return { open: !l.hidden, exp: document.querySelector(".quick-btn").getAttribute("aria-expanded"), links: [...l.querySelectorAll("a")].map((a) => a.getAttribute("href")) }; });
  const at = await page.locator(q).boundingBox(); say(at && at.y + at.height <= 844 - 10 && (p === "/ar" ? at.x < 30 : at.x + at.width > 360), `${tag}: not in its corner ${JSON.stringify(at)}`);
  await page.click(q); let st = await state(); say(st.open && st.exp === "true" && st.links.length === (withProgram ? 2 : 1) && /^\/get\?/.test(st.links.at(-1)) && (!withProgram || /^\/refer\?/.test(st.links[0])), `${tag}: list ${JSON.stringify(st)}`);
  const inside = await page.evaluate(() => [...document.querySelectorAll(".quick-list a")].every((a) => { const r = a.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 44; })); say(inside, `${tag}: the list does not fit the screen`);
  if (axe) { await page.waitForTimeout(400); await page.evaluate(axe); (await page.evaluate(() => axe.run({ include: [[".quick"]] }).then((r) => r.violations.map((x) => x.id + " " + x.nodes.map((n) => n.target.join(" ")).join())))).forEach((x) => bad.push(`${tag} axe ${x}`)); }
  await page.mouse.click(195, 300); say(!(await state()).open, `${tag}: a tap outside does not close it`);
  await page.focus(q); await page.keyboard.press("Enter"); say((await state()).open, `${tag}: Enter does not open it`); await page.keyboard.press("Tab"); say(await page.evaluate(() => document.activeElement.closest(".quick-list") !== null), `${tag}: Tab does not reach the list`);
  await page.keyboard.press("Escape"); say(!(await state()).open && await page.evaluate(() => document.activeElement.matches(".quick-btn")), `${tag}: Escape does not close it`);
  // He moves: each act comes by itself, draws him, and gives the still picture back; nothing of it is read with motion off or data saver.
  const moves = await page.evaluate(async () => { const r = document.querySelector(".quick").robot, out = []; if (!r) return ["he never moves"]; r.held = true; const btn = document.querySelector(".quick-btn");
    for (const want of ["fold", "look", "wave"]) { let n = 0; while (!r.act && n++ < 400) { r.tick(0.1); await new Promise((d) => setTimeout(d, 15)); } if (r.act !== want) { out.push(`act "${r.act}" in place of "${want}"`); continue; } const box = btn.getBoundingClientRect().height;
      const c = () => { const x = btn.querySelector("canvas"); const d = x.getContext("2d").getImageData(0, 0, x.width, x.height).data; let k = 0, s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) { k++; s = (s * 31 + d[i - 3]) | 0; } return [k / (d.length / 4), s]; }; const seen = new Set(); let low = 1;
      for (n = 0; r.act && n < 200; n++) { r.tick(0.05); if (r.act && btn.classList.contains("moves")) { const [k, s] = c(); low = Math.min(low, k); seen.add(s); } } if (r.act || btn.classList.contains("moves")) out.push(`"${want}" never ends`); if (low < 0.4 || seen.size < 12) out.push(`"${want}" draws ${seen.size} pictures, ${low.toFixed(2)} full`); if (Math.abs(btn.getBoundingClientRect().height - box) > 1) out.push(`"${want}" moves the button`); }
    return out; }); moves.forEach((x) => bad.push(`${tag}: ${x}`));
  for (const [what, o] of [["motion off", { reduce: true }], ["data saver", { init: () => Object.defineProperty(navigator, "connection", { value: { saveData: true } }) }]]) { const g = await open(browser, s, p, { query: "", ...o }); await g.waitForSelector(".quick.in"); await g.waitForTimeout(3600); say(!g.seen.some((u) => /quick-(fold|look|wave)/.test(u)), `${tag}: he moves with ${what}`); await done(g, tag); }
  // The host puts its own badge in the corner on the live site (not on a copy): he stands above it, and goes back down when it goes.
  const low = (await page.locator(q).boundingBox()).y; await page.evaluate((r) => { const f = document.createElement("iframe"); f.id = "nl-badge-frame"; f.style.cssText = `position:fixed;bottom:0;${r ? "left" : "right"}:0;width:194px;height:64px;border:0`; document.body.appendChild(f); }, p === "/ar");
  say(await soon(page, () => document.querySelector(".quick-btn").getBoundingClientRect().bottom <= document.getElementById("nl-badge-frame").getBoundingClientRect().top + 1), `${tag}: he stands under the host's badge`);
  await page.evaluate(() => document.getElementById("nl-badge-frame").remove()); await page.waitForTimeout(700); say(Math.abs((await page.locator(q).boundingBox()).y - low) < 2, `${tag}: he stays up when the host's badge is gone`);
  // Down the whole page: it stays on the screen and never sits on a button or a field that it could step over.
  const covered = new Set(); const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H + 130; y += 130) {
    await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y); await page.waitForTimeout(60);
    const on = () => { const b = document.querySelector(".quick-btn").getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) return ["off the screen"]; const end = innerHeight + scrollY > document.documentElement.scrollHeight - 2; return [...document.querySelectorAll(end ? "main .btn, main button, .foot a" : "main .btn, main .play, main button")].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.left < b.right - 4 && r.right > b.left + 4 && r.top < b.bottom - 4 && r.bottom > b.top + 4; }).map((x) => x.textContent.trim().slice(0, 30)); };
    let c = []; for (let k = 0; k < 12 && (c = await page.evaluate(on)).length; k++) await page.waitForTimeout(200); c.forEach((x) => covered.add(x));
  }
  covered.forEach((c) => bad.push(`${tag}: covers "${c}"`)); await done(page, tag);
  const wide = await open(browser, s, p, { w: 1280, h: 800 }); await wide.waitForTimeout(500); say(!(await wide.locator(q).isVisible()), `${tag}: shows on a computer`); await done(wide, tag);
  console.log(`${tag}: ok to read`);
}

(async () => {
  // One browser per page under test, so that none waits for another's drawing.
  const own = async (f, ...a) => { const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); try { return await f(b, ...a); } finally { await b.close(); } };
  const face = ["quickCharacter", "/img/quick-character.webp"];
  const sites = await Promise.all([site("off", [["incentive", "off"], ["quickCharacter", "off"]]), site("on", [["incentive", "on"], ["quickCharacter", "off"]]), site("both", [["incentive", "on"], face]), site("quick", [["incentive", "off"], face])]);
  // Without the program's files (the website published before it) only the button can be checked.
  if (!fs.existsSync(path.join(__dirname, "..", "..", "public", "incentive.js"))) await Promise.all([own(quick, sites[3], "/", false), own(quick, sites[3], "/ar", false)]);
  else {
  sites[1].was = await own(off, sites[0]);
  await Promise.all([own(on, sites[1], "/"), own(on, sites[1], "/ar")]);
  await Promise.all([own(quick, sites[2], "/", true), own(quick, sites[2], "/ar", true), own(quick, sites[3], "/", false)]);
  }
  sites.forEach((s) => s.close());
  if (bad.length) { console.log(`\n${bad.length} problem(s):\n` + bad.map((b) => "  - " + b).join("\n")); process.exit(1); }
  console.log("\nhome-top: OK");
})().catch((e) => { console.error(e); process.exit(1); });
