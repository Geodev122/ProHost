---
name: claude-motion-design
description: Code-only motion graphics rendered through the browser, frame by frame. Uses the studio kit (marketing/studio/kit/) for kinetic type, a camera rig over a large canvas (push, focus, whip, pull-back, shake, parallax), adaptive motion blur on fast moves, sound effects placed exactly on motion cues, a layout lint, contact sheets and a loudness-normalised mix. Use to build or render Reels, Stories, feed videos, ads, animated carousels or stills in HTML/CSS/JS.
---

# Claude Motion Design: the HTML kit

A scene is one HTML page. `motion.js` makes it deterministic: `window.render(t)` sets every animated style for time
`t`, so the renderer can take any frame, average sub-frames for motion blur, and check layout at any moment.
Read `claude-motion` for taste before designing; this skill is the how.

## Files

| File | What it does |
|---|---|
| `marketing/studio/kit/motion.js` | the engine: tweens, presets, springs, text split, counters, camera, cues, lint hooks (`window.S`) |
| `marketing/studio/kit/grid.css` | **the default for stills**: the @prohost.app grid look (`.g-post/.g-cover/.g-story`, `.g-dark/.g-light`, logo, eyebrow, headline, rule, sub, CTA block, band, carousel counter/number/progress/ticks, RTL); see `instagram-grid` |
| `marketing/studio/kit/studio.css` | motion boards: brand tokens, Inter + Cairo, type scale (`t-hero` 132 … `t-small` 30), `.safe-v`, `.board`, `.card`, `.pill`, `.glow` |
| `marketing/studio/kit/render.js` | page → MP4 / ProRes / WebM, stills, contact sheet, cover, 3:4 grid crop, cue sheet, lint |
| `marketing/studio/kit/mix.js` | sound effects on the cues + voice + ducked music, two-pass loudness to -14 LUFS |
| `marketing/studio/kit/sfx.js` | procedural sound effects (whoosh swish riser pop click tick impact chime type sparkle) |
| `marketing/studio/kit/contact.js` | contact sheet of any video (checks finished files, including transparent ones) |
| `marketing/studio/kit/carousel.js` | carousel page → one PNG (or JPG) per slide, a contact sheet with lint boxes, the grid crop of slide 1, lint JSON |
| `marketing/studio/kit/covertest.js` | a cover or post in the profile grid, Reels tab, full screen with app chrome, or home feed (see `instagram-agent`) |
| `marketing/studio/templates/reel-9x16.html` | a complete 14 s Reel (EN, `?lang=ar` for Arabic) that uses every technique |
| `marketing/studio/templates/carousel-4x5.html` | a 6-slide carousel in the grid look (cover, 3 points, the fix, end card) with counter and progress bar, EN and `?lang=ar`, `?theme=light` |
| `marketing/studio/templates/cover-9x16.html` | Reel cover in the grid look, `?theme=dark|light&lang=ar` |
| `marketing/studio/templates/post-4x5.html` | single feed post in the grid look (export with `carousel.js --jpg`) |
| `marketing/studio/templates/story-9x16.html` | Story frame in the grid look with the sticker band kept free |
| `marketing/studio/kit/new.js` | project starter: copies the right templates into `projects/<date>-<slug>/` with paths fixed, plus brief and caption skeletons |
| `marketing/studio/kit/reframe.js` | real footage → 9:16 / 4:5 (crop, pad, blur), overlays at set times, -14 LUFS, cover frame (see `reel-from-footage`) |

## The loop

```bash
cd marketing/studio
mkdir -p projects/<p> && sed 's#\.\./kit/#../../kit/#g' templates/reel-9x16.html > projects/<p>/scene.html
node kit/render.js projects/<p>/scene.html --preview --lint            # stills + sheet + lint, no video: seconds
# Read projects/<p>/out/scene_sheet.png and scene_lint.json, fix, repeat
node kit/render.js projects/<p>/scene.html --lint --strict --blur auto  # final render with motion blur
node kit/mix.js projects/<p>/out/scene.mp4 [--voice v.wav --voice-at 0.2] [--music m.mp3]
node kit/contact.js projects/<p>/out/scene_mix.mp4 --safe vertical      # check the delivered file itself
```

For Arabic, render the same page with a query: `scene.html?lang=ar` (output names get the query, e.g. `scene-lang-ar`).
In a browser: `scene.html?play` plays the loop, `?t=3.2` freezes a frame, `&guides` draws the safe zone.

**Never deliver without reading the sheet and the lint.** Fix every error; justify or fix every warning.

## Carousels, covers and stills

```bash
cd marketing/studio
mkdir -p projects/<p> && sed 's#\.\./kit/#../../kit/#g; s#\.\./\.\./source/#../../../source/#g' templates/carousel-4x5.html > projects/<p>/carousel.html
# edit the copy block (C.en / C.ar) and add or remove <section class="slide"> elements
node kit/carousel.js projects/<p>/carousel.html                 # slides + sheet + grid crop + lint
node kit/carousel.js "projects/<p>/carousel.html?lang=ar"       # the Arabic version
node kit/covertest.js projects/<p>/out/carousel-01.png --caption "First line…" --grid ../live/post01.jpg,../live/post02.jpg
```

- Every slide is a `<section class="slide">` filling 1080×1350; `carousel.js` shows one at a time, calls `render(0)` and
  `__lint(0)`, and writes `<stem>-01.png … -NN.png` in posting order, `_sheet.png`, `_grid.png` (3:4 crop of slide 1)
  and `_lint.json`. `--jpg` writes JPEG 95, `--strict` exits 2 on lint errors.
- A Reel cover or a single post is a one-frame scene: `S.scene({ w: 1080, h: 1920, dur: 1, safe: "vertical" })`
  (cover: key words in the middle 1080×1440) or `h: 1350, safe: "feed"`, exported with `render.js --preview --stills 0`.
- Animated carousel slides (a short video per slide) are ordinary scenes at 1080×1350 rendered with `render.js`.

## render.js options

| Option | Use |
|---|---|
| `--preview` | stills + sheet + lint only (the design loop) |
| `--lint` / `--strict` | run the layout checks / exit 2 on errors (use for finals) |
| `--blur auto` | adaptive motion blur: sub-frames only where things move fast (≤ `--blur-px 6` px apart, max 32), averaged in premultiplied alpha; static frames cost one screenshot |
| `--shutter 180` | 180 = film look; 360 = maximum smear |
| `--alpha mov` / `--alpha webm` | transparent ProRes 4444 / VP9 (page background must be transparent) |
| `--stills auto` or `--stills 0,2.5,7` | which frames go on the sheet (auto = 8 evenly spaced) |
| `--fps`, `--dur`, `--from`, `--to`, `--size WxH` | override the scene's META, render part of it |
| `--crf 17`, `--png`, `--out`, `--name` | quality, PNG frames, output folder and name |

Outputs: `<stem>.mp4`, `_cover.png` (frame `META.cover`, else the last frame), `_grid.png` (3:4 profile-grid crop),
`_cues.json`, `_sheet.png`, `_tNN.NN.png`, `_lint.json`. MP4s are H.264, BT.709, TV range, yuv420p (plays everywhere).

## Writing a scene

```html
<link rel="stylesheet" href="../../kit/studio.css">
<script src="../../kit/motion.js"></script>
<div class="board navy"><div class="safe-v">
  <div id="hook" class="t-hero">Your office <em class="accent">is empty</em></div>
</div></div>
<script>
  S.scene({ w: 1080, h: 1920, dur: 8, fps: 30, safe: "vertical", cover: 2.0 });
  S.setup(() => {                                   // runs once after fonts load: measure and split here
    const words = S.split("#hook", { by: "words" });  // masks; Arabic is never split into letters
    const accent = words.filter((u) => u.querySelector(".accent"));
    S.in(words.filter((u) => !accent.includes(u)), -0.4, "mask", { stagger: 0.07 }); // negative start: frame 0 reads
    S.in(accent, 0.6, "mask", { ease: "spring.snappy", sfx: "pop" });               // the key words land last
    S.out("#hook", 6.9, "rise");
  });
</script>
```

Rules that keep frames correct:
- Animate only through the kit (no CSS animations, transitions, `Date.now()` or `Math.random()`; use `S.rand(n)`).
- Do layout-dependent work (split, camera focus) inside `S.setup`, which runs after fonts load.
- Never set `will-change` (text gets rasterised and blurs when scaled). Leave transforms 2D.
- Text that must survive any length goes in boxes with `text-wrap: balance` (already in `studio.css`).
- Keep important content inside the safe zone (`.safe-v` for 9:16 is already placed there and centred slightly high).

API reference: `references/api.md`.

## Camera rig (the anti-slideshow tool)

Put boards on a big world (`#world`, e.g. 2160×3840 = 2×2 boards of 1080×1920) and fly a camera over it instead of
cutting between slides:

```js
const cam = S.camera("#world", { x: 540, y: 960 });                 // start looking at board A's centre
cam.to(0, 3, { zoom: 1.05 }, { ease: "outSoft" });                   // slow push-in
cam.to(2.3, 0.62, { x: 1620, y: 960, zoom: 1 }, { ease: "whip", sfx: "whoosh" }); // whip to board B
cam.focus("#card2", 5.1, 0.9, { zoom: 1.12 });                       // fly to an element and frame it
cam.shake(6.4, 0.3, 10);                                             // impact only
cam.to(11, 1.2, { x: 1080, y: 1920, zoom: 0.44 });                   // pull back: the whole world at once
```

`data-depth="0.5"` on a world child gives parallax (moves at half the camera's speed). Whips need `--blur auto`.

## Sound

Pass `sfx` on any tween or camera move (`sfx: "whoosh"`, optional `sfxAt` absolute time, `sfxGain`, `sfxEach` for
every staggered unit), or call `S.cue(t, kind, gain)`. Each effect has a known "hit" point, and `mix.js` lines the
hit up with the cue time to the sample. Camera moves place their whoosh mid-move. `S.count(..., { ticks: 6 })` adds
ticks while a number runs. mix.js: effects under the voice, music ducked under the voice (sidechain), two-pass
loudnorm to -14 LUFS with a -1.5 dB true-peak ceiling; it prints the measured loudness. Effects alone are written to
`<stem>_sfx.wav` for editors. `--keep-audio` keeps a video's own sound (Remotion renders) and ducks music under it.

## Lint: what each issue means and the fix

| Issue | Meaning | Usual fix |
|---|---|---|
| `text-overlap` (error) | two text blocks overlap for ≥ 0.2 s | stagger the exit before the next entrance; move or resize one |
| `clipped-text` (error) | text cut by its box or a mask for ≥ 0.1 s | bigger box, shorter copy, `text-wrap: balance`; mask presets need padding (`.s-mask` has it) |
| `off-canvas` (error) | text partly outside the frame ≥ 0.3 s while visible | keep it in frame or move it fully out before showing it |
| `outside-safe-zone` (warn) | text under the platform's buttons/captions ≥ 0.4 s | move into the safe zone; zoomed-out text (scale < 0.75) is exempt |
| `small-text` (warn) | under 30 px (vertical) / 24 px (landscape) | bigger, or cut it: if it's not readable on a phone it isn't needed |
| `reading-time` (warn) | visible for less than 0.4 s + 0.25 s per word | hold longer or cut words; captions marked `data-caption` are exempt |

Mark decorative text that may break rules on purpose (e.g. a huge outlined number behind content) with `data-lint-ignore`.

## Lessons (from real renders)

- A whip with a few hard sub-frames looks like ghost copies; adaptive blur (`--blur auto`) gives a continuous smear.
- Content top-aligned in the safe zone looks top-heavy on phones: centre it, slightly above the middle (`.safe-v`).
- Mask entrances need `yp: 140` (not 100) or a sliver of the next line shows during the move.
- A push-in on a full board pushes edge text out of the safe zone; push less (≤ 1.05) or leave more margin.
- In Arabic a fraction like "4/7" renders as "7/4" unless it's its own `dir="ltr"` island; times too.
- Mixed Arabic/English phrases wrap badly in narrow boxes: shorten the copy or keep phrases together with `&nbsp;`.
- An element that changes state (empty day → booked) needs one owner of each property; two tracks writing the same
  label colour produce a double label. Use `S.custom` for compound state changes.
- Sizes below the floor (buttons in mock UIs) get flagged; make mock UI text at least 30 px in vertical video.

## Formats

`S.scene` sizes: 1080×1920 (`safe: "vertical"` for Reels and covers, `"story"` for Stories: 250 px free top and
bottom), 1080×1350 (`"feed"` for carousels and posts), 1920×1080 (`"landscape"`, other platforms). A still (slide,
cover, post) is a scene with `dur: 1` and no tweens. `render.js` also writes `_grid.png`, the 3:4 profile-grid crop of
the cover frame, for every render.
