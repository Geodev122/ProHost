/* The top of / and /ar while the incentive program is shown (scripts/website/incentive.js): the side menu, and bringing the 3D scene
   (/incentive3d.js) in over its picture, after the page is ready and only where it runs well. */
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
  var test = /[?&]inc=test\b/.test(location.search);
  function fits() {
    var net = navigator.connection || {}, few = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (few || net.saveData || /(^|-)[23]g$/.test(net.effectiveType || "")) return false;
    if ((navigator.deviceMemory || 8) < 3 || (navigator.hardwareConcurrency || 8) < 4) return false;
    if (!("noModule" in HTMLScriptElement.prototype) || !window.ResizeObserver || !window.IntersectionObserver) return false;
    try {
      var gl = doc.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); if (!gl) return false;
      // No graphics chip: the browser would draw it on the processor and slow the whole page.
      var d = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), x = gl.getExtension("WEBGL_lose_context");
      if (x) x.loseContext();
      return !/swiftshader|llvmpipe|software|basic render/i.test(name);
    } catch (e) { return false; }
  }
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
    if (!test && !fits()) return;
    window.INC_V = V;
    import("/incentive3d.js?v=" + V).then(function (m) {
      return m.start(view, { lang: AR ? "ar" : "en", rtl: root.dir === "rtl", stage: stage, test: test, onGiveUp: back, onStep: function (i) { steps.forEach(function (s, k) { s.classList.toggle("on", k === i); }); } });
    }).then(function (scene) { stage.classList.add("is-3d"); pause = pauseButton(scene); stage.inc3d = scene; }).catch(back);
  }
  function idle() { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(bring, { timeout: 2500 }); }
  if (doc.readyState === "complete") idle(); else window.addEventListener("load", idle);
})();
