// site.js and incentive.js + three.js -> public/3d/ : two small modules and the part they share, each read only when its scene is shown.
// Run after changing a scene: npm ci && npm run build   (then bump V in ../home.js and ../home-top.js)
const path = require("path"), fs = require("fs"), zlib = require("zlib");
const out = path.join(__dirname, "..", "..", "..", "public", "3d");
fs.rmSync(out, { recursive: true, force: true });
require("esbuild").buildSync({
  entryPoints: ["site", "incentive"].map((n) => path.join(__dirname, n + ".js")), outdir: out, bundle: true, splitting: true, chunkNames: "shared-[hash]", minify: true, format: "esm", target: "es2020", legalComments: "none", nodePaths: [path.join(__dirname, "node_modules")],
  banner: { js: "/* Built by scripts/website/site3d/build.js; do not edit. Contains three.js (c) 2010-2026 three.js authors and meshoptimizer's decoder (c) 2016-2026 Arseny Kapoulkine, both MIT. */" },
});
fs.readdirSync(out).forEach((f) => { const b = fs.readFileSync(path.join(out, f)); console.log(`${f} ${b.length} bytes, ${zlib.brotliCompressSync(b).length} brotli`); });
