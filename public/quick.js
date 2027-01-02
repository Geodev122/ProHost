/* The quick button on phones: opens and closes its list, and moves up a little whenever it would sit on one of the page's own buttons or fields.
   ProHost's character on it moves every little while: folds his arms, looks around, waves. */
(function () {
  "use strict";
  var q = document.querySelector(".quick"), b = q && q.querySelector(".quick-btn"), list = q && q.querySelector(".quick-list");
  if (!q) return;
  function set(open) { list.hidden = !open; b.setAttribute("aria-expanded", String(open)); place(); }
  b.addEventListener("click", function () { set(list.hidden); });
  document.addEventListener("pointerdown", function (e) { if (!list.hidden && !q.contains(e.target)) set(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !list.hidden) { set(false); b.focus(); } });
  q.addEventListener("focusout", function (e) { if (e.relatedTarget && !q.contains(e.relatedTarget)) set(false); });
  list.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });

  var up = 0, due = 0, late = 0, own = Array.prototype.filter.call(document.querySelectorAll("main .btn, main .play, main button, main input, main select, main textarea, main summary, footer a"), function (x) { return !q.contains(x); });
  function place() {
    due = 0;
    var me = b.getBoundingClientRect(), by = now(), left = me.left - by.m41 - 6, right = me.right - by.m41 + 6, base = me.bottom - by.m42, h = me.height, boxes = []; // its own corner, wherever it stands now
    own.forEach(function (x) { var r = x.getBoundingClientRect(); if (r.width && r.bottom > base - h - 190 && r.top < base + 6 && r.right > left && r.left < right) boxes.push(r); });
    boxes.sort(function (m, n) { return n.bottom - m.bottom; });
    var want = 0;
    boxes.forEach(function (r) { if (r.top < base - want + 6 && r.bottom > base - want - h - 6) want = base - r.top + 8; });
    // A whole form of fields: no free spot near, so it steps half out of the side instead, and comes back whole when its list opens.
    q.classList.toggle("aside", want > 170 && list.hidden); if (want > 170) want = 0;
    if (Math.abs(want - up) > 1) { up = want; q.style.setProperty("--up", up.toFixed(0)); }
  }
  function now() { return new DOMMatrixReadOnly(getComputedStyle(q).transform); }
  function soon() { if (!due) due = requestAnimationFrame(place); clearTimeout(late); late = setTimeout(place, 400); }
  // The host's own small badge ("Powered by Netlify") comes into the same corner some time after the page: he stands above it, never under it.
  var foot = 0, shape = window.ResizeObserver && new ResizeObserver(badge), known = null;
  function badge() {
    var e = document.getElementById("nl-badge-frame"), r = e && getComputedStyle(e).visibility !== "hidden" && e.getBoundingClientRect(), m = b.getBoundingClientRect(), x = now().m41;
    if (e && e !== known && shape) { known = e; shape.observe(e); }
    var want = r && r.width && r.height && r.top > innerHeight / 2 && r.left < m.right - x + 6 && r.right > m.left - x - 6 ? Math.max(0, innerHeight - r.top - 4) : 0;
    if (Math.abs(want - foot) > 1) { foot = want; q.style.setProperty("--foot", foot.toFixed(0)); soon(); }
  }
  function corner() { badge(); if (window.MutationObserver) new MutationObserver(badge).observe(document.body, { childList: true }); addEventListener("resize", badge); [1, 3, 6, 12].forEach(function (s) { setTimeout(badge, s * 1000); }); }
  function begin() { q.classList.add("in"); document.body.classList.add("has-quick"); addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon); document.addEventListener("transitionend", function (e) { if (!q.contains(e.target) && !due) due = requestAnimationFrame(place); }); setTimeout(soon, 600); corner(); live(); }
  // ---- he moves every little while. Each act is one picture with all its frames (230 x 280, 6 in a row), read only when its turn comes near and
  //      long after the page; never with motion off or data saver, and only while he is on the screen and his list is closed. ----
  var me = document.currentScript, v = (me && /v=(\w+)/.exec(me.src) || [])[1] || "1", net = navigator.connection || {}, mm = function (x) { return window.matchMedia && matchMedia(x).matches; };
  function run(a, b) { var r = []; for (; a !== b; a += a < b ? 1 : -1) r.push(a); r.push(b); return r; }
  function still(f, n) { var r = []; while (n--) r.push(f); return r; }
  var ACTS = {
    fold: [].concat(run(0, 13), still(13, 6), [14, 14, 15, 16, 16, 17, 17], still(18, 3), still(19, 3), still(20, 14), [21, 21, 21, 22, 22, 22], still(20, 8), [23, 23], run(13, 0)),
    look: [0, 1, 2, 3, 4, 4, 5, 5].concat(still(6, 12), [7, 7, 8, 8, 9, 9, 10, 10], still(11, 10), [12, 13, 13, 14, 15, 15, 0]),
    wave: run(0, 9).concat(run(10, 19), run(10, 19), run(10, 19), [10], run(9, 0))
  }, TURN = ["fold", "look", "wave", "look"], FPS = 20, REST = 5, img = {}, robot = { turn: 0, wait: 2.5, act: null, t: 0 }, c, g;
  function load(n) { if (img[n]) return; var i = img[n] = new Image(); i.decoding = "async"; i.src = "/img/quick-" + n + ".webp?v=" + v; }
  function ready(n) { return img[n] && img[n].complete && img[n].naturalWidth; }
  robot.tick = function (dt) {
    if (!robot.act) {
      if (!list.hidden) return; var n = TURN[robot.turn % TURN.length]; load(n); robot.wait -= dt;
      if (robot.wait > 0 || !ready(n)) return;
      if (!c) { c = document.createElement("canvas"); c.width = 230; c.height = 280; g = c.getContext("2d"); b.insertBefore(c, b.querySelector(".x")); }
      robot.act = n; robot.t = 0; robot.turn++; robot.last = -1;
    }
    var a = ACTS[robot.act], k = Math.floor(robot.t * FPS), f = a[k]; robot.t += dt;
    if (k >= a.length) { b.classList.remove("moves"); g.clearRect(0, 0, 230, 280); robot.act = null; robot.wait = REST; load(TURN[robot.turn % TURN.length]); return; }
    if (f !== robot.last) { g.clearRect(0, 0, 230, 280); g.drawImage(img[robot.act], f % 6 * 230, Math.floor(f / 6) * 280, 230, 280, 0, 0, 230, 280); robot.last = f; b.classList.add("moves"); }
  };
  function live() {
    if (mm("(prefers-reduced-motion: reduce)") || net.saveData || /(^|-)2g$/.test(net.effectiveType || "")) return;
    var before = 0, timer = 0;
    // Between two acts a slow timer counts; only an act itself draws with the screen.
    function next(now) { timer = 0; if (robot.held) return; var dt = Math.min(0.3, (now - before) / 1000); before = now; if (!document.hidden && b.offsetWidth && !mm("(prefers-reduced-motion: reduce)")) robot.tick(dt); again(); }
    function again() { if (robot.act && !document.hidden) requestAnimationFrame(next); else if (!timer) timer = setTimeout(function () { next(performance.now()); }, 250); }
    before = performance.now(); again(); q.robot = robot;
  }

  if (document.readyState === "complete") begin(); else addEventListener("load", function () { setTimeout(begin, 300); });
})();
