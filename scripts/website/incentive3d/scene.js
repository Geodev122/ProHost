// The incentive section's 3D scene (pro-host.tech/ and /ar): three numbered blocks with the phone and its code, the Premium card with the
// ProHost tick, and gold coins. Real models (models.glb, made by models.py) lit by a small studio, drawn with three.js (MIT).
// Loaded by /incentive.js after the page, only where the phone and the connection can take it; the picture stays otherwise, and the first
// drawn frame is that same picture. Built into public/incentive3d.js by build.js: edit this file, never the built one.
import {
  BackSide, BoxGeometry, Color, DirectionalLight, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, MathUtils,
  Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Raycaster, Scene, ShadowMaterial, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const DIR = "/img/incentive/";
const { clamp, degToRad: rad, lerp } = MathUtils;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** A hop that settles: 0 at the start, up, then a small second bounce. */
const hop = (t) => (t <= 0 || t > 1.1 ? 0 : t < 0.7 ? Math.sin((t / 0.7) * Math.PI) : 0.22 * Math.sin(((t - 0.7) / 0.4) * Math.PI));

const BLOCK_X = [-1.66, 0, 1.66], BLOCK_H = [0.4, 0.7, 1.0], THICK = 0.085;
// Lying coins: [x, z, height above the block, turn, size]; the two stacks' small shifts make them look put there by hand.
const jitter = (i, k) => Math.sin(i * 12.9898 + k * 78.233) * 0.014;
const stack = (x, z, n, k) => Array.from({ length: n }, (_, i) => [x + jitter(i, k), z + jitter(i, k + 5), (2 * i + 1) * THICK * 0.5, i * 1.9 + k, 0.5]);
const COINS = [
  [[-0.52, 0.46, 0.0306, 0.8, 0.36], [0.56, 0.42, 0.0306, 2.9, 0.36]],
  [[-0.56, 0.46, 0.0306, 0.3, 0.36], [0.55, 0.44, 0.0306, 2, 0.36], [0.3, 0.2, 0.0306, 4, 0.36]],
  [...stack(-0.4, -0.1, 5, 1), ...stack(0.08, -0.26, 8, 2), ...stack(0.47, 0.02, 3, 3), [-0.52, 0.44, 0.0306, 1, 0.36], [0.52, 0.46, 0.0306, 2.2, 0.36]],
];
const LANDED = [0.08, (2 * 8 + 1) * THICK * 0.5, -0.26];

/** The studio the metal and the lacquer reflect: a soft room, one big window, two strips and two dark boards that give the gold its depth. */
function studio(renderer) {
  const s = new Scene(), box = new BoxGeometry();
  const add = (x, y, z, w, h, d, v, tint) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(tint || 0xffffff).multiplyScalar(v) }));
    m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); return m;
  };
  add(0, 4, 0, 24, 14, 24, 0.5, 0xe6eeff).material.side = BackSide;
  add(0, -2.9, 0, 23, 0.1, 23, 0.42, 0xfff6ea);
  add(-4.5, 10.4, 3, 7, 0.1, 6, 17, 0xfff1de);
  add(6, 10.4, -3, 4, 0.1, 5, 9, 0xffffff);
  add(10.6, 4.5, 4, 0.1, 8, 1.6, 15, 0xfff6ec);
  add(-11, 3.4, 3.4, 0.1, 7, 1.5, 13, 0xffffff);
  add(-1, 5.2, 11.6, 7, 1.1, 0.1, 5, 0xffffff);
  add(2, 6, -11, 10, 2.4, 0.1, 5, 0xdfeaff);
  add(0, 2, 11.9, 12, 5, 0.1, 1.5, 0xffeed6); add(6.6, 2, 10.8, 1.6, 7, 0.1, 0.02); add(-7.2, 1, 10.6, 1.6, 7, 0.1, 0.02); add(1.2, 3.1, 11.6, 9, 0.5, 0.1, 0.1); add(11, 0.5, -3, 0.1, 6, 7, 0.04); add(-11.2, 0, -4, 0.1, 6, 6, 0.04);
  const pmrem = new PMREMGenerator(renderer), env = pmrem.fromScene(s, 0.035).texture;
  pmrem.dispose(); s.traverse((o) => o.material && o.material.dispose()); box.dispose();
  return env;
}

const loadAll = (lang) => {
  const tl = new TextureLoader(), v = "?v=" + (globalThis.INC_V || "1");
  const pic = (f) => tl.loadAsync(DIR + f + ".webp" + v);
  return Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(DIR + "models.glb" + v), pic("screen-" + lang), pic("card"), pic("tick"), pic("shade")]);
};

/**
 * Builds the scene into `view` (the box that holds the still picture) and resolves with its controls once the first frame is drawn.
 * o: { lang: "en" | "ar", rtl, stage: the element that takes the pointer, onStep(i): the step being shown, onGiveUp(): back to the picture }
 */
export async function start(view, o) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const small = Math.min(screen.width, screen.height) < 700;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: small ? "default" : "high-performance", failIfMajorPerformanceCaveat: !o.test });
  let ratio = Math.min(devicePixelRatio || 1, 2);
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;

  const [gltf, screenPic, cardPic, tickPic, shadePic] = await loadAll(o.lang);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  [screenPic, cardPic, tickPic].forEach((t) => { t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter; });
  shadePic.generateMipmaps = false; shadePic.minFilter = LinearFilter;

  const scene = new Scene(), root = new Group(), side = o.rtl ? -1 : 1;
  scene.environment = studio(renderer); scene.environmentIntensity = 0.82; scene.add(root);
  const key = new DirectionalLight(0xfff3e4, 1.9);
  key.position.set(-2.9 * side, 8.4, 5); key.target.position.set(0, 0.6, 0); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.4, bottom: -2.4, near: 2, far: 18 });
  key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = small ? 3 : 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.018;
  scene.add(key, key.target);

  const lacquer = (color, roughness, clearcoat, more) => new MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: 0.12, ...more });
  const M = {
    block: lacquer(0xf4664f, 0.55, 0.12, { clearcoatRoughness: 0.3 }), num: lacquer(0xffffff, 0.35, 0.3),
    phone: lacquer(0x0d1526, 0.32, 0.5, { metalness: 0.85 }), screen: lacquer(0xffffff, 0.55, 1, { map: screenPic, clearcoatRoughness: 0.04, emissive: 0xffffff, emissiveMap: screenPic, emissiveIntensity: 0.22 }),
    card: lacquer(0xffffff, 0.38, 1, { map: cardPic, clearcoatRoughness: 0.05 }), tick: lacquer(0xffffff, 0.3, 1, { map: tickPic, clearcoatRoughness: 0.05 }),
    bubble: lacquer(0x0b2f7c, 0.32, 0.8), icon: lacquer(0xffffff, 0.35, 0.4), heart: lacquer(0xf0233c, 0.25, 1),
    gold: new MeshPhysicalMaterial({ color: new Color().setRGB(1, 0.62, 0.21), metalness: 1, roughness: 0.22, envMapIntensity: 1.55 }),
  };
  const kind = (n) => (/^block/.test(n) ? M.block : /^num/.test(n) ? M.num : n === "person" ? M.icon : n === "chip" || n === "coin" ? M.gold : M[n]);
  const src = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((m) => { if (m.isMesh) src[m.name] = m; });
  /** One model, in a group of its own (the file's own unpacking matrix stays on the mesh inside). `up`: it was drawn lying, stand it. */
  const part = (name, up) => {
    const m = new Mesh(src[name].geometry, kind(name)), g = new Group();
    m.matrixAutoUpdate = false; m.matrix.copy(src[name].matrixWorld); if (up) m.matrix.premultiply(new Matrix4().makeRotationX(Math.PI / 2));
    m.castShadow = name !== "screen" && !/^num/.test(name); m.receiveShadow = true; g.add(m); return g;
  };
  const group = (parent, x, y, z, ...kids) => { const g = new Group(); g.position.set(x, y, z); if (kids.length) g.add(...kids); parent.add(g); return g; };
  /** A flat patch of soft contact shade; `cell`: its place in the shade picture (x, y, width, height of 576 x 480). */
  const shade = (w, d, cell, strength) => {
    const geo = new PlaneGeometry(w, d), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell[0] + (side < 0 ? 1 - uv.getX(i) : uv.getX(i)) * cell[2]) / 576, 1 - (cell[1] + (1 - uv.getY(i)) * cell[3]) / 480);
    const mat = new MeshBasicMaterial({ color: 0x14233f, transparent: true, depthWrite: false, alphaMap: shadePic, opacity: strength });
    mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <alphamap_fragment>", "diffuseColor.a *= 1.0 - texture2D( alphaMap, vAlphaMapUv ).g;"); };
    const m = new Mesh(geo, mat); m.rotation.x = -Math.PI / 2; return m;
  };

  const ground = shade(9, 5, [0, 0, 576, 320], 0.5); ground.position.y = 0.002; ground.renderOrder = 1; root.add(ground);
  const cast = new Mesh(new PlaneGeometry(14, 8), new ShadowMaterial({ color: 0x14233f, opacity: 0.13 })); cast.rotation.x = -Math.PI / 2; cast.position.y = 0.001; cast.receiveShadow = true; root.add(cast);

  const d = new Object3D(), coinBase = src.coin.matrixWorld;
  const steps = BLOCK_X.map((x, i) => {
    const g = group(root, x * side, 0, 0, part("block" + (i + 1)), part("num" + (i + 1)));
    const top = group(g, 0, BLOCK_H[i], 0);
    const s = shade(1.5, 1.24, [i * 192 + 3.7, 320 + 3.7, 184.6, 152.6], 0.42); s.position.y = 0.0015; s.renderOrder = 1; top.add(s);
    const inst = new InstancedMesh(src.coin.geometry, M.gold, COINS[i].length);
    COINS[i].forEach(([cx, cz, cy, turn, size], k) => { d.position.set(cx * side, cy, cz); d.rotation.set(0, turn, 0); d.scale.setScalar(size); d.updateMatrix(); inst.setMatrixAt(k, d.matrix.multiply(coinBase)); });
    inst.castShadow = inst.receiveShadow = true; inst.frustumCulled = false; top.add(inst);
    return { g, top, lift: 0, since: 99 };
  });
  // 1: the phone with the code, and the people it reaches
  const phone = group(steps[0].top, -0.02 * side, 0.9, -0.06, part("phone", true), part("screen", true)); phone.scale.setScalar(0.82);
  const bubbles = [["person", -0.60, 1.70, -0.12, 0.5, 14], ["heart", 0.56, 1.36, 0.02, 0.46, -12], ["person", 1.0, 1.84, -0.3, 0.4, -14]].map(([icon, x, y, z, s, a]) => {
    const ic = part(icon, true); ic.position.z = 0.13; ic.scale.setScalar(0.8);
    const b = group(steps[0].top, x * side, y, z, part("bubble", true), ic); b.scale.setScalar(s); b.userData = { y, s, a: rad(a) * side }; return b;
  });
  // 2: the Premium card and the tick
  const card = group(steps[1].top, 0, 0.6, -0.05, part("card", true), part("chip", true)); card.scale.setScalar(0.92);
  const tick = group(steps[1].top, 0.46, 1.1, 0.36, part("tick", true)); tick.scale.setScalar(0.72);
  // 3: one coin stands, three float, the first of them drops on the stack
  const standing = group(steps[2].top, -0.06 * side, 0.245, 0.36, part("coin")); standing.scale.setScalar(0.5); standing.rotation.set(rad(80), 0, 0);
  const floating = [[0.06, 1.62, -0.2, 0.44], [-0.6, 1.28, -0.2, 0.34], [0.62, 1.2, -0.1, 0.36]].map(([x, y, z, s], i) => { const c = group(steps[2].top, x * side, y, z, part("coin")); c.scale.setScalar(s); c.userData = { x: x * side, y, z, i }; c.children[0].children[0].castShadow = false; return c; });
  // The chosen ProHost character's place: in front of the first block, on the outer side. Empty until he is approved (README.md).
  const character = group(root, -2.75 * side, 0, 0.55); character.name = "character";

  const camera = new PerspectiveCamera(18.9, 1.6, 4, 30);
  camera.position.set(0, 3.05, 12); camera.lookAt(0, 1.4, 0);

  // ---- movement -------------------------------------------------------------------------------------------------------------------
  let T = 0, shown = -1, held = -99, paused = false, visible = true, raf = 0, last = 0, yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, hoverX = 0, hoverY = 0, drag = null, scroll = 0;
  const REST = 1.6, EACH = 3.4;
  const show = (i, byUser) => { if (byUser) held = T; if (i !== shown || byUser) { shown = i; if (i >= 0) steps[i].since = 0; o.onStep && o.onStep(i); } };
  function pose(dt) {
    T += dt;
    if (T - held > 7) { const k = Math.floor((T - REST) / EACH); if (T >= REST) { const i = k % 3; if (i !== shown) show(i, false); } }
    const ease = 1 - Math.exp(-dt * 7);
    steps.forEach((s, i) => { s.since += dt; s.lift += ((i === shown ? 0.1 : 0) - s.lift) * ease; s.g.position.y = s.lift; });
    const [a, b, c] = steps.map((s) => s.since), calm = smooth(T / 2);
    phone.rotation.set(rad(-7), (rad(13) - rad(9) * (steps[0].lift / 0.1) + calm * 0.03 * Math.sin(T * 0.9)) * side, 0);
    bubbles.forEach((q, i) => {
      const u = q.userData, h = hop(a - 0.12 - i * 0.16);
      q.position.y = u.y + calm * 0.035 * Math.sin(T * 1.25 + i * 2.1) + 0.16 * h; q.scale.setScalar(u.s * (1 + 0.1 * h)); q.rotation.set(rad(-4), u.a + calm * 0.07 * Math.sin(T * 0.8 + i * 1.7), 0);
    });
    const sw = b < 1.8 ? Math.sin((b / 1.8) * Math.PI * 2) * (1 - b / 1.8) : 0;
    card.position.y = 0.6 + calm * 0.022 * Math.sin(T * 1.1 + 1) + 0.05 * hop(b); card.rotation.set(rad(-13), (rad(-9) + sw * 0.42 + calm * 0.05 * Math.sin(T * 0.7)) * side, rad(8));
    tick.position.y = 1.1 + calm * 0.03 * Math.sin(T * 1.3) + 0.2 * hop(b - 0.15); tick.rotation.set(rad(-4), (rad(-8) - sw * 0.75 + calm * 0.09 * Math.sin(T * 0.9 + 2)) * 1, 0);
    // The first coin falls on the stack while step 3 shows, and floats back up after it.
    floating.forEach((q) => {
      const u = q.userData, spin = T * (0.7 + u.i * 0.18) + u.i * 1.3 + 0.5;
      let y = u.y + calm * 0.05 * Math.sin(T * 1.05 + u.i * 2), x = u.x, z = u.z, flat = 0;
      if (u.i === 0) {
        const back = smooth((c - EACH) / 1.3), t = Math.max(0, c - 0.25) / 0.5, k = c > 90 ? 0 : t < 1 ? t * t : 1;
        flat = c > 90 ? 0 : smooth(Math.min(1, t * 1.15)) * (1 - back); const down = k * (1 - back);
        const bounce = t >= 1 && t < 1.5 ? 0.07 * Math.sin((t - 1) * 2 * Math.PI) : 0;
        y = lerp(y, LANDED[1] + bounce, down); x = lerp(x, LANDED[0] * side, down); z = lerp(z, LANDED[2], down); q.scale.setScalar(lerp(0.44, 0.5, down)); q.children[0].children[0].castShadow = down > 0.5;
      }
      q.position.set(x, y, z); q.rotation.set(lerp(rad(74) + 0.25 * Math.sin(spin * 0.6), 0, flat), 0, lerp(spin, Math.round(spin / Math.PI) * Math.PI, flat), "YXZ");
      if (flat < 1) q.rotation.y = lerp(0.35 * Math.sin(spin), 0, flat);
    });
    standing.rotation.y = 0; standing.rotation.z = calm * 0.05 * Math.sin(T * 0.8);
    const idle = drag ? 0 : calm * 0.11 * Math.sin(T * 0.42);
    const f = 1 - Math.exp(-dt * (drag ? 16 : 5));
    yaw += (tYaw + idle + hoverX * 0.16 - yaw) * f; pitch += (tPitch + hoverY * 0.06 + scroll * 0.16 - pitch) * f;
    root.rotation.set(pitch, yaw, 0);
  }
  const draw = () => renderer.render(scene, camera);

  // ---- size, loop, and slowing down gracefully ------------------------------------------------------------------------------------
  function size() {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  let frames = 0, spent = 0, level = 0;
  function loop(now) {
    raf = 0;
    const gap = now - last; last = now;
    pose(Math.min(gap, 50) / 1000); draw();
    // Too slow here? Hopeless: the still picture at once. Otherwise fewer pixels first, then no live shadows, then the picture.
    if (!o.test && ++frames > 3) {
      spent += Math.min(gap, 1000); const n = frames - 3, mean = spent / n;
      if (n === 6 && mean > 90) return stop();
      if (n === 45) {
        frames = 3; spent = 0;
        if (mean > 60 || (mean > 40 && level === 2)) return stop();
        if (mean > 30 && level < 2) { level++; ratio = Math.min(ratio, level === 1 ? 1.25 : 1); if (level === 2) renderer.shadowMap.enabled = key.castShadow = false; size(); }
      }
    }
    run();
  }
  const run = () => { if (!raf && visible && !paused && !document.hidden) raf = requestAnimationFrame(loop); };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const resume = () => { last = performance.now(); frames = spent = 0; run(); };
  const off = new AbortController(), on = (t, e, f, more) => t.addEventListener(e, f, { signal: off.signal, passive: true, ...more });
  function stop() { halt(); off.abort(); watch.disconnect(); sizes.disconnect(); renderer.dispose(); canvas.remove(); o.onGiveUp && o.onGiveUp(); }

  const sizes = new ResizeObserver(() => { size(); if (!raf) draw(); });
  const watch = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) resume(); else halt(); });

  // ---- pointer: drag to turn (vertical swipes still scroll), move over to tilt, tap a block to see its step --------------------------
  const ray = new Raycaster(), at = new Vector2(), stage = o.stage;
  on(stage, "pointerdown", (e) => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: tYaw, pitch: tPitch, moved: false }; });
  on(stage, "pointermove", (e) => {
    const b = view.getBoundingClientRect();
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; stage.classList.add("is-drag"); try { stage.setPointerCapture(e.pointerId); } catch { /* already let go */ } }
      if (drag.moved) { tYaw = clamp(drag.yaw + (dx / b.width) * 2.2, -0.42, 0.42); tPitch = clamp(drag.pitch + (dy / b.height) * 0.5, -0.1, 0.16); held = T; }
    } else if (e.pointerType === "mouse") { hoverX = ((e.clientX - b.left) / b.width - 0.5) * 2; hoverY = ((e.clientY - b.top) / b.height - 0.5) * 2; }
  });
  on(stage, "pointerup", (e) => {
    if (!drag) return;
    if (!drag.moved) {
      const b = view.getBoundingClientRect(); at.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); ray.setFromCamera(at, camera);
      const hit = ray.intersectObjects(steps.map((s) => s.g), true)[0];
      if (hit) { let n = hit.object; while (n && !steps.some((s) => s.g === n)) n = n.parent; show(steps.findIndex((s) => s.g === n), true); }
    }
    drag = null; stage.classList.remove("is-drag");
  });
  on(stage, "pointercancel", () => { drag = null; stage.classList.remove("is-drag"); });
  on(stage, "pointerleave", () => { hoverX = hoverY = 0; });
  on(window, "scroll", () => { const b = stage.getBoundingClientRect(); scroll = clamp(-(b.top - 60) / Math.max(1, b.height), 0, 1); });
  on(document, "visibilitychange", () => { if (document.hidden) halt(); else resume(); });
  on(canvas, "webglcontextlost", (e) => { e.preventDefault(); stop(); }, { passive: false });

  size(); pose(0);
  await renderer.compileAsync(scene, camera);
  draw(); view.appendChild(canvas);
  sizes.observe(view);
  if (!o.test) watch.observe(stage);
  return {
    pause(v) { paused = v; if (v) halt(); else resume(); },
    show: (i) => show(i, true),
    /** For the pictures and the film: moves the scene on by `dt` seconds, `n` times, and draws it once. */
    tick(dt, n = 1) { while (n--) pose(dt); draw(); },
    turn(y, p) { tYaw = y; tPitch = p; },
    info: () => ({ ...renderer.info.render, level, ratio }),
  };
}
