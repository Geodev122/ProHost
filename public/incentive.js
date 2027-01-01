/* The top of / and /ar while the incentive program is shown (scripts/website/incentive.js): the side menu, and bringing the 3D scene
   (/3d/incentive.js) in over its picture at once, and only where it runs well (the check is in /home.js, which comes first). */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement, me = doc.currentScript, V = (me && /v=(\w+)/.exec(me.src) || [])[1] || "1";
  var AR = (root.lang || "").slice(0, 2) === "ar";

  // ---- the side menu: a native dialog, so the page behind it is out of reach and Escape closes it ----
  var menu = doc.getElementById("menu"), open = doc.querySelector("header.top .menu-btn");
  if (menu && open && menu.showModal) {
    root.classList.add("js-menu");
    open.addEventListener("click", function () { menu.showModal(); open.setAttribute("aria-expanded", "true"); root.style.overflow = "hidden"; });
    menu.addEventListener("close", function () { open.setAttribute("aria-expanded", "false"); root.style.overflow = ""; });
    menu.addEventListener("click", function (e) { if (e.target === menu || e.target.closest("a, .menu-btn")) menu.close(); });
  }

  // ---- the scene ----
  var stage = doc.querySelector("[data-incentive3d]"), view = stage && stage.querySelector(".inc-view");
  if (!view) return;
  var page = window.prohost3d || {}, test = page.test, next = function () { var f = page.next; page.next = null; if (f) f(); };
  var steps = doc.querySelectorAll(".inc-steps li"), pause;
  function back() { stage.classList.remove("is-3d"); steps.forEach(function (s) { s.classList.remove("on"); }); if (pause) pause.remove(); }
  function pauseButton(scene) {
    var on = true, b = doc.createElement("button"), play = "M7 4.5v15l12-7.5z", stop = "M6.500 5h3.800v14H6.500zM13.700 5h3.800v14h-3.800z";
    b.type = "button"; b.className = "inc-pause";
    function paint() { b.setAttribute("aria-label", AR ? (on ? "أوقف الحركة" : "شغّل الحركة") : (on ? "Pause the movement" : "Play the movement")); b.innerHTML = '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (on ? stop : play) + '"/></svg></span>'; }
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("click", function () { on = !on; scene.pause(!on); paint(); });
    paint(); stage.appendChild(b); return b;
  }
  function bring() {
    if (!test && !(page.fits && page.fits())) return next();
    window.INC_V = V;
    import("/3d/incentive.js?v=" + V).then(function (m) {
      return m.start(view, { lang: AR ? "ar" : "en", rtl: root.dir === "rtl", stage: stage, test: test, onGiveUp: back, onStep: function (i) { steps.forEach(function (s, k) { s.classList.toggle("on", k === i); }); } });
    }).then(function (scene) { stage.classList.add("is-3d"); pause = pauseButton(scene); stage.inc3d = scene; }).catch(back).then(next);
  }
  // By itself, as soon as its picture is painted: it is the first thing on the page.
  requestAnimationFrame(function () { if (page.after) page.after(stage.querySelector("img"), bring); else bring(); });
})();
