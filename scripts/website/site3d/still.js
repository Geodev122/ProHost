// Draws the pictures the pages show before (or instead of) the 3D, with the scenes' own code, so nothing jumps when the 3D comes in:
//   incentive: still-en / still-ar          home page: the app screens on the phone, the building (and where its rooms' names stand), the phone, every small model
// Needs Playwright's Chromium. Run after any change to the models, the light, a camera or screens.html:  node still.js [incentive|site] [--look <folder>]
const http = require("http"), fs = require("fs"), path = require("path");
const sharp = require("sharp"), { chromium } = require("playwright");
const PUB = path.join(__dirname, "..", "..", "..", "public"), INC = path.join(PUB, "img", "incentive"), OUT = path.join(PUB, "img", "3d");
const only = /^(incentive|site)$/.test(process.argv[2] || "") ? process.argv[2] : "", look = (process.argv.indexOf("--look") + 1 && process.argv[process.argv.indexOf("--look") + 1]) || "";
const INCENTIVE = (lang) => `<!DOCTYPE html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><body style="margin:0"><div id="v" style="width:1280px;height:800px"></div><script type="module">
import { start } from "/3d/incentive.js"; try { window.s = await start(document.getElementById("v"), { lang: "${lang}", rtl: ${lang === "ar"}, stage: document.body, test: true }); } catch (e) { window.bad = String(e && e.stack || e); }</script>`;
const SITE = (lang) => `<!DOCTYPE html><html><body><script type="module">
import { load, building, phoneScene, iconScene, ICON_TURN, ROOMS, WebGLRenderer, NeutralToneMapping } from "/3d/site.js";
try {
  const c = document.createElement("canvas"), r = new WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.toneMapping = NeutralToneMapping;
  const A = await load(r, { lang: "${lang}", v: "0" }), shot = (n, scene, camera) => { r.setSize(n, n, false); r.render(scene, camera); return c.toDataURL("image/png"); };
  window.s = { icons: Object.keys(A.icons), building(turn, room) { const B = window.B || (window.B = building(A)); if (turn !== undefined) B.turn = turn; B.shown = room || null; B.pose(0, -1); return shot(2400, B.scene, B.camera); }, places() { return Object.fromEntries(Object.keys(ROOMS).map((k) => [k, B.place(k).map((x) => +x.toFixed(2))])); },
    phone(t = -1) { const P = window.P || (window.P = phoneScene(A, ${lang === "ar"})); P.pose(t, 0.5, 0, 0); return shot(1800, P.scene, P.camera); }, icon(n) { const I = window.I || (window.I = iconScene(A)); I.show(n, ICON_TURN); return shot(704, I.scene, I.camera); }, info: () => r.info.render };
} catch (e) { window.bad = String(e && e.stack || e); }</script>`;
const server = http.createServer((q, r) => {
  const u = q.url.split("?")[0], m = /^\/(incentive|site)-(en|ar)$/.exec(u);
  if (m || u === "/screens") { r.writeHead(200, { "Content-Type": "text/html" }); return r.end(m ? (m[1] === "site" ? SITE : INCENTIVE)(m[2]) : fs.readFileSync(path.join(__dirname, "screens.html"))); }
  const f = path.join(PUB, path.normalize(u)); if (!f.startsWith(PUB) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": { ".js": "text/javascript", ".webp": "image/webp", ".jpg": "image/jpeg" }[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(0, "127.0.0.1", async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), at = `http://127.0.0.1:${server.address().port}`;
  const open = async (url, o) => { const p = await b.newPage(o); p.on("console", (m) => m.type() === "error" && console.log(url, m.text())); await p.goto(at + url); await p.waitForFunction("window.s || window.bad", null, { timeout: 120000 }); const bad = await p.evaluate("window.bad"); if (bad) { console.error(bad); process.exit(1); } return p; };
  const png = (p, js) => p.evaluate(js).then((d) => Buffer.from(d.split(",")[1], "base64"));
  const save = (buf, dir, name, widths, quality, alphaQuality = 80) => Promise.all(widths.map((w, i) => sharp(buf).resize(w).webp({ quality, alphaQuality, effort: 6 }).toFile(path.join(dir, `${name}${i ? "-" + w : ""}.webp`))));
  if (look) fs.mkdirSync(look, { recursive: true });
  if (only !== "site") for (const lang of ["en", "ar"]) {
    const p = await open(`/incentive-${lang}`, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }), shot = (js) => png(p, `(() => { ${js}; return document.querySelector("canvas").toDataURL("image/png"); })()`);
    await save(await shot("s.tick(0)"), INC, `still-${lang}`, [1280, 640], 78, 70);
    if (look) for (const [n, js] of Object.entries({ "1-share": "s.tick(1/30,68)", "2-subscribe": "s.tick(1/30,90)", "3-coin-falls": "s.tick(1/30,98)", "4-turned": "s.turn(.55,.16);s.tick(1/30,90)" })) await sharp(await shot(js)).resize(1280).flatten({ background: "#EEF3F9" }).jpeg({ quality: 88 }).toFile(path.join(look, `${lang}-${n}.jpg`));
    await p.close();
  }
  if (only !== "incentive") {
    fs.mkdirSync(OUT, { recursive: true });
    for (const lang of ["en", "ar"]) {
      const p = await b.newPage({ viewport: { width: 2520, height: 869 }, deviceScaleFactor: 1.2 }); await p.goto(`${at}/screens?lang=${lang}`, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready);
      const all = await p.screenshot({ type: "png" }), w = 504; if (look) await sharp(all).jpeg({ quality: 92 }).toFile(path.join(look, `screens-${lang}.jpg`));
      await sharp(all).extract({ left: 0, top: 0, width: 3 * w, height: 1042 }).webp({ quality: 80, effort: 6, smartSubsample: true }).toFile(path.join(OUT, `screens-${lang}.webp`)); await p.close();
    }
    const p = await open("/site-en"), big = await png(p, "s.building()"); await save(big, OUT, "building", [1200, 640], 80);
    fs.writeFileSync(path.join(__dirname, "places.json"), JSON.stringify(await p.evaluate("s.places()")) + "\n");
    for (const n of await p.evaluate("s.icons")) if (n !== "pin") { const i = await png(p, `s.icon("${n}")`); await save(i, OUT, n, [176], 82); if (look) await sharp(i).resize(352).flatten({ background: "#fff" }).jpeg().toFile(path.join(look, `icon-${n}.jpg`)); }
    await save(await png(p, "s.phone()"), OUT, "phone-en", [900], 80);
    if (look) { const view = (buf, n) => sharp(buf).resize(1200).flatten({ background: "#1C2A40" }).jpeg({ quality: 90 }).toFile(path.join(look, n)); await view(big, "building.jpg"); await view(await png(p, 's.building(-62, "therapy")'), "building-left.jpg"); await view(await png(p, 's.building(-16, "meeting")'), "building-right.jpg"); await sharp(await png(p, "s.phone(4.6)")).resize(900).flatten({ background: "#fff" }).jpeg({ quality: 90 }).toFile(path.join(look, "phone-moving.jpg")); console.log(JSON.stringify(await p.evaluate("s.info()"))); }
    const q = await open("/site-ar"); await save(await png(q, "s.phone()"), OUT, "phone-ar", [900], 80);
    fs.readdirSync(OUT).forEach((f) => console.log(f, fs.statSync(path.join(OUT, f)).size)); console.log(fs.readFileSync(path.join(__dirname, "places.json"), "utf8"));
  }
  await b.close(); server.close();
});
