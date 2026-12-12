# motion.js API (`window.S`)

Times are seconds. `sel` is a CSS selector, an element, or a list (e.g. what `S.split` returns).

## Scene
- `S.scene({ w, h, dur, fps, safe, bg, lang, dir, cover, minFont })`: size, length, safe zone
  (`vertical` | `story` | `feed` | `landscape`), page background, `lang`/`dir` on `<html>`, cover frame time,
  minimum font size for the lint.
- `S.setup(fn)`: runs once before the first frame, after fonts load. Split text and measure layout here.
- `S.META`: the scene settings (render.js reads them).

## Tweens
- `S.to(sel, start, dur, props, opts)` (alias `S.tween`): props `{ channel: to }` or `{ channel: [from, to] }`.
  A missing `from` continues from wherever that channel is at `start` (continuity), so chained moves never jump.
  `dur: null` uses the ease's own length (springs settle on their own time).
- `S.from(sel, start, dur, props, opts)`: animate from the given values to the element's natural state.
- `S.set(sel, t, props)`: jump to values at `t`.
- Channels: `x`, `y` (px), `xp`, `yp` (% of own size), `scale`, `sx`, `sy`, `rotate`, `skew` (deg), `opacity`,
  `blur` (px), `bright` (1 = normal), `wipe` (0 → 1 reveal; direction `opts.dir`: `left` `right` `up` `down`
  `center` `start` `end`). The element's own CSS transform stays underneath the animated one.
- `opts`: `ease` (name, function, `"spring"`, `"spring.snappy"`, or `{ stiffness, damping, mass }`), `stagger`
  (s between units), `staggerFrom` (`start` | `end` | `center` | `random`), `dir` (wipe), `sfx`, `sfxAt`
  (absolute time), `sfxGain`, `sfxEach`.

## Presets
- `S.in(sel, start, preset, opts)`: `rise` `drop` `pop` `zoom` `blur` (focus pull) `slideStart` `slideEnd` (follow
  the text direction) `mask` (for split units) `wipe` `fade` `flip`. Default 0.6 s with `out` (`pop` uses `back`).
  `opts.amount` scales the distance, `opts.dur` overrides the length.
- `S.out(sel, start, preset, opts)`: the same names (no `flip`). Default 0.35 s with `in`.

## Text
- `S.split(sel, { by: "words" | "chars" | "lines", mask: true })` → units (`.s-u`) inside masks (`.s-mask`).
  Inline elements (`<em class="accent">`) stay one unit. Arabic and Hebrew always split by words.

## Numbers
- `S.count(sel, start, dur, { from, to, decimals, prefix, suffix, ease, digits: "latn" | "arab", group, ticks })`.

## Free-form
- `S.custom(sel, start, dur, fn(eased, raw, el, i), { ease, stagger })`: anything the channels can't express
  (colours, SVG paths, text swaps, compound state changes).
- `S.loop(fn(t))`: called every frame (ambient drifts, tickers). Must depend only on `t`.

## Camera
- `const cam = S.camera("#world", { x, y, zoom })` → `cam.to(start, dur, { x, y, zoom, rotate }, opts)`,
  `cam.focus(sel, start, dur, { zoom, dx, dy, rotate, ease, sfx })`, `cam.cut(t, { x, y, zoom })`,
  `cam.shake(start, dur, amp, freq)`. `x, y` is the world point at the frame's centre. `data-depth` children parallax.

## Sound cues
- `S.cue(t, kind, gain)`: kinds `whoosh` `swish` `riser` `pop` `click` `tick` `impact` `chime` `type` `sparkle`.
  `window.CUES` is what render.js saves as `<stem>_cues.json`.

## Helpers
- `S.ease.{linear, out, outSoft, in, inOut, whip, back, anticipate}`, `S.cubicBezier(x1, y1, x2, y2)`,
  `S.spring({ stiffness, damping, mass })` (has `.duration`), `S.springs.{gentle, snappy, bouncy, heavy}`,
  `S.rand(n)` (deterministic 0–1), `S.lerp(a, b, k)`.

## Hooks used by render.js
`window.render(t)`, `window.__motion(t, dt)` (largest on-screen movement in px, drives adaptive blur),
`window.__lint()` (text boxes and issues at the current frame). Attributes: `data-lint-ignore` (skip),
`data-caption` (spoken captions: no reading-time check), `data-depth` (parallax).
