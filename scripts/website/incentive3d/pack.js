// models/raw.glb and the pictures beside it (models.py, tex.py) -> public/img/incentive/ : one small compressed model file and WebP pictures.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS, EXTMeshoptCompression } = require("@gltf-transform/extensions");
const { weld, quantize, reorder, prune } = require("@gltf-transform/functions");
const { MeshoptEncoder, MeshoptDecoder } = require("meshoptimizer");

const SRC = process.env.MODELS || path.join(__dirname, "models");
const OUT = path.join(__dirname, "..", "..", "..", "public", "img", "incentive");
const WITH_PICTURE = new Set(["screen", "card", "tick"]);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const doc = await io.read(path.join(SRC, "raw.glb"));
  doc.getRoot().listMeshes().forEach((m) => m.listPrimitives().forEach((p) => {
    p.listSemantics().forEach((s) => { if (s.startsWith("TEXCOORD") && !(s === "TEXCOORD_0" && WITH_PICTURE.has(m.getName()))) p.setAttribute(s, null); });
    p.setMaterial(null);
  }));
  await doc.transform(weld(), quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 11 }), reorder({ encoder: MeshoptEncoder }), prune({ keepAttributes: true }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(path.join(OUT, "models.glb"), doc);

  const webp = (from, to, width, quality) => sharp(path.join(SRC, from)).resize({ width }).webp({ quality, effort: 6, smartSubsample: true }).toFile(path.join(OUT, to));
  await webp("screen-en.png", "screen-en.webp", 496, 84);
  await webp("screen-ar.png", "screen-ar.webp", 496, 84);
  await webp("card.png", "card.webp", 704, 82);
  await webp("tick_rgb.png", "tick.webp", 512, 84);
  // The shade file: the ground's contact shade on top (576 x 320), the three blocks' tops below it (192 x 160 each).
  // Far from the blocks the ground must be pure white, or the shade would end in a visible edge.
  const g = await sharp(path.join(SRC, "ground.png")).greyscale().raw().toBuffer({ resolveWithObject: true }), { width: gw, height: gh, channels } = g.info, px = Buffer.alloc(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const edge = Math.min(1, Math.min(x, gw - 1 - x) / 130, Math.min(y, gh - 1 - y) / 70), v = Math.min(1, g.data[(y * gw + x) * channels] / 255 / 0.95);
    px[y * gw + x] = Math.round(255 * (1 - (1 - v) * edge * edge * (3 - 2 * edge)));
  }
  const ground = await sharp(px, { raw: { width: gw, height: gh, channels: 1 } }).png().toBuffer();
  await sharp({ create: { width: 576, height: 480, channels: 3, background: "#fff" } })
    .composite([{ input: ground, left: 0, top: 0 }, ...[1, 2, 3].map((n, i) => ({ input: path.join(SRC, `top${n}.png`), left: i * 192, top: 320 }))])
    .greyscale().webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, "shade.webp"));
  fs.readdirSync(OUT).forEach((f) => console.log(f, fs.statSync(path.join(OUT, f)).size));
})();
