# The website's 3D (pro-host.tech/ and /ar)

Everything drawn on the home page is a real 3D model made in Blender: the building and its rooms, the phone, the small models beside the steps, features and
contact cards, the map pin, and the incentive section's scene. Photos of rooms, the two stores' own badges, and the signs on buttons stay what they are.

What a visitor gets: each model's picture at once (drawn by the same code, so nothing jumps), then the live 3D over it as soon as the page is laid out, with no
tap and no scroll. It stays a picture with: motion switched off, data saver, a 2G connection, under 2 GB of memory, no WebGL 2, no graphics chip, or when it runs
slower than about 15 frames a second even after lowering its own quality. That check is `fits()` in `public/home.js`.

| File | What it is |
|---|---|
| `models/building.py` | The building, its furniture and the square. Each floor's light is worked out in Blender and kept in a picture, so a phone only shows it |
| `models/icons.py` | The 15 small models; their colours are on their points, one material for all |
| `models/models.py`, `lib.py`, `tex.py` | The incentive scene's models and the phone. `lib.py` is shared by all three |
| `pack.js` | Their output -> `public/img/3d/` and `public/img/incentive/` (small compressed models, WebP pictures) |
| `site.js` | The home page's scenes: one renderer paints the building, the phone and the small models, only those in view. Drag, taps, the tour of the rooms |
| `incentive.js` | The incentive section's scene |
| `studio.js` | The light and model reader that both share |
| `build.js` | The scenes + three.js -> `public/3d/` (two small modules and the part they share) |
| `screens.html` | The app's screens on the phone and in the films, in both languages, as the app looks now, with example rooms. Change it when the app's look changes |
| `still.js` | Draws every still picture, and `places.json`: where the rooms' names stand on the building's picture |
| `film.js` | The home page's two films, in both languages -> `public/media/{owners,pros}-{en,ar}.mp4` and their first pictures. No prices, offers or dates in them |

Blender side: `pip install bpy numpy opencv-python-headless pillow fonttools brotli` (Python 3.13) and, for `tex.py`, `@fontsource/cairo`. In `models/`:
`LOGO_DIR=<folder of the full-size logo>/ python3 tex.py && python3 models.py`, `SPP=160 python3 building.py` (about 10 minutes on 4 cores), `python3 icons.py`.

After a change: `npm i && npm run models && npm run build && node still.js`, bump `V` in `../home.js` (and in `../home-top.js` for the incentive scene), run
`node ../build-seo-pages.js`, then `node ../check-home3d.js` and `node ../check-home-top.js`. `still.js`, `film.js` and the checks need Playwright's Chromium;
the films' check needs Chrome itself.

The incentive section on and off: `node scripts/website/home-top.js incentive on|off`. The building does not depend on it.

The ProHost character: `incentive.js` keeps an empty place for him (`character`, in front of block 1 on the outer side). Once the owner has approved
one: add his model there, and his square picture to the quick button with `node scripts/website/home-top.js quickCharacter /img/incentive/character.webp`.
