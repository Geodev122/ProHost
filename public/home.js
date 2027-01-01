/* The home page (/ and /ar): forms, films that start by themselves, and bringing the 3D (/3d/site.js) in over its pictures at once.
   Scene: scripts/website/site3d/site.js. Words come from the page itself, which scripts/website/home.js makes in both languages. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement, me = doc.currentScript, V = (me && /v=(\w+)/.exec(me.src) || [])[1] || "1", AR = root.lang === "ar";
  var mm = function (q) { return !!(window.matchMedia && matchMedia(q).matches); }, still = mm("(prefers-reduced-motion: reduce)"), test = /[?&](inc|test3d)=test\b/.test(location.search);
  var $ = function (q, e) { return (e || doc).querySelector(q); }, $$ = function (q, e) { return Array.prototype.slice.call((e || doc).querySelectorAll(q)); };
  $("#yr").textContent = new Date().getFullYear();

  // ---- may this phone or computer draw 3D? Only then is anything of it read. Used by /incentive.js too. ----
  var can;
  function fits() {
    if (can !== undefined) return can;
    var net = navigator.connection || {}; can = false;
    if (still || net.saveData || /(^|-)2g$/.test(net.effectiveType || "") || (navigator.deviceMemory || 8) < 2) return can;
    if (!("noModule" in HTMLScriptElement.prototype) || !window.ResizeObserver || !window.IntersectionObserver) return can;
    try {
      var gl = doc.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); if (!gl) return can;
      // No graphics chip: the browser would draw it on the processor and slow the whole page.
      var d = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), x = gl.getExtension("WEBGL_lose_context");
      if (x) x.loseContext();
      can = !/swiftshader|llvmpipe|software|basic render/i.test(name);
    } catch (e) { can = false; }
    return can;
  }
  /** The models are big: they are asked for once the picture they replace is there, so a slow line paints the page first (4 s at most). */
  function after(img, f) { var done = false, go = function () { if (!done) { done = true; f(); } }; if (!img || img.complete) return go(); img.addEventListener("load", go); img.addEventListener("error", go); setTimeout(go, 4000); }
  window.prohost3d = { fits: fits, test: test, after: after };

  // ---- the building's card ----
  var host = $("[data-building]"), card = host && $(".b3-card", host), rooms = host ? $$(".room", host) : [], floors = card ? card.dataset.floors.split("|") : [], LEVEL = { meeting: 0, training: 0, office: 1, cowork: 1, clinic: 2, therapy: 2 };
  function tell(id) {
    var a = rooms.filter(function (r) { return r.dataset.room === id; })[0]; if (!a) return;
    var box = card.firstElementChild, line = function (tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; e.textContent = text; box.appendChild(e); return e; };
    box.textContent = ""; line("p", "k", floors[LEVEL[id]]); line("h3", "", a.textContent); line("p", "m", a.dataset.ways); line("p", "w", a.dataset.who);
    line("a", "", a.dataset.link + (AR ? " ←" : " →")).href = a.getAttribute("href");
  }
  var live = false, chosen = null;
  // Without the 3D the names still tell about their room first, and open its page with the second tap.
  rooms.forEach(function (a) { a.addEventListener("click", function (e) { if (live) return; if (chosen !== a) { e.preventDefault(); chosen = a; rooms.forEach(function (r) { r.classList.toggle("on", r === a); }); tell(a.dataset.room); } }); });

  // ---- the 3D: as soon as the page is laid out, without waiting for a tap, a scroll or the last picture ----
  function bring() {
    if (!host || !(test || fits())) return;
    import("/3d/site.js?v=" + V).then(function (m) {
      return m.start({ building: host, phone: $("[data-phone3d]"), icons: $$(".ico[data-model]"), lang: AR ? "ar" : "en", rtl: root.dir === "rtl", v: V, test: test, onRoom: tell, onGiveUp: function () { live = false; } });
    }).then(function (s) { live = !!s; window.prohost3d.site = s; }).catch(function () { live = false; });
  }
  // The incentive scene is first on the page when it is on: it goes first, the building right after it.
  if ($("[data-incentive3d]")) window.prohost3d.next = bring; else requestAnimationFrame(function () { after($(".b3-view img"), bring); });

  // ---- films: no sound, no tap. Read a screen or more before they come into view (not with the page: they are its biggest files), started in view, rested out of view,
  //      and, where the phone refuses (battery saver), starts it with the first touch anywhere. Motion off: the picture stays, with its controls. ----
  var films = $$("video");
  films.forEach(function (v) { v.muted = v.defaultMuted = true; if (still) { v.removeAttribute("autoplay"); v.preload = "none"; v.pause(); v.load(); } });
  if (!still && films.length) {
    var seen = [], go = function (v) { if (v.dataset.rest) return; var p = v.play(); if (p && p.catch) p.catch(function () { v.dataset.wait = "1"; }); };
    var retry = function () { films.forEach(function (v) { if (v.dataset.wait && seen.indexOf(v) >= 0) { delete v.dataset.wait; go(v); } }); };
    ["touchstart", "pointerdown", "keydown", "scroll"].forEach(function (e) { window.addEventListener(e, retry, { passive: true }); });
    films.forEach(function (v) { v.addEventListener("loadeddata", function () { if (seen.indexOf(v) >= 0 && v.paused) go(v); }); });
    // A visitor who pauses a film in view keeps it paused.
    films.forEach(function (v) { v.addEventListener("pause", function () { if (seen.indexOf(v) >= 0 && !doc.hidden && !v.ended) v.dataset.rest = "1"; }); v.addEventListener("play", function () { delete v.dataset.rest; }); });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var v = e.target, i = seen.indexOf(v); if (e.isIntersecting) { if (i < 0) seen.push(v); go(v); } else { if (i >= 0) seen.splice(i, 1); v.pause(); } }); }, { threshold: 0.15 });
      var near = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.preload = "auto"; near.unobserve(e.target); } }); }, { rootMargin: "1400px 0px" });
      films.forEach(function (v) { near.observe(v); io.observe(v); });
    } else films.forEach(function (v) { seen.push(v); go(v); });
    doc.addEventListener("visibilitychange", function () { if (!doc.hidden) seen.forEach(go); });
  }

  // ---- cards lean towards the mouse and come in as the page moves ----
  function tilt(elm, max) {
    var g = doc.createElement("span"); g.className = "glare"; g.setAttribute("aria-hidden", "true"); elm.classList.add("tilt"); elm.appendChild(g);
    elm.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var b = elm.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      elm.classList.add("tilt-on"); elm.style.transition = "transform .12s ease-out, box-shadow .3s";
      elm.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * max).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * max).toFixed(2) + "deg) translateZ(6px)";
      elm.style.setProperty("--gx", (x * 100).toFixed(1) + "%"); elm.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    });
    elm.addEventListener("pointerleave", function () { elm.classList.remove("tilt-on"); elm.style.transition = "transform .6s cubic-bezier(.2,.7,.2,1), box-shadow .3s"; elm.style.transform = ""; });
  }
  if (!still && mm("(hover: hover) and (pointer: fine)")) { $$(".case").forEach(function (c) { tilt(c, 10); }); $$(".step, .plan, .feat").forEach(function (c) { tilt(c, 6); }); }
  if (!still && "IntersectionObserver" in window) {
    root.classList.add("js-reveal");
    var rv = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); } }); }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".case, .step, .feat, .plan, .videos video, .faq details, .final").forEach(function (e) { e.classList.add("rv"); e.style.setProperty("--rvd", Math.min(Array.prototype.indexOf.call(e.parentElement.children, e), 6) * 70 + "ms"); rv.observe(e); });
  }

  // ---- forms ----
  var BASE = "https://europe-west1-prohost-f766f.cloudfunctions.net/";
  var W = AR ? { bad: "حدث خطأ ما. راسلنا على admin@pro-host.tech.", mail: "أدخل بريداً إلكترونياً صحيحاً.", need: "أضف اسمك ورسالة قصيرة.", wait: "جارٍ الإرسال…", sent: "شكراً لك! وصلت رسالتك إلى فريقنا وسنجيبك قريباً.", sub: "تم اشتراكك. أهلاً بك في ProHost!" }
    : { bad: "Something went wrong. Please email admin@pro-host.tech.", mail: "Please enter a valid email address.", need: "Please add your name and a short message.", wait: "Sending…", sent: "Thank you! Your message reached our team. We'll get back to you shortly.", sub: "You're subscribed. Welcome to ProHost!" };
  function call(name, data) {
    return fetch(BASE + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: data }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { if (!j || j.error || !j.result) throw new Error((!AR && j && j.error && j.error.message) || W.bad); return j.result; });
  }
  function bind(formId, statusId, fn, okText) {
    var form = doc.getElementById(formId), st = doc.getElementById(statusId);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("button[type=submit]", form), d = {}, say = function (cls, text) { st.className = "status " + cls; st.textContent = text; };
      new FormData(form).forEach(function (v, k) { d[k] = typeof v === "string" ? v.trim() : v; });
      d.subscribe = !!$("[name=subscribe]:checked", form);
      if (!d.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return say("err", W.mail);
      if (formId === "contactForm" && (!d.name || !d.message)) return say("err", W.need);
      btn.disabled = true; say("", W.wait);
      call(fn, d).then(function () { say("ok", okText); form.reset(); }).catch(function (err) { say("err", AR || err instanceof TypeError ? W.bad : err.message); }).then(function () { btn.disabled = false; });
    });
  }
  bind("contactForm", "cf_status", "websiteContact", W.sent);
  bind("subForm", "sf_status", "websiteSubscribe", W.sub);
})();
