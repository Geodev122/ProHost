#!/usr/bin/env node
/* ProHost Studio renderer: a motion.js page → video, stills, contact sheet, sound cue sheet and layout lint.

usage: node render.js <page.html[?query]> [options]
  --out <dir>        output folder (default: <page folder>/out)
  --name <stem>      output name (default: page name + query)
  --fps 30 --dur 12  override META (frames per second, seconds)
  --from 0 --to 12   render only part of the timeline
  --size 1080x1920   override META size
  --blur auto        adaptive motion blur (final renders): sub-frames only where things move fast, enough to keep
                     samples <= --blur-px 6 apart, at most 32 (or --blur N), averaged in premultiplied alpha
  --shutter 180      shutter angle for --blur (180 = film look; 360 = maximum smear)
  --alpha [mov|webm] transparent output: ProRes 4444 .mov (editors) or VP9 .webm (web); page background must be transparent
  --stills auto|t,t  stills to save and put on the contact sheet (default auto = 8 evenly spaced)
  --lint             check text overlap, off-canvas, safe zone, small or clipped text, and reading time (10 samples/s)
  --preview          stills + sheet + lint only, no video (fast design loop)
  --strict           exit 2 when lint finds errors
  --crf 17           x264 quality (lower = better)
outputs: <stem>.mp4|mov|webm, <stem>_cover.png, <stem>_grid.png (3:4 profile-grid crop), <stem>_cues.json,
         <stem>_sheet.png, <stem>_tNN.NN.png stills, <stem>_lint.json
*/
"use strict";
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const url = require("url");
const { buildSheet } = require("./sheet");

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { o._.push(a); continue; }
    const k = a.slice(2), n = argv[i + 1];
    if (n === undefined || n.startsWith("--")) o[k] = true;
    else { o[k] = n; i++; }
  }
  return o;
}

const A = parse(process.argv.slice(2));
if (!A._[0]) {
  console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]);
  process.exit(1);
}
const [file, query] = A._[0].split("?");
const abs = path.resolve(file);
const stem = A.name || path.basename(file, ".html") + (query ? "-" + query.replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "") : "");
const outDir = path.resolve(A.out || path.join(path.dirname(abs), "out"));
fs.mkdirSync(outDir, { recursive: true });
const out = (s) => path.join(outDir, stem + s);
const show = (p) => { const r = path.relative(process.cwd(), p); return r.startsWith("..") ? p : r; };

(async () => {
  const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text", "--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfailed", (r) => errors.push("failed to load " + r.url()));
  await page.goto(url.pathToFileURL(abs).href + (query ? "?" + query : ""));
  const meta0 = await page.evaluate(() => window.META || null);
  if (!meta0) throw new Error("the page has no window.META: load kit/motion.js and call S.scene({...})");
  const [W, H] = A.size ? A.size.split("x").map(Number) : [meta0.w, meta0.h];
  await page.setViewportSize({ width: W, height: H });
  // Fonts load lazily on first use: force every declared face now, so no frame renders in a fallback font.
  const badFonts = await page.evaluate(async () => {
    await Promise.all(Array.from(document.fonts).map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
    return Array.from(document.fonts).filter((f) => f.status !== "loaded").map((f) => `${f.family} ${f.weight}`);
  });
  if (badFonts.length) errors.push("fonts not loaded: " + badFonts.join(", "));
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete));
  await page.evaluate(() => window.render(0));
  if (errors.length) {
    console.error("page problems:\n  " + errors.join("\n  "));
    if (errors.some((e) => !e.startsWith("failed to load"))) process.exitCode = 1;
  }
  const meta = await page.evaluate(() => JSON.parse(JSON.stringify(window.META)));
  const fps = +(A.fps || meta.fps || 30);
  const dur = +(A.dur || meta.dur);
  const t0 = +(A.from || 0), t1 = A.to ? +A.to : dur;
  const alpha = A.alpha ? (A.alpha === true ? "mov" : A.alpha) : null;
  const cues = await page.evaluate(() => window.CUES || []);
  fs.writeFileSync(out("_cues.json"), JSON.stringify({ fps, dur, w: W, h: H, cues }, null, 1));

  // ---------------------------------------------------------------- lint
  let lintRep = null;
  if (A.lint || A.preview || A.strict) {
    const seen = new Map(), blocks = new Map();
    const step = 0.1;
    for (let t = t0; t <= t1 + 1e-6; t += step) {
      const r = await page.evaluate((t) => { window.render(t); const l = window.__lint(t); return { issues: l.issues, blocks: l.blocks }; }, t);
      for (const is of r.issues) {
        const key = is.type + "|" + is.text;
        const s = seen.get(key) || { ...is, times: [] };
        s.times.push(t);
        seen.set(key, s);
      }
      const now = new Set();
      for (const b of r.blocks) {
        if (now.has(b.block)) continue;
        now.add(b.block);
        const s = blocks.get(b.block) || { ...b, visible: 0 };
        s.visible += step;
        blocks.set(b.block, s);
      }
    }
    // Reading time: ~4 words/s plus 0.4 s to find the text. Spoken captions (data-caption) are exempt.
    const reading = [];
    for (const b of blocks.values()) {
      const need = 0.4 + b.words / 4;
      if (!b.caption && b.visible + 0.05 < need && t1 - t0 > need) reading.push({ sev: "warn", type: "too-short-to-read", text: `${b.text} (${b.visible.toFixed(1)}s on screen, needs ${need.toFixed(1)}s)` });
    }
    // A problem counts only if it holds long enough to be seen: text passing through during a camera move is fine.
    const MIN = { "text-overlap": 0.2, "clipped-text": 0.1, "off-canvas": 0.3, "outside-safe-zone": 0.4, "small-text": 0.4 };
    const all = [];
    for (const s of seen.values()) {
      const runs = [];
      for (const t of s.times) {
        const last = runs[runs.length - 1];
        if (last && t - last.to <= step * 1.5) last.to = t; else runs.push({ from: t, to: t });
      }
      const kept = runs.filter((r) => r.to - r.from + step >= (MIN[s.type] ?? 0.2) - 1e-6);
      if (kept.length) all.push({ sev: s.sev, type: s.type, text: s.text, at: kept.map((r) => `${r.from.toFixed(1)}–${(r.to + step).toFixed(1)}s`).join(", ") });
    }
    all.push(...reading);
    lintRep = { errors: all.filter((x) => x.sev === "error").length, warnings: all.filter((x) => x.sev === "warn").length, issues: all };
    fs.writeFileSync(out("_lint.json"), JSON.stringify(lintRep, null, 1));
    console.log(`lint: ${lintRep.errors} error(s), ${lintRep.warnings} warning(s)`);
    for (const x of all) console.log(`  ${x.sev === "error" ? "ERROR" : "warn "} ${x.type.padEnd(18)} ${x.at || "      "} ${x.text}`);
  }

  // ---------------------------------------------------------------- stills + contact sheet
  const times = !A.stills || A.stills === true || A.stills === "auto"
    ? Array.from({ length: 8 }, (_, i) => t0 + ((t1 - t0 - 0.05) * i) / 7)
    : String(A.stills).split(",").map(Number);
  const items = [];
  for (const t of times) {
    const f = out(`_t${t.toFixed(2).padStart(5, "0")}.png`);
    const boxes = await page.evaluate((t) => { window.render(t); return window.__lint(t).issues.map((i) => ({ ...i.box, sev: i.sev })); }, t);
    await page.screenshot({ path: f, omitBackground: !!alpha });
    items.push({ file: f, label: `${t.toFixed(2)} s`, boxes });
  }
  const safe = await page.evaluate(() => { window.render(0); return window.__lint(0).safe; });
  await buildSheet(browser, items, out("_sheet.png"), { W, H, checker: !!alpha, safe, title: `${stem} · ${W}×${H} · ${dur}s @ ${fps}fps` });
  console.log("stills: " + items.map((i) => show(i.file)).join(" "));
  console.log("sheet:  " + show(out("_sheet.png")));

  // ---------------------------------------------------------------- cover + grid crop
  const coverT = meta.cover != null ? meta.cover : t1 - 0.05;
  await page.evaluate((t) => window.render(t), coverT);
  await page.screenshot({ path: out("_cover.png"), omitBackground: !!alpha });
  if (H / W > 4 / 3 + 0.01) {
    const gh = Math.round((W * 4) / 3);
    await page.screenshot({ path: out("_grid.png"), clip: { x: 0, y: Math.round((H - gh) / 2), width: W, height: gh } });
  }

  if (A.preview) {
    await browser.close();
    if (A.strict && lintRep && lintRep.errors) process.exit(2);
    return;
  }

  // ---------------------------------------------------------------- video
  // Adaptive motion blur: per frame, the engine reports how far anything moves on screen while the shutter is open
  // (window.__motion); the frame gets enough sub-frames to keep samples <= --blur-px apart (capped by --blur), and
  // they are averaged in premultiplied alpha. Static frames cost one screenshot.
  const maxN = A.blur === "auto" ? 32 : Math.max(1, parseInt(A.blur || 1, 10));
  const spacing = +(A["blur-px"] || 6);
  const shutter = (+(A.shutter || 180)) / 360;
  const png = !!alpha || !!A.png;
  const vf = [];
  let acc = null;
  if (maxN > 1) {
    acc = await browser.newPage({ viewport: { width: 64, height: 64 } });
    await acc.setContent(`<canvas id="c"></canvas><script>
      window.avg = async (list, type) => {
        const c = document.getElementById("c");
        let w, h, sum, ctx;
        for (const b64 of list) {
          const blob = await (await fetch("data:image/" + type + ";base64," + b64)).blob();
          const img = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
          if (!sum) { w = img.width; h = img.height; c.width = w; c.height = h; ctx = c.getContext("2d", { willReadFrequently: true }); sum = new Float32Array(w * h * 4); }
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0);
          const d = ctx.getImageData(0, 0, w, h).data;
          for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; sum[i] += d[i] * a; sum[i + 1] += d[i + 1] * a; sum[i + 2] += d[i + 2] * a; sum[i + 3] += a; }
        }
        const out = ctx.createImageData(w, h), o = out.data, n = list.length;
        for (let i = 0; i < o.length; i += 4) { const a = sum[i + 3]; if (a > 0) { o[i] = sum[i] / a; o[i + 1] = sum[i + 1] / a; o[i + 2] = sum[i + 2] / a; } o[i + 3] = (a / n) * 255; }
        ctx.putImageData(out, 0, 0);
        return c.toDataURL(type === "png" ? "image/png" : "image/jpeg", 0.95).split(",")[1];
      };
    </script>`);
  }
  let enc, ext;
  if (alpha === "webm") {
    ext = "webm";
    enc = ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "26", "-row-mt", "1", "-auto-alt-ref", "0"];
  } else if (alpha) {
    ext = "mov";
    enc = ["-c:v", "prores_ks", "-profile:v", "4", "-pix_fmt", "yuva444p10le", "-vendor", "apl0", "-alpha_bits", "16"];
  } else {
    ext = "mp4";
    vf.push("scale=out_color_matrix=bt709:out_range=tv", "format=yuv420p");
    enc = ["-c:v", "libx264", "-crf", String(A.crf || 17), "-preset", "slow", "-profile:v", "high", "-movflags", "+faststart",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
  }
  const video = out("." + ext);
  const ffArgs = ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", png ? "png" : "mjpeg", "-i", "-",
    ...(vf.length ? ["-vf", vf.join(",")] : []), ...enc, "-r", String(fps), video];
  const ff = spawn("ffmpeg", ffArgs, { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg exited " + c)))));
  const frames = Math.round((t1 - t0) * fps);
  const started = Date.now();
  const shot = () => page.screenshot(png ? { type: "png", omitBackground: !!alpha } : { type: "jpeg", quality: 95 });
  let blurred = 0, samples = 0;
  for (let f = 0; f < frames; f++) {
    const t = t0 + f / fps;
    let N = 1;
    if (maxN > 1) {
      const moved = await page.evaluate(([t, dt]) => window.__motion(t, dt), [t, shutter / fps]);
      N = Number.isFinite(moved) ? Math.min(maxN, Math.max(1, Math.ceil(moved / spacing))) : maxN;   // unknown speed: full blur, never 0 samples
    }
    let buf;
    if (N === 1) {
      await page.evaluate((t) => window.render(t), t);
      buf = await shot();
    } else {
      const list = [];
      for (let k = 0; k < N; k++) {
        await page.evaluate((t) => window.render(t), t + ((k / N) * shutter) / fps);
        list.push((await shot()).toString("base64"));
      }
      buf = Buffer.from(await acc.evaluate(([l, ty]) => window.avg(l, ty), [list, png ? "png" : "jpeg"]), "base64");
      blurred++;
    }
    samples += N;
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (f % (fps * 2) === 0) process.stdout.write(`\rframe ${f}/${frames}`);
  }
  ff.stdin.end();
  await done;
  await browser.close();
  console.log(`\rvideo:  ${show(video)} (${frames} frames${blurred ? `, ${blurred} motion-blurred, ${samples} samples` : ""}, ${((Date.now() - started) / 1000).toFixed(0)} s)`);
  console.log("cues:   " + show(out("_cues.json")) + ` (${cues.length})`);
  if (A.strict && lintRep && lintRep.errors) process.exit(2);
})().catch((e) => {
  console.error(e.stack || String(e));
  process.exit(1);
});
