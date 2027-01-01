// The two short films on the home page, in both languages: the same building, phone and models as the page, moved by a clock and drawn one picture
// at a time, 16 seconds, 4:5, without sound (they play muted). No prices, offers or dates in them, so they don't go out of date with a promotion.
// Needs Playwright's Chromium and ffmpeg:  node film.js owners|pros en|ar <folder>   -> <name>-<lang>.mp4 and its first picture .webp  (then public/media/)
const http = require("http"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), sharp = require("sharp"), { chromium } = require("playwright");
const [, , which, lang, out = "."] = process.argv, AR = lang === "ar", PUB = path.join(__dirname, "..", "..", "..", "public"), t = (a, b) => (AR ? b : a), SEC = 16, FPS = 30;
const TEXT = {
  owners: [[0.15, 4.1, t("Your rooms sit empty<br><em>part of the week.</em>", "غرفك فارغة<br><em>جزءاً من الأسبوع.</em>")], [4.4, 8.5, t("List them<br><em>on ProHost.</em>", "اعرضها<br><em>على ProHost.</em>")], [8.8, 12.5, t("A request comes in.<br><em>You accept.</em>", "يصلك طلب.<br><em>وأنت تقبل.</em>")], [12.8, 14.4, t("Your calendar<br><em>fills up.</em>", "تقويمك<br><em>يمتلئ.</em>")]],
  pros: [[0.15, 3.7, t("You need a room.<br><em>For a few hours.</em>", "تحتاج غرفة.<br><em>لبضع ساعات.</em>")], [4, 7.7, t("Find one<br><em>near you.</em>", "ابحث عن غرفة<br><em>قريبة منك.</em>")], [8, 11.5, t("Pick your hours.<br><em>See the total.</em>", "اختر ساعاتك.<br><em>واعرف المجموع.</em>")], [11.8, 14.4, t("Send it.<br><em>The host confirms.</em>", "أرسل الطلب.<br><em>والمضيف يؤكّد.</em>")]],
}[which];
const WAYS = [t("By the hour", "بالساعة"), t("By the shift", "بالمناوبة"), t("By the day", "باليوم"), t("By the month", "بالشهر"), t("Per attendee", "لكل شخص")];
const PAGE = `<!DOCTYPE html><html lang="${lang}" dir="${AR ? "rtl" : "ltr"}"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@700;800&family=Cairo:wght@700;800&display=swap" rel="stylesheet"><style>
*{box-sizing:border-box;margin:0}body{width:720px;height:900px;overflow:hidden;position:relative;color:#fff;font-family:"Plus Jakarta Sans",Cairo;background:radial-gradient(90% 60% at 50% 62%,#2F5583 0%,#1D3150 55%,#14203A 100%)}
canvas{position:absolute;inset:0;width:720px;height:900px}.t{position:absolute;inset-inline:48px;top:52px;font-weight:800;font-size:${AR ? 58 : 60}px;line-height:${AR ? 1.35 : 1.12};letter-spacing:${AR ? 0 : "-.03em"}}.t em{font-style:normal;color:#FF7360}
.p{position:absolute;transform:translate(-50%,-50%);background:#fff;color:#1C2A40;border-radius:99px;padding:${AR ? "7px 20px" : "12px 20px"};font-weight:800;font-size:22px;white-space:nowrap;box-shadow:0 18px 34px -14px #000a}.p i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#F25F4C;margin-inline-end:9px}.p.ok i{background:#2F8F57}
.tap{position:absolute;width:74px;height:74px;margin:-37px;border-radius:50%;background:#1C2A4055;border:4px solid #fff}
.end{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:20px;text-align:center;background:radial-gradient(80% 60% at 50% 45%,#2B4C78,#14203A)}.end img{width:150px;height:150px;border-radius:36px;background:#fff;padding:16px;box-shadow:0 30px 60px -20px #000b}.end b{font-size:66px;letter-spacing:-.03em;direction:ltr}.end b i{font-style:normal;color:#FF6A55}.end span{font-size:27px;font-weight:700;opacity:.92}.end u{text-decoration:none;font-size:25px;background:#F25F4C;border-radius:99px;padding:12px 28px;font-weight:800;direction:ltr}
</style></head><body><canvas id="c"></canvas>${TEXT.map((x) => `<div class="t">${x[2]}</div>`).join("")}<div id="pills"></div><div class="tap" id="tap"></div><div class="end" id="end"><img src="/logo.png"><b>Pro<i>Host</i></b><span>${t("On Google Play and the App Store", "على Google Play وApp Store")}</span><u>pro-host.tech</u></div><script type="module" src="/film-scene.js"></script></body></html>`;
// ---- what runs in the page --------------------------------------------------------------------------------------------------------------
const SCENE = `
import { load, building, phoneModel, iconScene, WebGLRenderer, NeutralToneMapping } from ${JSON.stringify(path.join(__dirname, "site.js"))};
import { DirectionalLight, Group, PerspectiveCamera, Scene, Vector3 } from "three";
const which = ${JSON.stringify(which)}, AR = ${AR}, s = AR ? -1 : 1, TEXT = ${JSON.stringify(TEXT.map((x) => x.slice(0, 2)))}, WAYS = ${JSON.stringify(WAYS)}, W = { free: ${JSON.stringify(t("Empty", "فارغة"))}, busy: ${JSON.stringify(t("Booked", "محجوزة"))} };
const cl = (x) => Math.max(0, Math.min(1, x)), sm = (a, b, t) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }, pop = (a, t, d = 0.6) => { const x = cl((t - a) / d); return x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; }, mix = (a, b, k) => a + (b - a) * k, D = Math.PI / 180;
const c = document.getElementById("c"), r = new WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(1440, 1800, false); r.toneMapping = NeutralToneMapping; r.autoClear = false; r.setScissorTest(true);
const A = await load(r, { lang: "x", v: "0", screens: "/screens.png" }), B = building(A), I = iconScene(A), P = new Scene(), pc = new PerspectiveCamera(24, 0.8, 1, 40), ph = phoneModel(A, 6); P.add(ph); P.environment = A.env; P.environmentIntensity = 0.85; const k = new DirectionalLight(0xfff3e4, 1.5); k.position.set(-3, 6, 6); P.add(k); pc.position.set(0, 0, 10); pc.lookAt(0, 0, 0);
/** x, y, size in the film's own 720 x 900, from the top left */
const spot = (x, y, w, h, scene, cam) => { r.setViewport(x * 2, (900 - y - h) * 2, w * 2, h * 2); r.setScissor(0, 0, 1440, 1800); r.clearDepth(); r.render(scene, cam); };
const model = (n, x, y, size, turn, grow = 1) => { if (grow <= 0.01) return; I.show(n, turn * s - 26 * D * s, 0, grow); spot(x - size / 2, y - size / 2, size, size, I.scene, I.camera); };
const v = new Vector3(), onPhone = (u, w) => { v.set(u - 0.5, (0.5 - w) * 2.07, 0.08).applyMatrix4(ph.matrixWorld).project(pc); return [(v.x + 1) * 360, (1 - v.y) * 450]; };
const pills = document.getElementById("pills"), tap = document.getElementById("tap"), end = document.getElementById("end"), texts = [...document.querySelectorAll(".t")];
const pill = (key, html, x, y, g, ok) => { let e = pills.querySelector('[data-k="' + key + '"]'); if (!e) { e = document.createElement("span"); e.dataset.k = key; pills.appendChild(e); } e.className = "p" + (ok ? " ok" : ""); e.innerHTML = html; e.style.left = x + "px"; e.style.top = y + "px"; e.style.opacity = cl(g * 2); e.style.transform = "translate(-50%,-50%) scale(" + Math.max(0.01, g) + ")"; e.style.visibility = g > 0.01 ? "visible" : "hidden"; };
const tapAt = (a, t, x, y) => { const q = (t - a) / 0.55; if (q > 0 && q < 1) { tap.style.visibility = "visible"; tap.style.left = x + "px"; tap.style.top = y + "px"; tap.style.opacity = 1 - sm(0.45, 1, q); tap.style.transform = "scale(" + mix(1.25, 0.8, sm(0, 0.35, q)) + ")"; } };
const house = (x, y, w, t, room, dim) => { B.shown = room; B.dim = dim; B.pose(t, -1); spot(x, y, w, w, B.scene, B.camera); return (id) => { const [a, b] = B.place(id); return [x + a * w / 100, y + b * w / 100]; }; };
const phone = (up, t, screen, x = 0, big = 1) => { if (up <= 0) return; ph.position.set(x * s, mix(-4.6, -0.42, up), 0); ph.scale.setScalar(1.32 * big); ph.rotation.set(-3 * D, (mix(40, -13, up) + 5 * Math.sin(t * 0.8)) * D * s, 2 * D * s); ph.screen(screen); ph.updateMatrixWorld(true); pc.updateMatrixWorld(); spot(0, 0, 720, 900, P, pc); };
const sway = (t, i = 0) => 0.35 * Math.sin(t * 1.1 + i * 1.9);
const scenes = { owners(t) {
    const list = sm(4.2, 5.4, t), back = sm(12.3, 13.3, t), away = list * (1 - back), lit = mix(0.5, 1, sm(4.4, 6, t));
    B.turn = mix(-66, -38, sm(0, 4, t)) + 7 * Math.sin(t * 0.5) * sm(3, 5, t) + mix(0, 22, back) * sm(12.6, 15.6, t); B.tilt = 29; B.pinIn = pop(5, t, 0.8); B.pinTurn = (1 - sm(5, 6.2, t)) * 6;
    const order = ["clinic", "cowork", "meeting", "therapy", "office", "training"], n = Math.floor((t - 12.9) / 0.28), x = mix(-20, AR ? -190 : 130, away), w = mix(760, 560, away), y = mix(112, 96, away);
    const at = house(x, y + 30, w, t, t > 12.9 && n < 6 ? order[n] : null, mix(lit, 0.62, away));
    ["therapy", "office", "training"].forEach((id, i) => { const [a, b] = at(id); pill("e" + i, "<i></i>" + W.free, a, b - 62, pop(1.1 + i * 0.45, t) * (1 - sm(3.7, 4.1, t))); });
    order.forEach((id, i) => { const [a, b] = at(id); pill("b" + i, "<i></i>" + W.busy, a, b, pop(12.95 + i * 0.28, t, 0.4), true); });
    phone(sm(4.5, 5.5, t) * (1 - sm(12.1, 12.9, t)), t, t < 8.7 ? 3 : t < 10.75 ? 4 : 5, -0.62);
    WAYS.forEach((h, i) => pill("w" + i, h, AR ? 190 - (i % 2) * 24 : 530 + (i % 2) * 24, 400 + i * 74, pop(5.7 + i * 0.22, t) * (1 - sm(8.1, 8.5, t))));
    if (t > 8.6 && t < 12.6) { const g = pop(8.8, t) * (1 - sm(10.7, 10.95, t)), q = pop(10.95, t) * (1 - sm(12.1, 12.5, t)), bx = AR ? 185 : 535; model("bell", bx, 420, 300, sway(t) + Math.sin(t * 22) * 0.16 * Math.exp(-(t - 8.9) * 1.2), g); model("accept", bx, 430, 330, sway(t) + (1 - sm(10.95, 11.7, t)) * -3, q); const [u, w2] = onPhone(AR ? 0.825 : 0.175, 0.949); tapAt(10.35, t, u, w2); }
  }, pros(t) {
    const g0 = 1 - sm(3.5, 3.95, t); model("ways", 360, 560, 620, sway(t) * 0.8 + (1 - sm(0, 1.3, t)) * -3, pop(0.05, t, 1) * g0); model("calendar", AR ? 590 : 130, 800, 230, sway(t, 1), pop(0.9, t) * g0); model("chat", AR ? 130 : 590, 360, 190, sway(t, 2), pop(1.3, t) * g0);
    const up = sm(3.8, 4.8, t) * (1 - sm(13.6, 14.4, t)), side = mix(-0.62, 0, 0); phone(up, t, t < 7.85 ? 0 : t < 11.75 ? 1 : 2, side); const bx = AR ? 185 : 535;
    model("map", bx, 430, 340, sway(t) + (1 - sm(4.9, 5.8, t)) * -3, pop(4.9, t) * (1 - sm(7.5, 7.9, t))); model("profile", AR ? 175 : 545, 700, 250, sway(t, 1), pop(5.5, t) * (1 - sm(7.5, 7.9, t)));
    model("calendar", bx, 430, 330, sway(t) + (1 - sm(8.1, 9, t)) * -3, pop(8.1, t) * (1 - sm(11.4, 11.8, t))); model("ways", AR ? 175 : 545, 700, 240, sway(t, 1), pop(8.7, t) * (1 - sm(11.4, 11.8, t)));
    model("accept", bx, 440, 360, sway(t) + (1 - sm(12.1, 13, t)) * -3, pop(12.1, t) * (1 - sm(14, 14.4, t))); model("bell", AR ? 175 : 545, 720, 240, sway(t, 1) + Math.sin(t * 22) * 0.14 * Math.exp(-(t - 12.7)), pop(12.7, t) * (1 - sm(14, 14.4, t)));
    if (t > 6 && t < 12) { const a = onPhone(AR ? 0.72 : 0.28, 0.455), b = onPhone(AR ? 0.62 : 0.38, 0.845), d = onPhone(AR ? 0.25 : 0.75, 0.945); tapAt(7.3, t, ...a); tapAt(9.3, t, ...b); tapAt(11.2, t, ...d); }
  } };
window.render = (t) => { r.setViewport(0, 0, 1440, 1800); r.setScissor(0, 0, 1440, 1800); r.clear(); tap.style.visibility = "hidden"; scenes[which](t);
  texts.forEach((e, i) => { const [a, b] = TEXT[i], g = (a < 0.3 ? 1 : sm(a, a + 0.5, t)) * (1 - sm(b - 0.3, b, t)); e.style.opacity = g; e.style.transform = "translateY(" + (1 - g) * (t < (a + b) / 2 ? 26 : -18) + "px)"; });
  const g = sm(14.4, 14.9, t) * (1 - sm(15.75, 16, t)); end.style.opacity = g; end.style.visibility = g > 0 ? "visible" : "hidden"; end.firstElementChild.style.transform = "scale(" + (0.7 + 0.3 * pop(14.5, t, 0.8)) + ")"; };
document.fonts.ready.then(() => { window.render(0); window.ready = true; });
`;
(async () => {
  const tmp = fs.mkdtempSync("/tmp/film-"); fs.writeFileSync(path.join(tmp, "s.js"), SCENE);
  require("esbuild").buildSync({ entryPoints: [path.join(tmp, "s.js")], outfile: path.join(tmp, "film-scene.js"), bundle: true, format: "esm", target: "es2022", nodePaths: [path.join(__dirname, "node_modules")] });
  const server = http.createServer((q, s) => { const u = q.url.split("?")[0]; let f = path.join(PUB, path.normalize(u)), type = { ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" }[path.extname(u)];
    if (u === "/") { s.writeHead(200, { "Content-Type": "text/html" }); return s.end(PAGE); } if (u === "/screens") { s.writeHead(200, { "Content-Type": "text/html" }); return s.end(fs.readFileSync(path.join(__dirname, "screens.html"))); } if (["/film-scene.js", "/screens.png"].includes(u)) f = path.join(tmp, u);
    if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": type || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }).listen(0, "127.0.0.1", async () => {
    const at = `http://127.0.0.1:${server.address().port}`, b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
    const q = await b.newPage({ viewport: { width: 2520, height: 869 }, deviceScaleFactor: 1.5 }); await q.goto(`${at}/screens?lang=${lang}`, { waitUntil: "networkidle" }); await q.evaluate(() => document.fonts.ready); await q.screenshot({ path: path.join(tmp, "screens.png") }); await q.close();
    const p = await b.newPage({ viewport: { width: 720, height: 900 } }); p.on("pageerror", (e) => { console.error(e.message); process.exit(1); }); await p.goto(at, { waitUntil: "networkidle" }); await p.waitForFunction("window.ready", null, { timeout: 90000 });
    fs.mkdirSync(out, { recursive: true }); const name = `${which}-${lang}`, t0 = Date.now();
    const quick = process.env.QUICK ? process.env.QUICK.split(",").map(Number) : null, frames = quick || Array.from({ length: SEC * FPS }, (_, i) => i / FPS);
    for (const [i, x] of frames.entries()) { await p.evaluate((v) => window.render(v), x); await p.screenshot({ path: path.join(tmp, `${String(i).padStart(4, "0")}.${quick ? "jpg" : "png"}`), ...(quick ? { type: "jpeg", quality: 88 } : {}) }); }
    console.log(name, frames.length, "pictures", (Date.now() - t0) / 1000, "s");
    if (quick) { const w = 360, cols = 5, rows = Math.ceil(frames.length / cols); await sharp({ create: { width: cols * w, height: rows * 450, channels: 3, background: "#000" } }).composite(await Promise.all(frames.map(async (_, i) => ({ input: await sharp(path.join(tmp, `${String(i).padStart(4, "0")}.jpg`)).resize(w).toBuffer(), left: (i % cols) * w, top: Math.floor(i / cols) * 450 })))).jpeg({ quality: 88 }).toFile(path.join(out, `${name}-look.jpg`)); }
    else {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(tmp, "%04d.png"), "-c:v", "libx264", "-profile:v", "high", "-level", "3.1", "-crf", "25", "-preset", "veryslow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", path.join(out, `${name}.mp4`)]);
      await sharp(path.join(tmp, "0066.png")).webp({ quality: 78, effort: 6 }).toFile(path.join(out, `${name}.webp`)); console.log(fs.statSync(path.join(out, `${name}.mp4`)).size, "bytes");
    }
    await b.close(); server.close();
  });
})().catch((e) => { console.error(e); process.exit(1); });
