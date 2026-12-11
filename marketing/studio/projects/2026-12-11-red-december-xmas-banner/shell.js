/* Helpers for the banner concepts: seeded random, SVG nodes, snow, stars, and the ?guides overlay. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  window.W = 3104; window.H = 1350; window.SEAMS = [1046, 2058];
  window.rng = function (seed) { let s = (seed >>> 0) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  window.el = function (tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  /* falling snow: n flakes in a box, bigger ones rarer */
  window.snow = function (g, o) {
    o = Object.assign({ n: 220, seed: 1, x0: 0, x1: 3104, y0: 0, y1: 1350, r0: 1.4, r1: 5, o0: .35, o1: .95, fill: "#fff" }, o);
    const r = rng(o.seed);
    for (let i = 0; i < o.n; i++) el("circle", { cx: (o.x0 + r() * (o.x1 - o.x0)).toFixed(1), cy: (o.y0 + r() * (o.y1 - o.y0)).toFixed(1),
      r: (o.r0 + Math.pow(r(), 2.2) * (o.r1 - o.r0)).toFixed(2), fill: o.fill, opacity: (o.o0 + r() * (o.o1 - o.o0)).toFixed(2) }, g);
  };
  /* stars: dots, and a few four-point sparkles */
  window.stars = function (g, o) {
    o = Object.assign({ n: 160, seed: 3, x0: 0, x1: 3104, y0: 0, y1: 700, sparkles: 10, fill: "#fff" }, o);
    const r = rng(o.seed);
    for (let i = 0; i < o.n; i++) el("circle", { cx: o.x0 + r() * (o.x1 - o.x0), cy: o.y0 + r() * (o.y1 - o.y0), r: .7 + r() * 1.6, fill: o.fill, opacity: (.25 + r() * .7).toFixed(2) }, g);
    for (let i = 0; i < o.sparkles; i++) {
      const x = o.x0 + r() * (o.x1 - o.x0), y = o.y0 + r() * (o.y1 - o.y0), s = 7 + r() * 12;
      el("path", { d: `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`, fill: o.fill, opacity: (.6 + r() * .4).toFixed(2) }, g);
    }
  };
  /* a string of bulbs along a quadratic curve from (x0,y0) to (x1,y1) sagging by sag; colours cycle */
  window.bulbs = function (g, x0, y0, x1, y1, sag, o) {
    o = Object.assign({ n: 18, colors: ["#ff3448", "#ffdc8e", "#fd631d", "#3fd19a"], wire: "#0a1630", r: 9, glow: true }, o);
    const cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + sag;
    el("path", { d: `M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`, fill: "none", stroke: o.wire, "stroke-width": 3 }, g);
    for (let i = 1; i < o.n; i++) {
      const t = i / o.n, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      const c = o.colors[i % o.colors.length];
      if (o.glow) el("circle", { cx: x, cy: y + o.r + 4, r: o.r * 3.2, fill: c, opacity: .22, filter: "url(#glow)" }, g);
      el("rect", { x: x - 3.5, y: y - 1, width: 7, height: 8, rx: 1.5, fill: "#3a4660" }, g);
      el("ellipse", { cx: x, cy: y + o.r + 6, rx: o.r * .78, ry: o.r * 1.05, fill: c }, g);
      el("ellipse", { cx: x - o.r * .25, cy: y + o.r + 2, rx: o.r * .22, ry: o.r * .35, fill: "#fff", opacity: .7 }, g);
    }
  };
  if (/[?&]guides/.test(location.search)) document.addEventListener("DOMContentLoaded", () => {
    const pano = document.querySelector(".pano"), g = document.createElement("div");
    g.className = "guides";
    const band = (x, w, c) => { const d = document.createElement("div"); d.style.left = x + "px"; d.style.width = w + "px"; d.style.background = c; g.appendChild(d); };
    band(0, 34, "rgba(255,0,0,.35)"); band(3070, 34, "rgba(255,0,0,.35)");
    for (const s of SEAMS) { band(s - 10, 20, "rgba(255,0,0,.35)"); band(s - 1, 2, "#0f0"); }
    pano.appendChild(g);
  });
})();
