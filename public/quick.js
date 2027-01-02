/* The quick button on phones: opens and closes its list, and moves up a little whenever it would sit on one of the page's own buttons or fields. */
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
  function begin() { q.classList.add("in"); document.body.classList.add("has-quick"); addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon); document.addEventListener("transitionend", function (e) { if (!q.contains(e.target) && !due) due = requestAnimationFrame(place); }); setTimeout(soon, 600); }
  if (document.readyState === "complete") begin(); else addEventListener("load", function () { setTimeout(begin, 300); });
})();
