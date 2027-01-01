// The home page's own 3D (pro-host.tech/ and /ar): the building in the hero, the phone beside "You need a space", and the small models beside
// the steps and features. Real models made in Blender (building.py, icons.py), drawn with three.js (MIT) by ONE renderer that paints each
// place on the page in turn, and only those in view. Loaded by /home.js; until then, and wherever 3D can't run, the pictures stay (still.js
// draws them with this same file, so nothing jumps). Built into public/3d/ by build.js: edit this file, never the built one.
import {
  BoxGeometry, Color, DirectionalLight, Group, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer,
} from "three";
import { models, studio } from "./studio.js";

const { clamp, degToRad: rad, lerp } = MathUtils;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const hop = (t) => (t <= 0 || t > 1.1 ? 0 : t < 0.7 ? Math.sin((t / 0.7) * Math.PI) : 0.22 * Math.sin(((t - 0.7) / 0.4) * Math.PI));
/** Goes to 1, a little past it, and settles. */
const spring = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const FH = 1.4, REST_TURN = -38;
/** room: [floor, side]; its name stands on the front edge of its floor */
export const ROOMS = { meeting: [0, 0], training: [0, 1], office: [1, 0], cowork: [1, 1], clinic: [2, 0], therapy: [2, 1] };
const ORDER = ["clinic", "therapy", "office", "cowork", "meeting", "training"];

const pics = new TextureLoader();
const pic = async (url, aniso) => { const t = await pics.loadAsync(url); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; return t; };
const meshes = (gltf) => { const o = {}; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((m) => { if (m.isMesh) o[m.name] = m; }); return o; };
/** One model in a group of its own (the file's own unpacking stays on the mesh). `up`: it was drawn lying, stand it. */
const copy = (src, mat, up) => { const m = new Mesh(src.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(src.matrixWorld); if (up) m.matrix.premultiply(new Matrix4().makeRotationX(Math.PI / 2)); const g = new Group(); g.add(m); return g; };

/** Everything the scenes are made of, or `more` of it added to what is there. o: { dir, inc, v, lang, screens: the strip of app screens, want: ["building", "phone", "icons"] } */
export async function load(renderer, o) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), q = "?v=" + (o.v || "1"), dir = o.dir || "/img/3d/", want = o.want || ["building", "phone", "icons"];
  const small = async (n) => meshes(await models(dir + n + ".glb" + q)), A = o.more || { env: studio(renderer), icons: {} }, all = [];
  if (want.includes("icons")) all.push(small("icons").then((m) => Object.assign(A.icons, m)));
  if (want.includes("building")) all.push(small("pin").then((m) => Object.assign(A.icons, m)), small("building").then((m) => (A.building = m)), ...["light0", "light1", "light2", "light3"].map((n, i) => pic(dir + n + ".webp" + q, aniso).then((t) => ((A.light = A.light || [])[i] = t))));
  if (want.includes("phone")) all.push(small("phone").then((m) => (A.phone = m)), pic((o.screens || dir + "screens-" + o.lang + ".webp") + q, aniso).then((t) => (A.screens = t)));
  await Promise.all(all);
  A.icon = new MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.12 });
  return A;
}
const lights = (scene, env, e = 0.85, k = 1.7) => { scene.environment = env; scene.environmentIntensity = e; const d = new DirectionalLight(0xfff3e4, k); d.position.set(-3, 6, 6); scene.add(d); };

/** The building on its square. Its light is already in its pictures, so a phone only shows it; glass, rails, the pin and the chosen room's edge are live. */
export function building(A) {
  const scene = new Scene(), world = new Group(), camera = new PerspectiveCamera(25, 1, 4, 30);
  scene.add(world); lights(scene, A.env, 0.8, 1.2);
  const lit = (i) => new MeshStandardMaterial({ color: 0x000000, roughness: 0.42, metalness: 0, emissive: 0xffffff, emissiveMap: A.light[i], envMapIntensity: 0.32 });
  const floors = [0, 1, 2].map((i) => { const g = new Group(), m = lit(i); g.add(copy(A.building["f" + i], m)); world.add(g); return { g, m, lift: 0, glow: 1 }; });
  const ground = lit(3); ground.roughness = 0.9; world.add(copy(A.building.ground, ground));
  const box = new BoxGeometry(), glass = new MeshPhysicalMaterial({ color: 0xbfe0f5, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.6, depthWrite: false }), steel = new MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.2, metalness: 1 });
  const put = (g, mat, x, y, z, w, h, d) => { const m = new Mesh(box, mat); m.position.set(x, y, z); m.scale.set(w, h, d); g.add(m); return m; };
  floors.forEach((f, i) => { if (!i) return; const y = i * FH; put(f.g, glass, 0, y + 0.13, 1.03, 2.94, 0.24, 0.012); put(f.g, glass, -1.48, y + 0.13, 0, 0.012, 0.24, 2.04); put(f.g, steel, 0, y + 0.26, 1.03, 2.96, 0.02, 0.026); put(f.g, steel, -1.48, y + 0.26, 0, 0.026, 0.02, 2.08); });
  const edgeMat = new MeshBasicMaterial({ color: new Color(0xff5a43), transparent: true, opacity: 0, toneMapped: false }), edge = new Group();
  [[0, 1, 1.5, 0.035], [0, -1, 1.5, 0.035], [0.5, 0, 0.035, 2], [-0.5, 0, 0.035, 2]].forEach(([x, z, w, d]) => put(edge, edgeMat, x * 1.46, 0.016, z * 1.015, w, 0.02, d)); world.add(edge);
  const pin = copy(A.icons.pin, A.icon); world.add(pin);
  const B = { scene, camera, world, floors, pin, turn: REST_TURN, tilt: 30, far: 0, dist: 14.7, aim: 1.58, shown: null, open: 1, dim: 1, alone: {}, pinIn: 1, pinTurn: 0 };
  const at = new Vector3();
  /** Puts everything in place for this moment; `dt` in seconds eases towards the shown room, `t` keeps the small movements going. */
  B.pose = (t, dt) => {
    const k = dt < 0 ? 1 : 1 - Math.exp(-dt * 6), r = B.shown && ROOMS[B.shown];
    floors.forEach((f, i) => { f.lift += ((r && i > r[0] ? 0.36 : 0) - f.lift) * k; f.glow += (((r && i !== r[0] ? 0.72 : 1) * B.dim * (B.alone[i] ?? 1)) - f.glow) * k; f.g.position.y = f.lift + i * B.far; f.m.emissiveIntensity = f.glow; });
    ground.emissiveIntensity += ((r ? 0.84 : 1) * B.dim - ground.emissiveIntensity) * k;
    if (r) { edge.position.set(r[1] ? 0.75 : -0.75, r[0] * FH + floors[r[0]].g.position.y, 0); } edgeMat.opacity += ((r ? 1 : 0) - edgeMat.opacity) * k; edge.visible = edgeMat.opacity > 0.01;
    pin.position.set(0, 2 * FH + floors[2].g.position.y + 1.42 + 0.06 * Math.sin(t * 1.5), 0); pin.scale.setScalar(0.62 * B.pinIn); pin.visible = B.pinIn > 0.01; pin.rotation.y = -world.rotation.y + B.pinTurn + 0.28 * Math.sin(t * 0.8);
    world.rotation.y = rad(-B.turn); const e = rad(B.tilt); camera.position.set(0, B.aim + Math.sin(e) * B.dist, Math.cos(e) * B.dist); camera.lookAt(0, B.aim, 0); camera.updateMatrixWorld(); world.updateMatrixWorld(true);
  };
  /** Where a room's name stands, in % of the picture. */
  B.place = (id) => { const [f, s] = ROOMS[id]; at.set(s ? 1.06 : -1.06, f * FH + floors[f].g.position.y - (!s ? 0.055 : f ? 0.1 : 0.25), 1.1).applyMatrix4(world.matrixWorld).project(camera); return [(at.x + 1) * 50, (1 - at.y) * 50]; };
  return B;
}

/** A phone with an app screen on it; `strip`: how many screens its picture holds side by side. */
export function phoneModel(A, strip) {
  const g = new Group(), frame = new MeshPhysicalMaterial({ color: 0x0d1526, roughness: 0.3, metalness: 0.85, clearcoat: 0.5 });
  const map = A.screens; map.repeat.set(1 / strip, 1);
  const face = new MeshPhysicalMaterial({ color: 0x707070, map, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.04, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.66, envMapIntensity: 0.55 });
  const a = copy(A.phone.phone, frame, true), b = copy(A.phone.screen, face, true); g.add(a, b);
  g.screen = (i) => { map.offset.x = i / strip; }; g.screen(0); return g;
}
export function phoneScene(A, rtl) {
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 2, 30), s = rtl ? -1 : 1, root = new Group(); lights(scene, A.env, 0.85, 1.5); scene.add(root); camera.position.set(0, 0.15, 8.2); camera.lookAt(0, 0, 0);
  const phone = phoneModel(A, 3); phone.scale.setScalar(1.16); root.add(phone);
  const bits = [["map", -1.05, 0.05, 0.55, 0.52, 22], ["calendar", 1.08, 0.62, 0.3, 0.5, -24], ["chat", 1.02, -0.52, 0.62, 0.44, -18]].map(([n, x, y, z, k, a]) => { const g = copy(A.icons[n], A.icon); g.userData = { x: x * s, y, z, k, a: rad(a) * s }; root.add(g); return g; });
  return { scene, camera, pose(t, scroll, hx, hy) {
    const each = 3.6, n = Math.floor(t / each), u = smooth((t - n * each - (each - 0.7)) / 0.7), since = t - n * each;
    phone.screen(t < 0 ? 0 : (n % 3) + (n % 3 === 2 ? -2 * u : u)); const wave = t < 0 ? 0 : 1;
    phone.rotation.set(rad(-4) + hy * 0.12, (rad(-24) + rad(20) * (scroll - 0.5) + wave * 0.10 * Math.sin(t * 0.7)) * s + hx * 0.3, rad(3) * s); phone.position.y = wave * 0.03 * Math.sin(t * 1.1);
    bits.forEach((b, i) => { const q = b.userData, h = t > 0 && n % 3 === i ? hop(since - 0.1) : 0; b.position.set(q.x, q.y + wave * 0.05 * Math.sin(t * 1.2 + i * 2) + 0.14 * h, q.z); b.scale.setScalar(q.k * (1 + 0.12 * h)); b.rotation.set(rad(8), q.a + wave * 0.18 * Math.sin(t * 0.8 + i * 1.7) + hx * 0.3, 0); });
  } };
}
/** One small model at a time, seen a little from above. */
export function iconScene(A) {
  const scene = new Scene(), camera = new PerspectiveCamera(22, 1, 1, 20); lights(scene, A.env, 0.95, 1.9); camera.position.set(0, 1.35, 4.9); camera.lookAt(0, 0.02, 0);
  const all = {}; Object.keys(A.icons).forEach((n) => { all[n] = copy(A.icons[n], A.icon); all[n].visible = false; scene.add(all[n]); });
  let on = null; return { scene, camera, show(n, turn, lift = 0, size = 1) { if (on) on.visible = false; on = all[n]; on.visible = true; on.rotation.y = turn; on.position.y = lift; on.scale.setScalar(size); } };
}
export const ICON_TURN = rad(-26);

/**
 * Brings the page to life. o: { building, phone, icons: [elements with data-model], lang, rtl, v, test, onRoom(id, byUser), onGiveUp() }
 * Each element already holds its picture; it gets the class is-3d once its own first frame is painted.
 */
export async function start(o) {
  const gl = document.createElement("canvas"), phoneSized = Math.min(screen.width, screen.height) < 700;
  const renderer = new WebGLRenderer({ canvas: gl, alpha: true, antialias: true, powerPreference: phoneSized ? "default" : "high-performance", failIfMajorPerformanceCaveat: !o.test });
  renderer.toneMapping = NeutralToneMapping; renderer.setPixelRatio(1); renderer.autoClear = false; renderer.setScissorTest(true);
  // The building first; the phone and the small models, further down the page, once it stands.
  const A = await load(renderer, { lang: o.lang, v: o.v, want: [o.building ? "building" : "icons"] });
  const side = o.rtl ? -1 : 1, stage = o.building && o.building.querySelector(".b3"), B = o.building && building(A), rest = [];
  let P = null, I = null;
  let ratio = Math.min(devicePixelRatio || 1, 2), T = 0, last = 0, raf = 0, ended = false;
  const view = (el, box) => { const c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); return { el, box, c, x: c.getContext("2d"), seen: false, in: -1, w: 0 }; };
  let views = [B && Object.assign(view(o.building, stage.firstElementChild), { kind: "building" })].filter(Boolean);
  async function further() {
    await load(renderer, { more: A, lang: o.lang, v: o.v, want: ["phone", "icons"] }); if (ended) return;
    I = iconScene(A); if (o.phone) P = phoneScene(A, o.rtl);
    rest.push(...(P ? [Object.assign(view(o.phone, o.phone), { kind: "phone" })] : []), ...o.icons.map((e) => Object.assign(view(e, e), { kind: "icon", name: e.dataset.model })));
    views = views.concat(rest); size(); rest.forEach((v) => watch.observe(v.box)); o.icons.forEach(listen);
  }
  const V = (k) => views.find((v) => v.kind === k);
  function size() {
    let big = 1; views.forEach((v) => { v.w = Math.round(v.box.clientWidth * ratio); if (v.w && v.c.width !== v.w) v.c.width = v.c.height = v.w; big = Math.max(big, v.w); });
    if (gl.width !== big) renderer.setSize(big, big, false);
  }
  const paint = (v, scene, camera, x, y) => { renderer.setViewport(x, y, v.w, v.w); renderer.setScissor(x, y, v.w, v.w); renderer.clear(); renderer.render(scene, camera); };
  const take = (v, x, y) => { v.x.clearRect(0, 0, v.w, v.w); v.x.drawImage(gl, x, gl.height - y - v.w, v.w, v.w, 0, 0, v.w, v.w); if (!v.c.isConnected) { v.box.appendChild(v.c); requestAnimationFrame(() => v.el.classList.add("is-3d")); } };

  // ---- the building: turned by hand, by the page's scroll and by itself; it shows its rooms one after the other ---------------------
  const rooms = o.building ? [...o.building.querySelectorAll(".room")] : [], busy = { training: 1, office: 1 };
  let turn = REST_TURN, tilt = 30, hoverT = 0, hoverE = 0, scroll = 0, touched = -99, tourAt = 1.2, tour = -1, drag = null, chosen = null;
  const names = () => rooms.forEach((a) => { const [x, y] = B.place(a.dataset.room); a.style.left = x.toFixed(2) + "%"; a.style.top = y.toFixed(2) + "%"; });
  const paintBusy = () => rooms.forEach((a) => a.classList.toggle("busy", !!busy[a.dataset.room]));
  function room(id, byUser) { chosen = byUser ? id : null; if (byUser) touched = T; rooms.forEach((a) => a.classList.toggle("on", a.dataset.room === id)); if (id !== B.shown) { B.shown = id; o.onRoom && o.onRoom(id, byUser); } }
  function poseBuilding(dt) {
    if (T - touched > 6 && T - tourAt > 3.8) { tourAt = T; tour = (tour + 1) % ORDER.length; room(ORDER[tour], false); const r = ORDER[(tour * 5 + 2) % 6]; busy[r] = !busy[r]; paintBusy(); }
    if (T - touched > 3.5 && !drag) { turn += (REST_TURN + 11 * Math.sin(T / 3.1) * smooth(T / 2) - turn) * (1 - Math.exp(-dt * 1.4)); tilt += (30 + 2 * Math.sin(T / 4.7) * smooth(T / 2) - tilt) * (1 - Math.exp(-dt * 1.4)); }
    const k = 1 - Math.exp(-dt * (drag ? 18 : 6)); B.turn += (clamp(turn + hoverT - 9 * scroll, -52, -24) - B.turn) * k; B.tilt += (clamp(tilt + hoverE, 24, 38) - B.tilt) * k; B.far += (scroll * 0.14 - B.far) * k;
    B.pose(T, dt); names();
  }
  let phoneScroll = 0.5, px = 0, py = 0, tx = 0, ty = 0;

  function draw(dt) {
    const b = V("building"), p = V("phone");
    if (b && b.seen && b.w) { poseBuilding(dt); paint(b, B.scene, B.camera, 0, 0); take(b, 0, 0); }
    if (p && p.seen && p.w) { if (p.in < 0) p.in = T; px += (tx - px) * 0.08; py += (ty - py) * 0.08; P.pose(T - p.in, phoneScroll, px, py); paint(p, P.scene, P.camera, 0, 0); take(p, 0, 0); }
    // The small models: painted together on one sheet, then each copied to its place. They turn in when they come into view, then sway.
    const ic = views.filter((v) => v.kind === "icon" && v.seen && v.w); if (!ic.length) return;
    const w = Math.max(...ic.map((v) => v.w)), cols = Math.max(1, Math.floor(gl.width / w)), per = cols * Math.max(1, Math.floor(gl.height / w));
    for (let s = 0; s < ic.length; s += per) { const sheet = ic.slice(s, s + per), cell = (i) => [(i % cols) * w, Math.floor(i / cols) * w];
      sheet.forEach((v, i) => { if (v.in < 0) v.in = T + (s + i) * 0.07; const u = T - v.in, h = v.hop ? hop(T - v.hop) : 0; I.show(v.name, (ICON_TURN + (1 - spring(u / 1.1)) * (v.shownOnce ? 0 : -2.6) + 0.26 * Math.sin(u * 0.9 + i) * smooth(u - 1)) * side + (h ? Math.sin(Math.min(1, (T - v.hop) / 1.1) * Math.PI) * 0.9 : 0), 0.04 * Math.sin(u * 1.3 + i) + 0.16 * h); paint(v, I.scene, I.camera, ...cell(i)); });
      sheet.forEach((v, i) => take(v, ...cell(i))); }
  }

  // ---- the loop, and slowing down gracefully -----------------------------------------------------------------------------------------
  let frames = 0, spent = 0, level = 0;
  function loop(now) {
    raf = 0; const gap = now - last; last = now; const dt = Math.min(gap, 50) / 1000; T += dt; draw(dt);
    if (!o.test && ++frames > 3) {
      spent += Math.min(gap, 1000); const n = frames - 3, mean = spent / n;
      if (n === 6 && mean > 110) return stop();
      if (n === 45) { frames = 3; spent = 0; if (mean > 66 || (mean > 45 && level === 2)) return stop(); if (mean > 28 && level < 2) { level++; ratio = Math.min(ratio, level === 1 ? 1.25 : 1); size(); } }
    }
    run();
  }
  let held = false;
  const run = () => { if (!raf && !held && !ended && !document.hidden && views.some((v) => v.seen)) raf = requestAnimationFrame(loop); };
  const wake = () => { if (raf || ended) return; last = performance.now(); frames = spent = 0; run(); };
  const off = new AbortController(), on = (t, e, f, more) => t && t.addEventListener(e, f, { signal: off.signal, passive: true, ...more });
  function stop() { ended = true; cancelAnimationFrame(raf); off.abort(); watch.disconnect(); sizes.disconnect(); renderer.dispose(); views.forEach((v) => { v.el.classList.remove("is-3d"); v.c.remove(); }); o.onGiveUp && o.onGiveUp(); }
  const sizes = new ResizeObserver(() => { size(); if (!raf && !ended) draw(0); });
  const watch = new IntersectionObserver((es) => { es.forEach((e) => { const v = views.find((q) => q.box === e.target); v.seen = e.isIntersecting; if (!v.seen && v.in >= 0) { v.in = -1; v.shownOnce = true; } }); if (views.some((v) => v.seen)) wake(); else { cancelAnimationFrame(raf); raf = 0; } }, { rootMargin: "80px 0px" });
  on(document, "visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
  on(gl, "webglcontextlost", (e) => { e.preventDefault(); stop(); }, { passive: false });
  on(window, "scroll", () => { const h = innerHeight; if (B) { const b = stage.getBoundingClientRect(); scroll = clamp(-(b.top - 60) / Math.max(1, b.height), 0, 1); } if (P) { const b = o.phone.getBoundingClientRect(); phoneScroll = clamp((h - b.top) / (h + b.height), 0, 1); } });
  on(window, "pointermove", (e) => { if (e.pointerType !== "mouse" || !P) return; const b = o.phone.getBoundingClientRect(); const inside = e.clientY > b.top && e.clientY < b.bottom; tx = inside ? clamp((e.clientX - b.left) / b.width - 0.5, -1, 1) : 0; ty = inside ? clamp((e.clientY - b.top) / b.height - 0.5, -1, 1) : 0; });
  const listen = (e) => { const v = views.find((q) => q.el === e); on(e.closest(".feat, .step, .card") || e, "pointerenter", () => { if (!v.hop || T - v.hop > 1.2) v.hop = T; }); };

  // Drag to turn (vertical swipes still scroll). A room's name: the first tap shows the room, the next opens its page; the keyboard shows it at once.
  const ends = () => (stage.clientWidth < 480 ? [-42, -29] : [-46, -24]); // beyond these the names would meet
  if (B) {
    let eat = false;
    on(stage, "pointerdown", (e) => { if (e.button) return; eat = false; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, turn, tilt, moved: false }; });
    on(stage, "pointermove", (e) => {
      if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; stage.classList.add("is-drag"); try { stage.setPointerCapture(e.pointerId); } catch { /* already let go */ } } if (drag.moved) { turn = clamp(drag.turn - dx * 0.25, ...ends()); tilt = clamp(drag.tilt + dy * 0.06, 25, 37); touched = T; } }
      else if (e.pointerType === "mouse") { const b = stage.getBoundingClientRect(); hoverT = -((e.clientX - b.left) / b.width - 0.5) * 9; hoverE = ((e.clientY - b.top) / b.height - 0.5) * 4; }
    });
    const end = () => { if (drag && drag.moved) eat = true; drag = null; stage.classList.remove("is-drag"); };
    on(stage, "pointerup", end); on(stage, "pointercancel", end); on(stage, "pointerleave", () => { hoverT = hoverE = 0; });
    on(stage, "click", (e) => { if (eat) { eat = false; e.preventDefault(); e.stopPropagation(); } }, { capture: true, passive: false });
    on(stage, "dragstart", (e) => e.preventDefault(), { passive: false });
    rooms.forEach((a) => { on(a, "click", (e) => { if (chosen !== a.dataset.room) { e.preventDefault(); room(a.dataset.room, true); } }, { passive: false }); on(a, "focus", () => { if (a.matches(":focus-visible")) room(a.dataset.room, true); }); });
    on(stage, "keydown", (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { turn = clamp(turn + (e.key === "ArrowRight" ? -8 : 8), ...ends()); touched = T; } });
    paintBusy();
  }

  size(); if (B) { B.pose(0, -1); await renderer.compileAsync(B.scene, B.camera); }
  if (ended) return null;
  sizes.observe(document.documentElement); views.forEach((v) => watch.observe(v.box)); wake();
  const all = further().catch(() => {});
  return { stop, all, room: (id) => room(id, true), info: () => ({ ...renderer.info.render, level, ratio, T, turn: B && B.turn, seen: views.filter((v) => v.seen).map((v) => v.name || v.kind) }), lose: () => renderer.forceContextLoss(),
    /** For the film: stops the page's own clock; then each call moves everything on by `dt` seconds. */
    frame(dt) { held = true; cancelAnimationFrame(raf); raf = 0; T += dt; draw(dt); },
    /** For the checks: moves everything on by `s` seconds and paints once. */
    on(s) { for (let i = 0; i < s * 20; i++) { T += 0.05; if (B) poseBuilding(0.05); } draw(0); } };
}
export { NeutralToneMapping, WebGLRenderer };
