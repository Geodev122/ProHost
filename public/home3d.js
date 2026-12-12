/* ProHost home page 3D layer: builds the interactive building in the hero (CSS 3D, no library), the 3D phone, tilt cards
   and the perspective scroll reveal. See /home3d.css. Text follows <html lang> (en / ar). */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var mm = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  var reduce = mm("(prefers-reduced-motion: reduce)");
  var fine = mm("(hover: hover) and (pointer: fine)");
  var supports3d = !!(window.CSS && CSS.supports && CSS.supports("transform-style", "preserve-3d"));
  var AR = (root.getAttribute("lang") || "").slice(0, 2) === "ar";
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };

  var T = AR ? {
    kicker: "مبنى تفاعلي", hint: "رسم توضيحي · اسحب لتدوير المبنى، واضغط على غرفة",
    intro: "ستّة أنواع من المساحات على ProHost", introP: "اضغط على أي غرفة لترى كيف تُؤجَّر ومن يستأجرها.",
    free: "متاحة", busy: "محجوزة", floors: ["الطابق الأرضي", "الطابق الأول", "الطابق الثاني"],
    group: "مبنى ثلاثي الأبعاد تفاعلي: ستّة أنواع من الغرف للإيجار على ProHost",
    chips: [["طلب جديد · $625", "ورشة · 25 مشاركاً"], ["تم القبول", "تحدّث التقويم"], ["+$3,750 هذا الشهر", "أرباح على سبيل المثال"]]
  } : {
    kicker: "Interactive building", hint: "Illustration · drag to turn the building, tap a room",
    intro: "Six kinds of space on ProHost", introP: "Tap any room to see how it's rented and who rents it.",
    free: "Free", busy: "Booked", floors: ["Ground floor", "1st floor", "2nd floor"],
    group: "Interactive 3D building: six kinds of rooms you can rent on ProHost",
    chips: [["New request · $625", "Workshop · 25 attendees"], ["Accepted", "Calendar updated"], ["+$3,750 this month", "Example earnings"]]
  };

  // [x, y, w, d, h, kind] inside a 150 x 210 room (front edge at y = 210).
  var ROOMS = [
    { id: "meeting", lvl: 0, side: 0, tile: "#EEF1F8", href: "/meeting-room-rental",
      en: ["Meeting room", "By the hour · per attendee", "Teams, interviews, client meetings and workshops", "Meeting rooms on ProHost"],
      ar: ["قاعة اجتماعات", "بالساعة · حسب عدد المشاركين", "فرق العمل، المقابلات، اجتماعات العملاء وورش العمل", "قاعات الاجتماعات على ProHost"],
      fx: [[38, 62, 76, 48, 15, "wood"], [46, 44, 14, 12, 9, "seat"], [90, 44, 14, 12, 9, "seat"], [46, 116, 14, 12, 9, "seat"], [90, 116, 14, 12, 9, "seat"], [52, 6, 46, 6, 30, "screen"]] },
    { id: "training", lvl: 0, side: 1, tile: "#FFEEEA", href: "/training-room-rental",
      en: ["Training room", "Per attendee · by the day", "Trainers, courses, institutes and workshops", "Training rooms on ProHost"],
      ar: ["قاعة تدريب", "حسب عدد المشاركين · باليوم", "المدرّبون، الدورات، المعاهد وورش العمل", "قاعات التدريب على ProHost"],
      fx: [[22, 46, 100, 13, 12, "desk"], [22, 84, 100, 13, 12, "desk"], [22, 122, 100, 13, 12, "desk"], [58, 160, 30, 14, 17, "accent"]] },
    { id: "office", lvl: 1, side: 0, tile: "#FFF4E6", href: "/office-space-by-the-hour",
      en: ["Private office", "By the day · by the month", "Consultants, lawyers, accountants and small teams", "Offices on ProHost"],
      ar: ["مكتب خاص", "باليوم · بالشهر", "الاستشاريون، المحامون، المحاسبون والفرق الصغيرة", "المكاتب على ProHost"],
      fx: [[26, 58, 70, 30, 16, "wood"], [52, 98, 16, 16, 10, "seat"], [104, 14, 30, 58, 42, "shelf"], [14, 160, 14, 14, 24, "plant"]] },
    { id: "cowork", lvl: 1, side: 1, tile: "#E7F5EC", href: "/coworking-space-rental",
      en: ["Coworking desk", "By the hour · day · month", "Freelancers, remote workers and startups", "Coworking spaces on ProHost"],
      ar: ["مكتب في مساحة عمل مشتركة", "بالساعة · باليوم · بالشهر", "المستقلّون، العاملون عن بُعد والشركات الناشئة", "مساحات العمل المشتركة على ProHost"],
      fx: [[18, 82, 112, 26, 14, "wood"], [26, 64, 12, 12, 9, "seat"], [58, 64, 12, 12, 9, "seat"], [90, 64, 12, 12, 9, "seat"], [26, 114, 12, 12, 9, "seat"], [58, 114, 12, 12, 9, "seat"], [90, 114, 12, 12, 9, "seat"]] },
    { id: "clinic", lvl: 2, side: 0, tile: "#E6F0FB", href: "/clinic-room-rental",
      en: ["Clinic room", "By the hour · by the shift", "Doctors, dentists, dietitians and physiotherapists", "Clinic rooms on ProHost"],
      ar: ["عيادة", "بالساعة · بالدوام", "الأطباء، أطباء الأسنان، أخصائيو التغذية والعلاج الفيزيائي", "العيادات على ProHost"],
      fx: [[18, 34, 34, 82, 15, "bed"], [84, 112, 50, 24, 16, "wood"], [102, 142, 14, 14, 9, "seat"], [96, 16, 38, 20, 30, "shelf"]] },
    { id: "therapy", lvl: 2, side: 1, tile: "#F3ECF8", href: "/therapy-room-rental",
      en: ["Therapy room", "By the hour · by the shift", "Psychologists, therapists, counsellors and coaches", "Therapy rooms on ProHost"],
      ar: ["غرفة علاج نفسي", "بالساعة · بالدوام", "الأخصائيون النفسيون، المعالجون، المرشدون والمدرّبو الحياة", "غرف العلاج على ProHost"],
      fx: [[36, 74, 26, 26, 14, "seat"], [92, 96, 26, 26, 14, "seat"], [70, 66, 14, 14, 12, "wood"], [118, 18, 14, 14, 28, "plant"]], rug: [24, 58, 104, 84] }
  ];
  var text = function (r, i) { return (AR ? r.ar : r.en)[i]; };

  var el = function (tag, cls, parent) { var e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  var place = function (e, x, y, w, d) { e.style.left = x + "px"; e.style.top = y + "px"; if (w != null) { e.style.width = w + "px"; e.style.height = d + "px"; } };
  function box(parent, f) {
    var b = el("span", "bx " + f[5], parent);
    place(b, f[0], f[1], f[2], f[3]); b.style.setProperty("--h", f[4] + "px");
    el("i", "bx-t", b); el("i", "bx-f", b); el("i", "bx-l", b);
  }
  function billboard(parent, x, y, z) {
    var b = el("span", "bb", parent); place(b, x, y); b.style.setProperty("--bz", z + "px"); return b;
  }
  var ICONS = [
    ["#FFECE9", "#F25F4C", "M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"],
    ["#E5EDF6", "#2B5A8C", "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"],
    ["#E3F4EA", "#2F8F57", "M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z"]
  ];

  /* ---------------- the building ---------------- */
  function buildBuilding(host) {
    var scene = el("div", "b3");
    scene.setAttribute("role", "group"); scene.setAttribute("aria-label", T.group);
    var world = el("div", "world", scene);
    el("i", "map", world);
    var floors = [], rooms = [];
    for (var lvl = 0; lvl < 3; lvl++) {
      var fl = el("div", "fl", world); fl.style.setProperty("--lvl", lvl);
      ["fl-back", "fl-right", "fl-front", "fl-left", "fl-part"].forEach(function (c) { el("i", c, fl); });
      floors.push({ el: fl, lift: 0, target: 0 });
    }
    // DOM (and tab) order: top floor first, as the building reads from above.
    ROOMS.slice().sort(function (a, b) { return b.lvl - a.lvl || a.side - b.side; }).forEach(function (r) {
      var a = el("a", "rm s" + r.side, floors[r.lvl].el);
      a.href = r.href; a.style.setProperty("--tile", r.tile);
      a.setAttribute("aria-label", text(r, 0) + ": " + text(r, 1));
      a.setAttribute("draggable", "false");
      if (r.rug) { var rug = el("i", "rug", a); place(rug, r.rug[0], r.rug[1], r.rug[2], r.rug[3]); }
      r.fx.forEach(function (f) { box(a, f); });
      var lb = el("span", "lb", billboard(a, 75, 186, 6));
      el("i", "dot", lb); el("b", "", lb).textContent = text(r, 0);
      r.a = a; r.lb = lb; rooms.push(r);
    });
    // Booking chips: a flat layer over the scene, not part of the turning world, in spots that no room label and not the pin
    // pass through during the idle sway, the hover tilt or the tour's floor lift (measured with Playwright from 320px to
    // 1920px wide). Up to 1180px the scene is taller and the building sits lower, so the first two share the free band at the
    // top; the third shows only on wide screens. They fade in once the intro has settled.
    var chipsLayer = el("div", "b3-chips", scene); chipsLayer.setAttribute("aria-hidden", "true");
    T.chips.forEach(function (c, i) {
      var ch = el("span", "ch c" + i, chipsLayer);
      var ic = el("span", "ic", ch); ic.style.background = ICONS[i][0]; ic.style.color = ICONS[i][1];
      ic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[i][2] + '"/></svg>';
      var tx = el("span", "", ch); el("b", "", tx).textContent = c[0]; el("small", "", tx).textContent = c[1];
    });
    var pinB = billboard(world, 0, 0, 2 * 140 + 64); pinB.classList.add("pinb");
    var pin = el("span", "pin", pinB);
    pin.innerHTML = '<svg viewBox="0 0 46 60" aria-hidden="true"><path d="M23 0C10.3 0 0 10 0 22.5 0 39 23 60 23 60s23-21 23-37.5C46 10 35.7 0 23 0z" fill="#F25F4C"/>' +
      '<circle cx="23" cy="22" r="13" fill="#fff"/><path d="m17 22.5 4 4 8-8.5" fill="none" stroke="#2B5A8C" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    // The card under the scene.
    // Not a live region: the guided tour changes it every few seconds; the room links carry their own names.
    var card = el("div", "b3-card");
    host.classList.add("has-3d");
    host.appendChild(scene); host.appendChild(card);

    var st = { rx: 58, rz: -38, gap: 140, trx: 58, trz: -38, lastInput: -1e9, hoverRz: 0, hoverRx: 0, scroll: 0, visible: true };
    var shown = null, chosen = null, tourAt = 0, tourIdx = -1, raf = 0;
    if (!reduce) { st.rz = -64; st.gap = 250; st.rx = 61; }

    function renderCard(r) {
      card.innerHTML = "";
      var w = el("div", "swap", card);
      if (!r) {
        el("p", "k", w).textContent = T.kicker;
        el("h3", "", w).textContent = T.intro;
        el("p", "", w).textContent = T.introP;
      } else {
        el("p", "k", w).textContent = T.floors[r.lvl];
        el("h3", "", w).textContent = text(r, 0);
        el("p", "m", w).textContent = text(r, 1);
        el("p", "", w).textContent = text(r, 2);
        var l = el("a", "", w); l.href = r.href; l.textContent = text(r, 3) + (AR ? " ←" : " →");
      }
      el("p", "hint", w).textContent = T.hint;
    }
    function show(r, byUser) {
      rooms.forEach(function (x) { x.a.classList.toggle("shown", x === r); x.a.classList.toggle("on", !!byUser && x === r); });
      chosen = byUser ? r : null;
      if (shown === r) return;
      shown = r;
      // Floors above the shown room lift so it can be seen.
      floors.forEach(function (f, i) { f.target = r && i > r.lvl ? 34 : 0; });
      renderCard(r); kick();
    }
    renderCard(null);

    // Live-looking availability (an illustration): one room flips between free and booked every few seconds.
    var busy = { training: true, office: true };
    function paintBusy() { rooms.forEach(function (r) { r.lb.classList.toggle("busy", !!busy[r.id]); r.lb.querySelector(".dot").title = busy[r.id] ? T.busy : T.free; }); }
    paintBusy();

    function apply() {
      var rz = clamp(st.rz, -76, -8), rx = clamp(st.rx, 53, 63);
      world.style.setProperty("--rz", rz.toFixed(2) + "deg");
      world.style.setProperty("--rx", rx.toFixed(2) + "deg");
      floors.forEach(function (f, i) { f.el.style.transform = "translateZ(" + (i * st.gap + f.lift).toFixed(1) + "px)"; });
      pinB.style.setProperty("--bz", (2 * st.gap + floors[2].lift + 64).toFixed(1) + "px");
    }
    var chipsIn = false;
    function frame(t) {
      raf = 0;
      if (!st.visible) return;
      var idle = !drag && t - st.lastInput > 3500;
      if (idle && !reduce) { st.trz = -38 + 6 * Math.sin(t / 4300); st.trx = 58 + 1.6 * Math.sin(t / 5600); }
      var trz = st.trz + st.hoverRz - 10 * st.scroll, trx = st.trx + st.hoverRx;
      var tgap = 140 + 14 * st.scroll;
      var k = reduce ? 1 : (drag ? 0.25 : 0.075);
      st.rz += (trz - st.rz) * k; st.rx += (trx - st.rx) * k; st.gap += (tgap - st.gap) * (reduce ? 1 : 0.06);
      var moving = Math.abs(trz - st.rz) > 0.02 || Math.abs(trx - st.rx) > 0.02 || Math.abs(tgap - st.gap) > 0.1;
      floors.forEach(function (f) { f.lift += (f.target - f.lift) * (reduce ? 1 : 0.12); if (Math.abs(f.target - f.lift) > 0.1) moving = true; else f.lift = f.target; });
      apply();
      if (!chipsIn && Math.abs(tgap - st.gap) < 8 && Math.abs(trz - st.rz) < 5) { chipsIn = true; chipsLayer.classList.add("in"); }
      // Guided tour while nobody touches it: show each room in turn.
      if (!reduce && t - st.lastInput > 6000 && t - tourAt > 4200) {
        tourAt = t; tourIdx = (tourIdx + 1) % rooms.length; show(rooms[tourIdx], false);
        if (Math.random() < 0.7) { var r = rooms[Math.floor(Math.random() * rooms.length)]; busy[r.id] = !busy[r.id]; paintBusy(); }
      }
      if (!reduce || moving || drag) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && st.visible) raf = requestAnimationFrame(frame); }
    function touched() { st.lastInput = now(); if (!reduce) tourAt = st.lastInput; }

    // Drag to turn (horizontal) and tilt (vertical); vertical swipes still scroll the page (touch-action: pan-y).
    var drag = null, suppressClick = false;
    scene.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, rz: st.trz, rx: st.trx, moved: false };
    });
    scene.addEventListener("pointermove", function (e) {
      if (drag && e.pointerId === drag.id) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) {
          drag.moved = true; scene.classList.add("is-drag");
          try { scene.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
        }
        if (drag.moved) { st.trz = clamp(drag.rz + dx * 0.32, -72, -12); st.trx = clamp(drag.rx - dy * 0.1, 54, 62); touched(); kick(); }
      } else if (fine && !drag) {
        var b = scene.getBoundingClientRect();
        st.hoverRz = ((e.clientX - b.left) / b.width - 0.5) * 8; st.hoverRx = ((e.clientY - b.top) / b.height - 0.5) * -3; kick();
      }
    });
    function endDrag() { if (drag && drag.moved) suppressClick = true; drag = null; scene.classList.remove("is-drag"); kick(); }
    scene.addEventListener("pointerup", endDrag);
    scene.addEventListener("pointercancel", function () { drag = null; scene.classList.remove("is-drag"); });
    scene.addEventListener("pointerleave", function () { st.hoverRz = 0; st.hoverRx = 0; kick(); });
    scene.addEventListener("click", function (e) { if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
    scene.addEventListener("dragstart", function (e) { e.preventDefault(); });

    // A room: the first tap (or click) shows its card, the next one opens its page. Keyboard focus shows it at once.
    rooms.forEach(function (r) {
      r.a.addEventListener("click", function (e) { touched(); if (chosen !== r) { e.preventDefault(); show(r, true); } });
      r.a.addEventListener("focus", function () {
        var kb = true; try { kb = r.a.matches(":focus-visible"); } catch (err) { /* old browser: treat as keyboard */ }
        if (kb) { touched(); show(r, true); }
      });
    });
    scene.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        st.trz = clamp(st.trz + (e.key === "ArrowRight" ? 8 : -8) * (AR ? -1 : 1), -72, -12); touched(); kick();
      }
    });

    // Scroll turns and opens the building a little as the hero leaves the screen.
    var hero = host.closest("section") || host;
    function onScroll() {
      if (reduce) return;
      var b = hero.getBoundingClientRect();
      st.scroll = clamp(-b.top / Math.max(1, b.height), 0, 1); kick();
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { st.visible = es[0].isIntersecting; if (st.visible) kick(); }, { threshold: 0 }).observe(scene);
    }
    doc.addEventListener("visibilitychange", function () { st.visible = !doc.hidden; if (st.visible) kick(); });

    apply();
    requestAnimationFrame(function () { scene.classList.add("ready"); kick(); });
    return scene;
  }

  /* ---------------- 3D phone, tilt cards, reveal ---------------- */
  function phoneTilt(p) {
    if (reduce) return;
    var sec = p.closest("section") || p;
    function upd(rx, ry) { p.style.setProperty("--px", rx.toFixed(2) + "deg"); p.style.setProperty("--py", ry.toFixed(2) + "deg"); }
    window.addEventListener("scroll", function () {
      var b = sec.getBoundingClientRect(), vh = window.innerHeight || 800;
      var t = clamp((vh - b.top) / (vh + b.height), 0, 1);
      upd(10 - 8 * t, -24 + 22 * t);
    }, { passive: true });
    if (fine) {
      p.addEventListener("pointermove", function (e) {
        var b = p.getBoundingClientRect();
        upd(((e.clientY - b.top) / b.height - 0.5) * -14, ((e.clientX - b.left) / b.width - 0.5) * 22);
      });
    }
  }
  function tilt(elm, max) {
    elm.classList.add("tilt");
    var g = el("span", "glare", elm); g.setAttribute("aria-hidden", "true");
    elm.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var b = elm.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      elm.classList.add("tilt-on");
      elm.style.transition = "transform .12s ease-out, box-shadow .3s";
      elm.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * max).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * max).toFixed(2) + "deg) translateZ(6px)";
      elm.style.setProperty("--gx", (x * 100).toFixed(1) + "%"); elm.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    });
    elm.addEventListener("pointerleave", function () {
      elm.classList.remove("tilt-on");
      elm.style.transition = "transform .6s cubic-bezier(.2,.7,.2,1), box-shadow .3s"; elm.style.transform = "";
    });
  }
  function reveal(list) {
    if (reduce || !("IntersectionObserver" in window)) return;
    root.classList.add("js-reveal");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    list.forEach(function (e) {
      var sibs = e.parentElement ? Array.prototype.indexOf.call(e.parentElement.children, e) : 0;
      e.classList.add("rv"); e.style.setProperty("--rvd", Math.min(sibs, 6) * 70 + "ms"); io.observe(e);
    });
  }

  function init() {
    var host = doc.querySelector("[data-building]");
    if (host && supports3d) { try { buildBuilding(host); } catch (err) { host.classList.remove("has-3d"); } }
    doc.querySelectorAll("[data-phone3d]").forEach(phoneTilt);
    if (fine && !reduce) {
      doc.querySelectorAll(".case").forEach(function (c) { tilt(c, 10); });
      doc.querySelectorAll(".step, .plan, .feat").forEach(function (c) { tilt(c, 6); });
    }
    // Not [data-phone3d]: the reveal's transform would replace the phone's own tilt.
    reveal(Array.prototype.slice.call(doc.querySelectorAll(".case, .step, .feat, .plan, .videos video, .faq details, .final")));
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})();
