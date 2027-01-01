// Draws the scene's first frame, without a background, for the picture the page shows before (or instead of) the 3D: still-en / still-ar,
// 1280 and 640 px wide. Needs Playwright's Chromium. Run after any change to the models, the light or the camera:  node still.js
const http = require("http"), fs = require("fs"), path = require("path");
const sharp = require("sharp"), { chromium } = require("playwright");
const PUB = path.join(__dirname, "..", "..", "..", "public"), OUT = path.join(PUB, "img", "incentive");
const PAGE = (lang) => `<!DOCTYPE html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><body style="margin:0"><div id="v" style="width:1280px;height:800px"></div><script type="module">
import { start } from "/incentive3d.js"; try { window.s = await start(document.getElementById("v"), { lang: "${lang}", rtl: ${lang === "ar"}, stage: document.body, test: true }); } catch (e) { window.bad = String(e && e.stack || e); }</script>`;
const server = http.createServer((q, r) => {
  const u = q.url.split("?")[0], m = /^\/still-(en|ar)$/.exec(u);
  if (m) { r.writeHead(200, { "Content-Type": "text/html" }); return r.end(PAGE(m[1])); }
  const f = path.join(PUB, path.normalize(u)); if (!f.startsWith(PUB) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": { ".js": "text/javascript", ".webp": "image/webp" }[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(0, "127.0.0.1", async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), extra = process.argv[2];
  for (const lang of ["en", "ar"]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    p.on("console", (m) => console.log(lang, m.type(), m.text()));
    await p.goto(`http://127.0.0.1:${server.address().port}/still-${lang}`); await p.waitForFunction("window.s || window.bad", null, { timeout: 120000 });
    const bad = await p.evaluate("window.bad"); if (bad) { console.error(bad); process.exit(1); }
    const shot = (js) => p.evaluate(`(() => { ${js}; return document.querySelector("canvas").toDataURL("image/png"); })()`).then((d) => Buffer.from(d.split(",")[1], "base64"));
    const png = await shot("s.tick(0)");
    for (const [w, n] of [[1280, ""], [640, "-640"]]) await sharp(png).resize(w).webp({ quality: 78, alphaQuality: 70, effort: 6 }).toFile(path.join(OUT, `still-${lang}${n}.webp`));
    if (extra) {   // a few moments on a white page, to look at
      fs.mkdirSync(extra, { recursive: true });
      const moments = { "0-start": "s.tick(0)", "1-share": "s.tick(1/30,68)", "2-subscribe": "s.tick(1/30,90)", "3-coin-falls": "s.tick(1/30,98)", "4-coin-landed": "s.tick(1/30,30)", "5-turned": "s.turn(.55,.16);s.tick(1/30,60)", "6-turned": "s.turn(-.55,0);s.tick(1/30,60)" };
      for (const [n, js] of Object.entries(moments)) await sharp(await shot(js)).resize(1280).flatten({ background: "#EEF3F9" }).jpeg({ quality: 88 }).toFile(path.join(extra, `${lang}-${n}.jpg`));
      console.log(lang, JSON.stringify(await p.evaluate("s.info()")));
    }
    await p.close();
  }
  await b.close(); server.close(); fs.readdirSync(OUT).forEach((f) => console.log(f, fs.statSync(path.join(OUT, f)).size));
});
