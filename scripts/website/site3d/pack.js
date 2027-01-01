// What Blender made (models/) -> public/img/ : small compressed model files and WebP pictures, for the incentive section and for the home page's own 3D.
// MODELS=folder of models.py's output (incentive), SITE=folder of building.py's and icons.py's output; default: models/. Run: npm run models
const fs = require("fs"), path = require("path"), sharp = require("sharp");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require("@gltf-transform/extensions");
const { weld, quantize, reorder, prune, simplify } = require("@gltf-transform/functions");
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = require("meshoptimizer");

const SRC = process.env.MODELS || path.join(__dirname, "models"), SITE = process.env.SITE || path.join(__dirname, "models");
const PUB = path.join(__dirname, "..", "..", "..", "public", "img"), INC = path.join(PUB, "incentive"), OUT = path.join(PUB, "3d");
/** keep(mesh name): which of its extra layers stay: "uv" for a picture, "colour" for points that carry their colour; null leaves the model out. */
async function glb(from, to, keep, { bits = 13, uv = 12, less = 0, error = 0.001 } = {}) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder }), doc = await io.read(from);
  doc.getRoot().listNodes().forEach((n) => { const m = n.getMesh(); if (m && keep(n.getName()) === null) { n.dispose(); m.dispose(); } });
  doc.getRoot().listMeshes().forEach((m) => m.listPrimitives().forEach((p) => {
    p.listSemantics().forEach((s) => { const k = keep(m.getName()); if ((s.startsWith("TEXCOORD") && !(s === "TEXCOORD_0" && k === "uv")) || (s.startsWith("COLOR") && !(s === "COLOR_0" && k === "colour"))) p.setAttribute(s, null); });
    p.setMaterial(null);
  }));
  await doc.transform(weld(), ...(less ? [simplify({ simplifier: MeshoptSimplifier, ratio: less, error })] : []), quantize({ quantizePosition: bits, quantizeNormal: 8, quantizeTexcoord: uv, quantizeColor: 8 }), reorder({ encoder: MeshoptEncoder }), prune({ keepAttributes: true }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(to, doc); console.log(path.relative(PUB, to), fs.statSync(to).size);
}
const webp = (from, to, width, quality) => sharp(from).resize({ width }).webp({ quality, effort: 6, smartSubsample: true }).toFile(to).then((i) => console.log(path.relative(PUB, to), i.size));

async function incentive() {
  const s = (f) => path.join(SRC, f), o = (f) => path.join(INC, f), WITH_PICTURE = new Set(["screen", "card", "tick"]);
  await glb(s("raw.glb"), o("models.glb"), (n) => (WITH_PICTURE.has(n) ? "uv" : ""));
  await webp(s("screen-en.png"), o("screen-en.webp"), 496, 84); await webp(s("screen-ar.png"), o("screen-ar.webp"), 496, 84); await webp(s("card.png"), o("card.webp"), 704, 82); await webp(s("tick_rgb.png"), o("tick.webp"), 512, 84);
  // The shade file: the ground's contact shade on top (576 x 320), the three blocks' tops below it (192 x 160 each).
  // Far from the blocks the ground must be pure white, or the shade would end in a visible edge.
  const g = await sharp(s("ground.png")).greyscale().raw().toBuffer({ resolveWithObject: true }), { width: gw, height: gh, channels } = g.info, px = Buffer.alloc(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const edge = Math.min(1, Math.min(x, gw - 1 - x) / 130, Math.min(y, gh - 1 - y) / 70), v = Math.min(1, g.data[(y * gw + x) * channels] / 255 / 0.95);
    px[y * gw + x] = Math.round(255 * (1 - (1 - v) * edge * edge * (3 - 2 * edge)));
  }
  const ground = await sharp(px, { raw: { width: gw, height: gh, channels: 1 } }).png().toBuffer();
  await sharp({ create: { width: 576, height: 480, channels: 3, background: "#fff" } })
    .composite([{ input: ground, left: 0, top: 0 }, ...[1, 2, 3].map((n, i) => ({ input: s(`top${n}.png`), left: i * 192, top: 320 }))])
    .greyscale().webp({ quality: 80, effort: 6 }).toFile(o("shade.webp"));
}
async function site() {
  const s = (f) => path.join(SITE, f), o = (f) => path.join(OUT, f);
  await glb(s("building.glb"), o("building.glb"), () => "uv", { bits: 12, uv: 11, less: 0.36, error: 0.0016 });
  await glb(s("icons.glb"), o("pin.glb"), (n) => (n === "pin" ? "colour" : null), { bits: 11, less: 0.6, error: 0.002 });
  await glb(s("icons.glb"), o("icons.glb"), (n) => (n === "pin" ? null : "colour"), { bits: 11, less: 0.5, error: 0.002 });
  await glb(path.join(SRC, "raw.glb"), o("phone.glb"), (n) => (n === "phone" ? "" : n === "screen" ? "uv" : null));
  for (const i of [0, 1, 2, 3]) await webp(s(`light${i}.png`), o(`light${i}.webp`), i < 3 ? 1280 : 896, i < 3 ? 68 : 62);
}
(async () => {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready; fs.mkdirSync(OUT, { recursive: true }); const only = process.argv[2];
  if (only !== "site") await incentive(); if (only !== "incentive") await site();
})().catch((e) => { console.error(e); process.exit(1); });
