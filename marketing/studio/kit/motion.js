/* ProHost Studio motion engine (v2).
 *
 * Deterministic: window.render(t) sets every animated style for time t (seconds), so any frame can be rendered,
 * re-rendered or motion-blurred exactly. No CSS animations or transitions, no Date.now(), no Math.random().
 * Guide: .claude/skills/claude-motion-design/SKILL.md (API) and .claude/skills/claude-motion/SKILL.md (taste).
 *
 *   S.scene({ w: 1080, h: 1920, dur: 12, fps: 30, safe: "vertical" });
 *   S.setup(() => {                       // runs once, after fonts load (layout-dependent work goes here)
 *     const words = S.split("#hook", { by: "words" });
 *     S.in(words, 0, "mask", { stagger: 0.08, sfx: "swish" });
 *     const cam = S.camera("#world");
 *     cam.focus("#card", 2.4, 0.7, { zoom: 1.1, ease: "whip" });
 *     S.count("#stat", 3.0, 1.2, { to: 57, suffix: "%" });
 *     S.speed((t, dt) => px);             // motion made in S.custom / S.loop (3D turns) reports its on-screen travel for blur
 *   });
 */
(function (global) {
  "use strict";

  // Masks for S.split(): the padding/negative margin leaves room for ascenders, descenders and Arabic marks.
  const css = document.createElement("style");
  css.textContent =
    ".s-m{display:inline-block;vertical-align:top}.s-mask{overflow:hidden;padding:.2em .06em .24em;margin:-.2em -.06em -.24em}" +
    ".s-u{display:inline-block}.s-line{display:block}";
  (document.head || document.documentElement).appendChild(css);

  // ---------------------------------------------------------------- easing
  function cubicBezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dsx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) {
        const e = sx(t) - x;
        if (Math.abs(e) < 1e-7) return sy(t);
        const d = dsx(t);
        if (Math.abs(d) < 1e-7) break;
        t -= e / d;
      }
      let lo = 0, hi = 1;
      t = x;
      for (let i = 0; i < 40; i++) {
        const v = sx(t);
        if (Math.abs(v - x) < 1e-7) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }

  const ease = {
    linear: (p) => p,
    out: cubicBezier(0.16, 1, 0.3, 1),          // expo-out: quick start, long soft landing. Default entrance.
    outSoft: cubicBezier(0.33, 1, 0.68, 1),     // cubic-out: calmer, for big or heavy things
    in: cubicBezier(0.7, 0, 0.84, 0),           // exits: accelerate away
    inOut: cubicBezier(0.65, 0, 0.35, 1),       // camera moves, morphs, position changes on screen
    whip: cubicBezier(0.87, 0, 0.13, 1),        // whip pans and hard transitions (render with --blur)
    back: cubicBezier(0.34, 1.56, 0.64, 1),     // small overshoot: badges, pills, icons
    anticipate: cubicBezier(0.36, 0, 0.66, -0.56), // wind-up before an exit
  };

  // Physical spring from 0 to 1 (damped harmonic oscillator). Returns an easing with .duration = settle time.
  function spring(o) {
    o = o || {};
    const k = o.stiffness ?? 170, c = o.damping ?? 18, m = o.mass ?? 1;
    const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
    let x;
    if (z < 1) {
      const wd = w0 * Math.sqrt(1 - z * z);
      x = (t) => 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
    } else if (z === 1) {
      x = (t) => 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    } else {
      const s = Math.sqrt(z * z - 1), r1 = -w0 * (z - s), r2 = -w0 * (z + s);
      x = (t) => 1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2);
    }
    let settle = 0;
    for (let t = 0; t < 8; t += 1 / 240) if (Math.abs(1 - x(t)) > 0.002) settle = t;
    settle = Math.max(0.1, settle + 1 / 240);
    const f = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : x(p * settle));
    f.duration = settle;
    return f;
  }
  const springs = {
    gentle: { stiffness: 120, damping: 20 },          // settles without visible overshoot
    snappy: { stiffness: 400, damping: 30 },          // UI-like, tiny overshoot
    bouncy: { stiffness: 220, damping: 12 },          // playful, 2 visible bounces
    heavy: { stiffness: 90, damping: 20, mass: 1.6 }, // big cards, slow and weighty
  };
  function getEase(e) {
    if (typeof e === "function") return e;
    if (e == null) return ease.out;
    if (ease[e]) return ease[e];
    if (e === "spring") return spring();
    if (typeof e === "string" && e.startsWith("spring.")) return spring(springs[e.slice(7)]);
    if (typeof e === "object") return spring(e);
    throw new Error("unknown ease " + e);
  }

  // ---------------------------------------------------------------- state
  const META = { w: 1080, h: 1920, dur: 10, fps: 30, safe: "vertical", bg: null, cover: null };
  const targets = [];   // animated things (elements, cameras)
  const tracks = [];    // {tg, ch, start, dur, from, to, ease}
  const customs = [];   // {el, start, dur, fn, ease, i}
  const loops = [];
  const speeds = [];   // S.speed(fn): (t, dt) => px a page's own S.custom / S.loop motion (3D turns, flips) travels, for motion blur
  const cues = [];
  let setupFn = null, ready = false;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, e) => a + (b - a) * e;
  // Deterministic pseudo-random in [0,1) from an integer seed (no Math.random: frames must be reproducible).
  const rand = (n) => { let t = (n * 0x6d2b79f5 + 0x9e3779b9) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const EL_DEF = { x: 0, y: 0, xp: 0, yp: 0, scale: 1, sx: 1, sy: 1, rotate: 0, skew: 0, opacity: 1, blur: 0, bright: 1, wipe: 1 };
  const TF = ["x", "y", "xp", "yp", "scale", "sx", "sy", "rotate", "skew"];

  function elTarget(el) {
    if (el.__st) return el.__st;
    const base = getComputedStyle(el).transform;
    const st = {
      el,
      base: base && base !== "none" ? base : "",
      wipeDir: "left",
      def: (ch) => EL_DEF[ch],
      // Approximate on-screen travel of the element between two states (for adaptive motion blur).
      speed(a, b) {
        const g = (o, k) => (k in o ? o[k] : EL_DEF[k]);
        // SVG elements have no offsetWidth: measure their box instead, or a NaN here gives the blur zero samples.
        const bb = el.offsetWidth === undefined ? el.getBoundingClientRect() : null;
        const w = bb ? bb.width : el.offsetWidth, h = bb ? bb.height : el.offsetHeight, R = Math.max(w, h) / 2;
        let d = Math.hypot(g(b, "x") - g(a, "x") + ((g(b, "xp") - g(a, "xp")) * w) / 100, g(b, "y") - g(a, "y") + ((g(b, "yp") - g(a, "yp")) * h) / 100);
        d += Math.abs(g(b, "scale") * g(b, "sx") - g(a, "scale") * g(a, "sx")) * R + Math.abs(g(b, "scale") * g(b, "sy") - g(a, "scale") * g(a, "sy")) * R;
        d += ((Math.abs(g(b, "rotate") - g(a, "rotate")) * Math.PI) / 180) * R;
        d += Math.abs(g(b, "wipe") - g(a, "wipe")) * Math.max(w, h);
        return d;
      },
      apply(v) {
        const s = el.style;
        let tf = false;
        for (const k of TF) if (k in v) { tf = true; break; }
        if (tf) {
          const g = (k) => (k in v ? v[k] : EL_DEF[k]);
          let t = "";
          if (g("xp") || g("yp")) t += `translate(${g("xp")}%, ${g("yp")}%) `;
          t += `translate(${g("x").toFixed(2)}px, ${g("y").toFixed(2)}px)`;
          if (g("rotate")) t += ` rotate(${g("rotate").toFixed(3)}deg)`;
          if (g("skew")) t += ` skewX(${g("skew").toFixed(3)}deg)`;
          const sx = g("scale") * g("sx"), sy = g("scale") * g("sy");
          if (sx !== 1 || sy !== 1) t += ` scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
          s.transform = (st.base ? st.base + " " : "") + t;
        }
        if ("opacity" in v) s.opacity = clamp01(v.opacity).toFixed(4);
        if ("blur" in v || "bright" in v) {
          const b = v.blur ?? 0, br = v.bright ?? 1;
          s.filter = (b > 0.05 ? `blur(${b.toFixed(2)}px) ` : "") + (br !== 1 ? `brightness(${br.toFixed(3)})` : "") || "none";
        }
        if ("wipe" in v) {
          const w = (1 - clamp01(v.wipe)) * 100;
          let dir = st.wipeDir;
          if (dir === "start" || dir === "end") {
            const rtl = getComputedStyle(el).direction === "rtl";
            dir = (dir === "start") !== rtl ? "left" : "right";
          }
          const ins = { left: `0 ${w}% 0 0`, right: `0 0 0 ${w}%`, up: `${w}% 0 0 0`, down: `0 0 ${w}% 0`, center: `0 ${w / 2}% 0 ${w / 2}%` }[dir];
          s.clipPath = w <= 0.001 ? "none" : `inset(${ins})`;
        }
      },
    };
    el.__st = st;
    targets.push(st);
    return st;
  }

  function els(sel) {
    if (typeof sel === "string") return Array.from(document.querySelectorAll(sel));
    if (sel instanceof Element) return [sel];
    return Array.from(sel);
  }

  function order(n, i, from) {
    if (from === "end") return n - 1 - i;
    if (from === "center") return Math.abs(i - (n - 1) / 2);
    if (from === "random") return rand(i + 1) * n;
    return i;
  }

  // ---------------------------------------------------------------- core tween
  // props: { ch: to } or { ch: [from, to] }. opts: ease, stagger, staggerFrom, dir (wipe), sfx, sfxAt, sfxGain, sfxEach
  function tween(sel, start, dur, props, opts) {
    opts = opts || {};
    const list = els(sel);
    const e = getEase(opts.ease);
    const d = dur == null ? e.duration || 0.6 : dur;
    list.forEach((el, i) => {
      const tg = elTarget(el);
      if (opts.dir) tg.wipeDir = opts.dir;
      const s0 = start + (opts.stagger || 0) * order(list.length, i, opts.staggerFrom);
      for (const ch of Object.keys(props)) {
        const v = props[ch];
        const [from, to] = Array.isArray(v) ? v : [undefined, v];
        tracks.push({ tg, ch, start: s0, dur: d, from, to, ease: e });
      }
      if (opts.sfx && (i === 0 || opts.sfxEach)) cue(opts.sfxAt != null && i === 0 ? opts.sfxAt : s0, opts.sfx, opts.sfxGain);
    });
    return list;
  }
  const to = (sel, start, dur, props, opts) => tween(sel, start, dur, props, opts);
  // from(): animate FROM the given values to the natural state (defaults), e.g. S.from(".card", 1, 0.6, { y: 80, opacity: 0 })
  function from(sel, start, dur, props, opts) {
    const p = {};
    for (const k of Object.keys(props)) p[k] = [props[k], EL_DEF[k]];
    return tween(sel, start, dur, p, opts);
  }
  const set = (sel, t, props) => tween(sel, t, 0, props, { ease: "linear" });

  // ---------------------------------------------------------------- presets
  // Entrances default to 0.6 s expo-out; exits are shorter (0.35 s) and accelerate away.
  const IN = {
    rise: { y: [70, 0], opacity: [0, 1] },
    drop: { y: [-70, 0], opacity: [0, 1] },
    pop: { scale: [0.6, 1], opacity: [0, 1] },
    zoom: { scale: [1.25, 1], opacity: [0, 1] },
    blur: { blur: [24, 0], scale: [1.08, 1], opacity: [0, 1] },       // focus pull
    slideStart: { x: [-140, 0], opacity: [0, 1] },
    slideEnd: { x: [140, 0], opacity: [0, 1] },
    mask: { yp: [140, 0] },                                            // use on S.split(...) units: rises out of its mask
    wipe: { wipe: [0, 1] },
    fade: { opacity: [0, 1] },
    flip: { sy: [0, 1], opacity: [0, 1] },
  };
  const OUT = {
    rise: { y: [0, -60], opacity: [1, 0] },
    drop: { y: [0, 60], opacity: [1, 0] },
    pop: { scale: [1, 0.7], opacity: [1, 0] },
    zoom: { scale: [1, 1.2], opacity: [1, 0] },
    blur: { blur: [0, 24], opacity: [1, 0] },
    slideStart: { x: [0, -140], opacity: [1, 0] },
    slideEnd: { x: [0, 140], opacity: [1, 0] },
    mask: { yp: [0, -140] },
    wipe: { wipe: [1, 0] },
    fade: { opacity: [1, 0] },
  };
  function rtlAware(name, el) {
    if (!el || (name !== "slideStart" && name !== "slideEnd")) return name;
    return getComputedStyle(el).direction === "rtl" ? (name === "slideStart" ? "slideEnd" : "slideStart") : name;
  }
  function enter(sel, start, preset, opts) {
    opts = Object.assign({ ease: preset === "pop" ? "back" : "out" }, opts);
    const list = els(sel);
    const name = rtlAware(preset, list[0]);
    const p = IN[name];
    if (!p) throw new Error("unknown entrance " + preset);
    const d = opts.dur ?? (getEase(opts.ease).duration || (preset === "wipe" ? 0.7 : 0.6));
    const scaled = {};
    const k = opts.amount ?? 1;
    for (const ch of Object.keys(p)) {
      const [a, b] = p[ch];
      scaled[ch] = ch === "opacity" || ch === "wipe" ? [a, b] : [b + (a - b) * k, b];
    }
    return tween(list, start, d, scaled, opts);
  }
  function exit(sel, start, preset, opts) {
    opts = Object.assign({ ease: "in" }, opts);
    const list = els(sel);
    const p = OUT[rtlAware(preset, list[0])];
    if (!p) throw new Error("unknown exit " + preset);
    return tween(list, start, opts.dur ?? 0.35, p, opts);
  }

  // ---------------------------------------------------------------- text
  // Splits text into units wrapped in masks. Arabic/Hebrew never split by character (letters join): falls back to words.
  // Returns the units (animate them with S.in(units, t, "mask"|"rise"|...)).
  function split(sel, o) {
    o = o || {};
    const by = o.by || "words";
    const mask = o.mask !== false;
    const units = [];
    els(sel).forEach((el) => {
      if (el.__units) { units.push(...el.__units); return; }
      const rtl = /[֐-ࣿיִ-﻿]/.test(el.textContent);
      const unit = by === "chars" && rtl ? "words" : by;
      const mk = (content, block) => {
        const m = document.createElement("span");
        m.className = "s-m" + (mask ? " s-mask" : "") + (block ? " s-line" : "");
        const u = document.createElement("span");
        u.className = "s-u";
        if (typeof content === "string") u.textContent = content; else u.appendChild(content);
        m.appendChild(u);
        return m;
      };
      const out = [];
      const frag = document.createDocumentFragment();
      Array.from(el.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const parts = unit === "chars" ? Array.from(n.textContent) : n.textContent.split(/(\s+)/);
          for (const p of parts) {
            if (!p) continue;
            if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(" "));
            else { const m = mk(p); out.push(m); frag.appendChild(m); }
          }
        } else if (n.nodeType === 1) {
          if (n.tagName === "BR") { frag.appendChild(n); return; }
          const m = mk(n);  // keeps inline elements (e.g. <em class="accent">) as one unit
          out.push(m);
          frag.appendChild(m);
        }
      });
      el.textContent = "";
      el.appendChild(frag);
      let res = out;
      if (unit === "lines") {
        const rows = [];
        for (const m of out) {
          const top = Math.round(m.offsetTop);
          let row = rows.find((r) => Math.abs(r.top - top) < 4);
          if (!row) rows.push((row = { top, items: [] }));
          row.items.push(m);
        }
        el.textContent = "";
        res = rows.map((r) => {
          const holder = document.createElement("span");
          r.items.forEach((m, i) => {
            if (i) holder.appendChild(document.createTextNode(" "));
            const u = m.firstChild;
            while (u.firstChild) holder.appendChild(u.firstChild);
          });
          const line = mk(holder, true);
          el.appendChild(line);
          return line;
        });
      }
      el.__units = res.map((m) => m.firstChild);
      units.push(...el.__units);
    });
    return units;
  }

  // Animated number. o: { from=0, to, decimals=0, prefix, suffix, ease="out", digits:"latn"|"arab", group=true, ticks=0 }
  function count(sel, start, dur, o) {
    o = o || {};
    const e = getEase(o.ease || "out");
    const arab = o.digits === "arab";
    const fmt = (v) => {
      let s = v.toFixed(o.decimals || 0);
      if (o.group !== false) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      if (arab) s = s.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]).replace(/,/g, "٬").replace(/\./g, "٫");
      return (o.prefix || "") + s + (o.suffix || "");
    };
    els(sel).forEach((el, i) => customs.push({ el, start, dur, ease: e, i, fn: (k) => { el.textContent = fmt(lerp(o.from || 0, o.to, k)); } }));
    for (let k = 1; k <= (o.ticks || 0); k++) cue(start + (dur * k) / (o.ticks + 1) * 0.8, "tick", 0.6);
  }

  // Free-form track: fn(easedProgress, rawProgress, el, i) for start..start+dur. Before start, the first custom of an element applies at 0.
  function custom(sel, start, dur, fn, opts) {
    opts = opts || {};
    const e = getEase(opts.ease || "linear");
    els(sel).forEach((el, i) => customs.push({ el, start: start + (opts.stagger || 0) * i, dur, ease: e, i, fn: (k, p) => fn(k, p, el, i) }));
  }
  const loop = (fn) => loops.push(fn);

  // ---------------------------------------------------------------- camera
  // The world element holds the whole layout (can be bigger than the frame). The camera looks at a world point
  // (x, y = frame centre) with a zoom and a roll. Children with data-depth="0.5" move at half speed (parallax).
  function camera(worldSel, o) {
    o = o || {};
    const el = document.querySelector(worldSel);
    if (!el) throw new Error("camera: no " + worldSel);
    const W = META.w, H = META.h;
    const DEF = { cx: o.x ?? W / 2, cy: o.y ?? H / 2, zoom: o.zoom ?? 1, rot: 0 };
    const shakes = [];
    const layers = Array.from(el.querySelectorAll("[data-depth]"));
    const params = (v, t) => {
      let cx = v.cx ?? DEF.cx, cy = v.cy ?? DEF.cy, z = v.zoom ?? DEF.zoom, r = v.rot ?? 0;
      for (const s of shakes) {
        const p = (t - s.start) / s.dur;
        if (p < 0 || p > 1) continue;
        const env = Math.pow(1 - p, 2) * s.amp, w = 2 * Math.PI * s.freq * (t - s.start);
        cx += env * (0.6 * Math.sin(w + 1.3) + 0.4 * Math.sin(w * 1.7 + 0.4));
        cy += env * (0.6 * Math.sin(w * 1.13 + 2.1) + 0.4 * Math.sin(w * 2.3));
        r += env * 0.03 * Math.sin(w * 0.9 + 0.7);
      }
      return { cx, cy, z, r };
    };
    const tg = {
      el,
      def: (ch) => DEF[ch],
      // On-screen distance the frame corners travel between two camera states (for adaptive motion blur).
      speed(a, b, ta, tb) {
        const A = params(a, ta), B = params(b, tb);
        let m = 0;
        for (const [sx, sy] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]]) {
          const ra = (A.r * Math.PI) / 180, rb = (B.r * Math.PI) / 180;
          const dx = (sx - W / 2) / A.z, dy = (sy - H / 2) / A.z;
          const px = A.cx + dx * Math.cos(ra) - dy * Math.sin(ra), py = A.cy + dx * Math.sin(ra) + dy * Math.cos(ra);
          const qx = (px - B.cx) * B.z, qy = (py - B.cy) * B.z;
          const ex = W / 2 + qx * Math.cos(-rb) - qy * Math.sin(-rb), ey = H / 2 + qx * Math.sin(-rb) + qy * Math.cos(-rb);
          m = Math.max(m, Math.hypot(ex - sx, ey - sy));
        }
        return m;
      },
      apply(v, t) {
        const { cx, cy, z, r } = params(v, t);
        el.style.transformOrigin = "0 0";
        el.style.transform = `translate(${W / 2}px, ${H / 2}px) rotate(${(-r).toFixed(3)}deg) scale(${z.toFixed(4)}) translate(${(-cx).toFixed(2)}px, ${(-cy).toFixed(2)}px)`;
        for (const l of layers) {
          const d = parseFloat(l.dataset.depth);
          l.style.transform = `translate(${((cx - DEF.cx) * (1 - d)).toFixed(2)}px, ${((cy - DEF.cy) * (1 - d)).toFixed(2)}px)`;
        }
      },
    };
    targets.push(tg);
    tracks.push({ tg, ch: "cx", start: -1, dur: 0, from: DEF.cx, to: DEF.cx, ease: ease.linear });
    const api = {
      // Move the camera to look at world point (x, y) with zoom/rotate. Whooshes peak at mid-move by default.
      to(start, dur, p, opts) {
        opts = Object.assign({ ease: "inOut" }, opts);
        const e = getEase(opts.ease);
        const map = { x: "cx", y: "cy", zoom: "zoom", rotate: "rot" };
        for (const k of Object.keys(p)) tracks.push({ tg, ch: map[k], start, dur, from: undefined, to: p[k], ease: e });
        if (opts.sfx) cue(opts.sfxAt ?? start + dur * 0.5, opts.sfx, opts.sfxGain);
        return api;
      },
      // Centre the camera on an element (measured from the untransformed layout).
      focus(sel, start, dur, opts) {
        opts = opts || {};
        const t = document.querySelector(sel);
        if (!t) throw new Error("camera.focus: no " + sel);
        let x = 0, y = 0, n = t;
        while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return api.to(start, dur, { x: x + t.offsetWidth / 2 + (opts.dx || 0), y: y + t.offsetHeight / 2 + (opts.dy || 0), zoom: opts.zoom ?? 1, rotate: opts.rotate ?? 0 }, opts);
      },
      cut(t, p) { return api.to(t, 0, p, { ease: "linear" }); },
      shake(start, dur, amp, freq) { shakes.push({ start, dur: dur || 0.45, amp: amp ?? 14, freq: freq || 9 }); return api; },
    };
    return api;
  }

  // ---------------------------------------------------------------- sound cues
  // Every motion beat that deserves a sound registers a cue; render.js writes them to <name>_cues.json and mix.js
  // places the sound so its hit lands exactly on t. Kinds: whoosh swish riser pop click tick impact chime type sparkle.
  function cue(t, kind, gain) { cues.push({ t: +t.toFixed(4), k: kind, g: gain ?? 1 }); }

  // ---------------------------------------------------------------- scene + render
  function scene(o) {
    Object.assign(META, o || {});
    const r = document.documentElement;
    r.style.width = document.body.style.width = META.w + "px";
    r.style.height = document.body.style.height = META.h + "px";
    r.style.overflow = document.body.style.overflow = "hidden";
    if (META.bg) document.body.style.background = META.bg;
    if (META.lang) r.lang = META.lang;
    if (META.dir) r.dir = META.dir;
  }

  function finalize() {
    // Resolve missing "from" values by continuity: a track starts where the previous one on that channel is at that moment.
    const groups = new Map();
    for (const tr of tracks) {
      let g = groups.get(tr.tg);
      if (!g) groups.set(tr.tg, (g = {}));
      (g[tr.ch] = g[tr.ch] || []).push(tr);
    }
    for (const [tg, chans] of groups) {
      for (const ch of Object.keys(chans)) {
        const L = chans[ch].sort((a, b) => a.start - b.start);
        L.forEach((tr, i) => {
          if (tr.from === undefined) tr.from = i === 0 ? tg.def(ch) : valueAt(L.slice(0, i), tr.start, tg, ch);
          if (tr.to === undefined) tr.to = tg.def(ch);
        });
        chans[ch] = L;
      }
    }
    for (const tg of targets) tg.chans = groups.get(tg) || {};
    customs.sort((a, b) => a.start - b.start);
    cues.sort((a, b) => a.t - b.t);
  }
  function valueAt(L, t, tg, ch) {
    if (!L.length) return tg.def(ch);
    if (t < L[0].start) return L[0].from;
    let tr = L[0];
    for (const x of L) if (x.start <= t) tr = x;
    const p = tr.dur > 0 ? clamp01((t - tr.start) / tr.dur) : 1;
    return lerp(tr.from, tr.to, tr.ease(p));
  }

  function init() {
    if (ready) return;
    ready = true;
    if (setupFn) setupFn();
    finalize();
  }

  function render(t) {
    init();
    for (const tg of targets) {
      const v = {};
      for (const ch of Object.keys(tg.chans)) v[ch] = valueAt(tg.chans[ch], t, tg, ch);
      tg.apply(v, t);
    }
    const byEl = new Map();
    for (const c of customs) {
      const cur = byEl.get(c.el);
      if (!cur || c.start <= t) byEl.set(c.el, c);
    }
    for (const c of byEl.values()) {
      const p = c.dur > 0 ? clamp01((t - c.start) / c.dur) : t >= c.start ? 1 : 0;
      c.fn(c.ease(p), p);
    }
    for (const f of loops) f(t);
  }

  // Largest on-screen movement (px) of any animated target between t and t + dt (render.js uses it for motion blur).
  function motion(t, dt) {
    init();
    let max = 0;
    for (const tg of targets) {
      if (!tg.speed) continue;
      const a = {}, b = {};
      for (const ch of Object.keys(tg.chans)) { a[ch] = valueAt(tg.chans[ch], t, tg, ch); b[ch] = valueAt(tg.chans[ch], t + dt, tg, ch); }
      max = Math.max(max, tg.speed(a, b, t, t + dt));
    }
    for (const f of speeds) { const v = +f(t, dt); if (Number.isFinite(v)) max = Math.max(max, v); }
    return max;
  }

  // ---------------------------------------------------------------- layout lint (used by render.js --lint)
  const SAFE = {
    vertical: { top: 250, bottom: 450, left: 70, right: 150 }, // Instagram Reels UI at 1080x1920 (buttons right, caption and audio line at the bottom); also fits TikTok / Shorts
    story: { top: 250, bottom: 250, left: 60, right: 60 }, // Instagram Stories: progress bar and handle on top, reply field at the bottom
    feed: { top: 60, bottom: 60, left: 70, right: 70 },          // 4:5 post; the profile grid crops 34 px each side
    square: { top: 60, bottom: 60, left: 60, right: 60 },
    landscape: { top: 54, bottom: 54, left: 96, right: 96 },     // 16:9 title-safe (90%)
    none: { top: 0, bottom: 0, left: 0, right: 0 },
  };
  function safeRect() {
    const s = SAFE[META.safe] || SAFE.none;
    const k = META.w / (META.safe === "landscape" ? 1920 : 1080);
    return { left: s.left * k, top: s.top * k, right: META.w - s.right * k, bottom: META.h - s.bottom * k };
  }
  function isBlock(el) {
    const d = getComputedStyle(el).display;
    return !/^inline/.test(d) && d !== "contents";
  }
  let sid = 0;
  function lint() {
    const W = META.w, H = META.h, safe = safeRect();
    const minFont = META.minFont || (META.w >= META.h ? 24 : 30);
    const items = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (el.closest("[data-lint-ignore]")) continue;
      let own = false;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { own = true; break; }
      if (!own) continue;
      let op = 1, hidden = false;
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.display === "none" || cs.visibility === "hidden") { hidden = true; break; }
        op *= parseFloat(cs.opacity);
      }
      if (hidden || op < 0.15) continue;
      const r0 = el.getBoundingClientRect();
      let r = { left: r0.left, top: r0.top, right: r0.right, bottom: r0.bottom };
      for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.overflow !== "visible" || cs.clipPath !== "none") {
          const a = n.getBoundingClientRect();
          let c = { left: a.left, top: a.top, right: a.right, bottom: a.bottom };
          const m = /^inset\(([^)]*)\)/.exec(cs.clipPath);
          if (m) { // the wipe channel: inset(top right bottom left) in % of the box
            const v = m[1].split(/\s+/).map((x) => parseFloat(x) / 100);
            const [t, rr, b, l] = [v[0] || 0, v[1] ?? v[0] ?? 0, v[2] ?? v[0] ?? 0, v[3] ?? v[1] ?? v[0] ?? 0];
            const w = a.width, h = a.height;
            c = { left: a.left + l * w, top: a.top + t * h, right: a.right - rr * w, bottom: a.bottom - b * h };
          }
          r = { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) };
        }
      }
      if (r.right - r.left < 2 || r.bottom - r.top < 2) continue;
      if (r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H) continue; // entirely off screen
      // Covered by something on top (an end card, a panel)? Visible if any of 5 sample points reaches the element.
      const pts = [[0.5, 0.5], [0.2, 0.3], [0.8, 0.3], [0.2, 0.7], [0.8, 0.7]];
      const seen = pts.some(([fx, fy]) => {
        const x = r.left + (r.right - r.left) * fx, y = r.top + (r.bottom - r.top) * fy;
        if (x < 0 || y < 0 || x >= W || y >= H) return true;
        const h = document.elementFromPoint(x, y);
        return !h || h === el || el.contains(h) || h.contains(el);
      });
      if (!seen) continue;
      let blockEl = el;
      while (blockEl.parentElement && !blockEl.hasAttribute("data-block") && !isBlock(blockEl)) blockEl = blockEl.parentElement;
      if (!blockEl.__sid) blockEl.__sid = ++sid;
      const scale = el.offsetHeight ? r0.height / el.offsetHeight : 1;
      items.push({
        el, r, block: blockEl.__sid,
        text: el.textContent.trim().replace(/\s+/g, " ").slice(0, 48),
        blockText: blockEl.textContent.trim().replace(/\s+/g, " ").slice(0, 60),
        words: blockEl.textContent.trim().split(/\s+/).length,
        caption: !!el.closest("[data-caption]"),
        scale,
        fs: parseFloat(getComputedStyle(el).fontSize) * scale,
      });
    }
    const issues = [];
    const box = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.right - r.left), h: Math.round(r.bottom - r.top) });
    for (const it of items) {
      const r = it.r;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) issues.push({ sev: "error", type: "off-canvas", text: it.text, box: box(r) });
      else if (it.scale >= 0.75 && (r.left < safe.left || r.top < safe.top || r.right > safe.right || r.bottom > safe.bottom)) issues.push({ sev: "warn", type: "outside-safe-zone", text: it.text, box: box(r) });
      // Text the camera has deliberately zoomed out on (scale < 0.75) isn't meant to be read: no size warning.
      if (it.fs < minFont && it.scale >= 0.75) issues.push({ sev: "warn", type: "small-text", text: it.text + ` (${Math.round(it.fs)}px)`, box: box(r) });
      const cs = getComputedStyle(it.el);
      if (cs.overflow !== "visible" && !it.el.classList.contains("s-mask") && (it.el.scrollWidth > it.el.clientWidth + 2 || it.el.scrollHeight > it.el.clientHeight + 2))
        issues.push({ sev: "error", type: "clipped-text", text: it.text, box: box(r) });
    }
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        if (a.block === b.block || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ix <= 0 || iy <= 0) continue;
        const area = (r) => (r.right - r.left) * (r.bottom - r.top);
        if ((ix * iy) / Math.min(area(a.r), area(b.r)) > 0.06)
          issues.push({ sev: "error", type: "text-overlap", text: `"${a.text}" × "${b.text}"`, box: box({ left: Math.max(a.r.left, b.r.left), top: Math.max(a.r.top, b.r.top), right: Math.min(a.r.right, b.r.right), bottom: Math.min(a.r.bottom, b.r.bottom) }) });
      }
    return {
      issues,
      safe,
      blocks: items.filter((it) => it.scale >= 0.75).map((it) => ({ block: it.block, text: it.blockText, words: it.words, caption: it.caption })),
    };
  }

  // ---------------------------------------------------------------- browser preview
  // Open the page with ?play to watch it loop in a browser, ?t=3.2 to freeze a frame, &guides to show the safe zone.
  function preview() {
    const q = new URLSearchParams(location.search);
    if (navigator.webdriver && !q.has("play")) return;
    const guides = q.has("guides");
    document.fonts.ready.then(() => {
      if (guides) {
        const s = safeRect(), g = document.createElement("div");
        g.setAttribute("data-lint-ignore", "");
        Object.assign(g.style, { position: "fixed", left: s.left + "px", top: s.top + "px", width: s.right - s.left + "px", height: s.bottom - s.top + "px", outline: "3px dashed rgba(255,0,80,.8)", zIndex: 99999, pointerEvents: "none" });
        document.body.appendChild(g);
      }
      if (q.has("t")) { render(parseFloat(q.get("t"))); return; }
      if (!q.has("play")) { render(0); return; }
      const t0 = performance.now();
      const tick = () => { render((((performance.now() - t0) / 1000) % META.dur)); requestAnimationFrame(tick); };
      tick();
    });
  }

  const S = { scene, setup: (fn) => { setupFn = fn; }, tween, to, from, set, in: enter, out: exit, split, count, custom, loop, speed: (fn) => speeds.push(fn), camera, cue, ease, cubicBezier, spring, springs, rand, lerp, META };
  global.S = S;
  global.META = META;
  global.render = render;
  global.CUES = cues;
  global.EVENTS = cues; // name used by the older marketing/source pipeline
  global.__lint = lint;
  global.__motion = motion;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", preview);
  else setTimeout(preview, 0);
})(window);
