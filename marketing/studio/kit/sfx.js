#!/usr/bin/env node
/* Procedural sound effects for motion graphics (no samples, no licences: every sound is synthesised, deterministic).
 * Each sound has a "hit": the moment it should land on the motion (a whoosh peaks mid-move, a pop lands on the pop).
 *   node sfx.js [--out dir]      writes every sound as <kind>.wav (48 kHz stereo) + hits.json
 * Kinds: whoosh swish riser pop click tick impact chime type sparkle
 */
"use strict";
const fs = require("fs");
const path = require("path");

const SR = 48000;
const TAU = Math.PI * 2;

function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function bandpass() {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x, f, q) => {
    const w = (TAU * Math.min(f, SR * 0.45)) / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w);
    const y = (a * x - a * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a);
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}
function lowpass() {
  let y = 0;
  return (x, f) => { y += (1 - Math.exp((-TAU * f) / SR)) * (x - y); return y; };
}
function highpass() {
  const lp = lowpass();
  return (x, f) => x - lp(x, f);
}
function buf(sec) {
  const n = Math.round(sec * SR);
  return { L: new Float32Array(n), R: new Float32Array(n) };
}
function normalize(b, peakDb) {
  let m = 1e-9;
  for (let i = 0; i < b.L.length; i++) m = Math.max(m, Math.abs(b.L[i]), Math.abs(b.R[i]));
  const g = Math.pow(10, (peakDb ?? -3) / 20) / m;
  for (let i = 0; i < b.L.length; i++) { b.L[i] *= g; b.R[i] *= g; }
  // 3 ms fade at both ends: no clicks
  const f = Math.min(144, b.L.length >> 1);
  for (let i = 0; i < f; i++) { const k = i / f; b.L[i] *= k; b.R[i] *= k; b.L[b.L.length - 1 - i] *= k; b.R[b.R.length - 1 - i] *= k; }
  return b;
}

const SOUNDS = {
  // Air moving past the camera: band of noise sweeping up to the hit and back down, panning left → right.
  whoosh() {
    const d = 0.7, hit = 0.42, b = buf(d), rnd = prng(11), bl = bandpass(), br = bandpass();
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR, up = t < hit, p = up ? t / hit : (t - hit) / (d - hit);
      const env = up ? Math.pow(p, 2.2) : Math.pow(1 - p, 1.7);
      const f = up ? 380 + 2300 * p * p : 2680 - 2000 * p;
      const n = rnd() * 2 - 1, n2 = rnd() * 2 - 1, pan = t / d;
      b.L[i] = bl(n, f, 1.2) * env * (1.25 - pan * 0.6);
      b.R[i] = br(0.55 * n + 0.45 * n2, f * 1.05, 1.2) * env * (0.65 + pan * 0.6);
    }
    return { b: normalize(b, -3), hit };
  },
  // Short, bright whoosh for text and small elements.
  swish() {
    const d = 0.34, hit = 0.15, b = buf(d), rnd = prng(23), bl = bandpass(), br = bandpass();
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR, up = t < hit, p = up ? t / hit : (t - hit) / (d - hit);
      const env = up ? Math.pow(p, 1.8) : Math.pow(1 - p, 2.2);
      const f = up ? 1200 + 3800 * p : 5000 - 3200 * p;
      const n = rnd() * 2 - 1;
      b.L[i] = bl(n, f, 1.6) * env;
      b.R[i] = br(rnd() * 2 - 1, f, 1.6) * env;
    }
    return { b: normalize(b, -4), hit };
  },
  // Tension build that ends exactly on the cue (put the cue on the reveal).
  riser() {
    const d = 1.6, hit = 1.6, b = buf(d), rnd = prng(5), hp = highpass(), hp2 = highpass();
    let ph = 0;
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR, p = t / d, env = Math.pow(p, 2.4);
      ph += (TAU * (170 + 600 * p * p)) / SR;
      const fc = 200 + 5800 * p * p;
      const tone = 0.35 * Math.sin(ph) + 0.15 * Math.sin(ph * 2.01);
      b.L[i] = (hp(rnd() * 2 - 1, fc) * 0.7 + tone) * env;
      b.R[i] = (hp2(rnd() * 2 - 1, fc) * 0.7 + tone) * env;
    }
    return { b: normalize(b, -4), hit };
  },
  // Rounded pop for pills, badges, icons.
  pop() {
    const d = 0.16, hit = 0.004, b = buf(d), rnd = prng(3);
    let ph = 0;
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR;
      ph += (TAU * (260 + 760 * Math.exp(-t * 45))) / SR;
      const env = Math.exp(-t * 30) * Math.min(1, t / 0.0015);
      const click = t < 0.003 ? (rnd() * 2 - 1) * 0.25 * (1 - t / 0.003) : 0;
      b.L[i] = b.R[i] = Math.sin(ph) * env + click;
    }
    return { b: normalize(b, -4), hit };
  },
  // UI tap.
  click() {
    const d = 0.06, hit = 0.002, b = buf(d), rnd = prng(17), bp = bandpass();
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR;
      const v = bp(rnd() * 2 - 1, 3200, 2) * Math.exp(-t * 170) * 1.6 + Math.sin(TAU * 1850 * t) * Math.exp(-t * 130) * 0.5;
      b.L[i] = b.R[i] = v;
    }
    return { b: normalize(b, -6), hit };
  },
  // Counter tick (use several, quiet).
  tick() {
    const d = 0.035, hit = 0.001, b = buf(d);
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR;
      b.L[i] = b.R[i] = Math.sin(TAU * 3300 * t) * Math.exp(-t * 240);
    }
    return { b: normalize(b, -9), hit };
  },
  // Weighty hit for the hook word, a big number or the end card. Pair with camera shake.
  impact() {
    const d = 1.3, hit = 0.008, b = buf(d), rnd = prng(29), lp = lowpass(), lp2 = lowpass();
    let ph = 0;
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR;
      ph += (TAU * (36 + 68 * Math.exp(-t * 9))) / SR;
      const sub = Math.sin(ph) * Math.exp(-t * 3.1) * Math.min(1, t / 0.002);
      const n = lp(rnd() * 2 - 1, 1400) * Math.exp(-t * 20) * 1.4;
      const n2 = lp2(rnd() * 2 - 1, 1400) * Math.exp(-t * 20) * 1.4;
      b.L[i] = Math.tanh(1.7 * (sub + n));
      b.R[i] = Math.tanh(1.7 * (sub + n2));
    }
    return { b: normalize(b, -2), hit };
  },
  // Bright notification bell for a new request, success, a tick on a list.
  chime() {
    const d = 1.6, hit = 0.004, b = buf(d);
    const parts = [[1318.5, 1, 3.2], [1975.5, 0.55, 4.5], [2637, 0.32, 6], [3638, 0.14, 9]];
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR, a = Math.min(1, t / 0.003);
      let v = 0;
      for (const [f, g, k] of parts) v += g * Math.sin(TAU * f * t) * Math.exp(-t * k);
      b.L[i] = v * a;
      b.R[i] = v * a * 0.92 + 0.08 * Math.sin(TAU * 1321 * t) * Math.exp(-t * 3) * a;
    }
    return { b: normalize(b, -5), hit };
  },
  // One key press (cue each word or a few per line for typing).
  type() {
    const d = 0.05, hit = 0.002, b = buf(d), rnd = prng(41), bp = bandpass();
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR;
      b.L[i] = b.R[i] = bp(rnd() * 2 - 1, 2300, 1.4) * Math.exp(-t * 210) + Math.sin(TAU * 900 * t) * Math.exp(-t * 300) * 0.4;
    }
    return { b: normalize(b, -9), hit };
  },
  // Shimmer for a reveal, a logo, a "done" state.
  sparkle() {
    const d = 0.95, hit = 0.01, b = buf(d), rnd = prng(57);
    const blips = Array.from({ length: 8 }, (_, k) => ({ at: k * 0.075 + rnd() * 0.03, f: 2400 + rnd() * 3000, pan: rnd() }));
    for (let i = 0; i < b.L.length; i++) {
      const t = i / SR;
      let l = 0, r = 0;
      for (const x of blips) {
        const u = t - x.at;
        if (u < 0) continue;
        const v = Math.sin(TAU * x.f * u) * Math.exp(-u * 14) * Math.min(1, u / 0.002);
        l += v * (1 - x.pan); r += v * x.pan;
      }
      b.L[i] = l; b.R[i] = r;
    }
    return { b: normalize(b, -6), hit };
  },
};

const cache = {};
function get(kind) {
  if (!SOUNDS[kind]) return null;
  return (cache[kind] = cache[kind] || SOUNDS[kind]());
}

function writeWav(file, L, R) {
  const n = L.length, data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

module.exports = { SR, SOUNDS, get, writeWav };

if (require.main === module) {
  const i = process.argv.indexOf("--out");
  const dir = path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, "sfx"));
  fs.mkdirSync(dir, { recursive: true });
  const hits = {};
  for (const k of Object.keys(SOUNDS)) {
    const s = get(k);
    writeWav(path.join(dir, k + ".wav"), s.b.L, s.b.R);
    hits[k] = s.hit;
  }
  fs.writeFileSync(path.join(dir, "hits.json"), JSON.stringify(hits, null, 1));
  console.log(`${Object.keys(SOUNDS).length} sounds → ${dir} (hits.json: seconds from file start to the hit)`);
}
