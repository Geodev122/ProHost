# The incentive section's 3D (pro-host.tech/ and /ar)

What a visitor gets: a still picture at once (50 KB), then, after the page has loaded and only where the phone runs it well, the live scene over it.
The scene is three.js (`/incentive3d.js`, one built file) with our own models (`/img/incentive/models.glb`).

| File | What it is |
|---|---|
| `models/models.py`, `lib.py`, `tex.py` | The models and the pictures on them, made in Blender (`pip install bpy`; also numpy, opencv-python-headless, pillow, fonttools, brotli, and `@fontsource/cairo`). `LOGO_DIR=<folder of the full-size logo>/ python3 tex.py && python3 models.py`, run in `models/` |
| `pack.js` | Their output -> `public/img/incentive/` |
| `scene.js` | The scene: placing, materials, light, movement, drag, taps. Edit this one |
| `build.js` | `scene.js` + three.js -> `public/incentive3d.js` |
| `still.js` | Draws the first frame for the still pictures (needs Playwright's Chromium) |

After a change: `npm i && npm run models && npm run build && node still.js`, bump `V` in `../home-top.js`, run `node ../home-top.js`, then
`node ../check-home-top.js` and `node ../check-home3d.js`.

On and off: `node scripts/website/home-top.js incentive on|off`. See the top of that file.

The ProHost character: `scene.js` keeps an empty place for him (`character`, in front of block 1 on the outer side). Once the owner has approved
one: add his model there, and his square picture to the quick button with `node scripts/website/home-top.js quickCharacter /img/incentive/character.webp`.

It stays a picture with: reduced motion, data saver, a 2G/3G connection, under 3 GB of memory or 4 cores, no WebGL 2, or when it runs slower than
about 16 frames a second even after lowering its own quality.
