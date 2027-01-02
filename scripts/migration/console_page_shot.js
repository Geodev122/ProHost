#!/usr/bin/env node
/**
 * A picture of one console page with made-up answers: node scripts/migration/console_page_shot.js <dist-dir> "App health" adminAppHealth answer.json out.jpg
 * Serves the built console, signs in a made-up admin and answers every request itself, so nothing reaches Google or the live project.
 * Fails when the page's own callable was never asked, or when the page shows none of [the words after the picture's name].
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const [dist, tabName, callable, answerFile, out, ...words] = process.argv.slice(2);
const answer = JSON.parse(fs.readFileSync(answerFile, "utf8"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const file = path.join(path.resolve(dist), decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!file.startsWith(path.resolve(dist)) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const token = `${b64({ alg: "none" })}.${b64({ role: "ADMIN", sub: "admin", user_id: "admin", email: "admin@example.com", auth_time: now, iat: now, exp: now + 3600 })}.x`;

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const home = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1180, height: 1500 }, deviceScaleFactor: 1.5 });
  const asked = [], told = [];
  page.on("pageerror", (e) => told.push(`pageerror ${e.message} ${(e.stack || "").slice(0, 600)}`));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") told.push(`${m.type()} ${m.text().slice(0, 400)}`); });
  await page.route((url) => url.origin !== home, async (route) => {
    const url = route.request().url(), name = url.split("?")[0].split("/").pop();
    asked.push(name);
    const json = (o) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(o) });
    if (route.request().method() === "OPTIONS") return json({});
    if (name === "accounts:signInWithPassword") return json({ idToken: token, refreshToken: "r", expiresIn: "3600", localId: "admin", email: "admin@example.com" });
    if (name === "accounts:lookup") return json({ users: [{ localId: "admin", email: "admin@example.com", emailVerified: true }] });
    if (url.includes("securetoken")) return json({ access_token: token, id_token: token, refresh_token: "r", expires_in: "3600", user_id: "admin" });
    if (name === callable) return json({ result: answer });
    if (url.includes("cloudfunctions")) return json({ result: name === "assignInitialRole" ? { role: "ADMIN" } : {} });
    return route.abort();
  });
  // Compose draws on a canvas; what it shows is beside it as elements for screen readers, with the same places on the screen.
  const find = (text) => page.evaluate((t) => {
    const hits = [];
    const walk = (root) => { for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot) walk(el.shadowRoot);
      const said = `${el.getAttribute("aria-label") || ""} ${[...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join("")}`.trim();
      if (said === t || said.includes(t)) { const r = el.getBoundingClientRect(); if (r.width && r.height) hits.push({ x: r.x + r.width / 2, y: r.y + r.height / 2, exact: said === t }); }
    } };
    walk(document);
    return hits.sort((a, b) => b.exact - a.exact)[0] || null;
  }, text);
  const waitFor = async (text, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const at = await find(text); if (at) return at; await page.waitForTimeout(500); } return null; };
  const press = async (text) => { const at = await waitFor(text); if (!at) throw new Error(`nothing says "${text}"`); await page.mouse.click(at.x, at.y); await page.waitForTimeout(700); };
  const problems = [];
  try {
    await page.goto(`${home}/`);
    // The fields have no name of their own among those elements: they stand under this line.
    const line = await waitFor("Sign in with your admin email and password.");
    if (!line) throw new Error("no sign-in page");
    const field = async (below, text) => { await page.mouse.click(line.x + 60, line.y + below); await page.waitForTimeout(500); await page.keyboard.type(text, { delay: 30 }); await page.waitForTimeout(300); };
    await field(58, "admin@example.com");
    await field(136, "made-up-1");
    await page.mouse.click(590, line.y + 200);
    // The session stays in the browser: a page that hangs on its first sign-in opens signed in the second time.
    if (!(await waitFor(tabName, 15000))) { told.push("opened again"); await page.goto(`${home}/`); }
    await press(tabName);
    await page.waitForTimeout(3000);
    if (!asked.includes(callable)) problems.push(`${callable} was never asked`);
    for (const w of words) if (!(await find(w))) problems.push(`the page doesn't say "${w}"`);
  } catch (e) {
    problems.push(String(e.message || e));
    console.log("asked:", asked.join(" "));
    console.log("told:", told.slice(0, 12).join("\n  "));
    console.log("said:", await page.evaluate(() => { const all = []; const walk = (r) => { for (const el of r.querySelectorAll("*")) { if (el.shadowRoot) walk(el.shadowRoot); const t = el.getAttribute("aria-label") || (el.children.length ? "" : el.textContent); if (t) all.push(t.slice(0, 60)); } }; walk(document); return all.slice(0, 80).join(" | "); }));
  }
  await page.screenshot({ path: out, type: "jpeg", quality: 80 });
  await browser.close(); server.close();
  console.log(problems.length ? problems.map((p) => `PROBLEM ${p}`).join("\n") : `${tabName}: OK`);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
