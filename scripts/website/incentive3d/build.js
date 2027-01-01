// scene.js + three.js -> public/incentive3d.js (one minified module). Run after changing scene.js: npm ci && npm run build
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
const out = path.join(__dirname, "..", "..", "..", "public", "incentive3d.js");
require("esbuild").buildSync({
  entryPoints: [path.join(__dirname, "scene.js")], outfile: out, bundle: true, minify: true, format: "esm", target: "es2020", legalComments: "none", nodePaths: [path.join(__dirname, "node_modules")],
  banner: { js: "/* Built from scripts/website/incentive3d/scene.js; do not edit. Contains three.js (c) 2010-2026 three.js authors and meshoptimizer's decoder (c) 2016-2026 Arseny Kapoulkine, both MIT. */" },
});
const b = fs.readFileSync(out);
console.log(`incentive3d.js ${b.length} bytes, ${zlib.gzipSync(b).length} gzipped, ${zlib.brotliCompressSync(b).length} brotli`);
