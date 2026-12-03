---
name: remotion-motion-graphics
description: Ready-made motion graphic elements with a transparent background (chapter titles, comparison cards, animated numbers, lower thirds, and new ones built the same way) rendered as ProRes 4444, WebM with alpha or PNG sequences, to drop over footage in any editor (Premiere, Final Cut, DaVinci Resolve, CapCut, web). Any size (16:9, 9:16, 4:5) and English or Arabic from props. Use when the user wants overlays, titles, callouts or animated stats for their own edit.
---

# Remotion motion graphics: transparent overlays

The overlays live in `marketing/studio/remotion/src/overlays/` and render with no background, so they sit on top of
any footage. Each takes its text from props, scales to any frame size and mirrors for Arabic. Taste rules:
`claude-motion`; project setup and the review loop: `claude-remotion`.

## The library

| Composition | Props | Default | Motion |
|---|---|---|---|
| `ChapterTitle` | `number`, `kicker`, `title`, `lang` | 1920×1080, 4 s | plate wipes open from the reading-start side, accent bar grows, number pops, kicker fades in, title rises word by word; wipes away |
| `ComparisonCard` | `title?`, `left {label, items[]}`, `right {label, items[]}`, `lang` | 1920×1080, 6 s | two cards rise, rows reveal in pairs (✕ muted, ✓ highlighted), the winner lifts with a chime |
| `AnimatedCounter` | `to`, `from?`, `decimals?`, `prefix?`, `suffix?`, `label`, `lang`, `digits? ("latn" or "arab")` | 1920×1080, 4 s | counts fast then settles, lands with a pop, label follows; numbers stay left-to-right in Arabic |
| `LowerThird` | `name`, `role`, `lang` | 1920×1080, 5 s | accent block grows, name plate wipes open from the start side, role follows; reverses out |

Each one plays its own sound effects (ticks, pops, swishes, chimes) placed on the motion. They are rendered into the
`.mov` and `.webm` audio; mute the track in the editor if you score it yourself.

## Render recipes (verified)

```bash
cd marketing/studio/remotion
# ProRes 4444 with alpha: Premiere Pro, Final Cut Pro, DaVinci Resolve, After Effects
npx remotion render ChapterTitle out/chapter.mov --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png
# WebM VP9 with alpha: web pages, browsers, editors that read WebM alpha
npx remotion render ComparisonCard out/comparison.webm --codec=vp9 --pixel-format=yuva420p --image-format=png
# PNG sequence with alpha: works everywhere (import as an image sequence)
npx remotion render LowerThird out/lowerthird --sequence --image-format=png
```

`--image-format=png` is required for transparency (the project default is JPEG, which has no alpha).

Change the text, the size or the language from the command line, no code needed:

```bash
npx remotion render AnimatedCounter out/counter-9x16.mov --codec=prores --prores-profile=4444 \
  --pixel-format=yuva444p10le --image-format=png --width=1080 --height=1920 \
  --props='{"to":12,"suffix":"h","label":"booked this week","lang":"en"}'
npx remotion render ComparisonCard out/comparison-ar.webm --codec=vp9 --pixel-format=yuva420p --image-format=png \
  --width=1080 --height=1920 --props=../projects/<p>/comparison-ar.json
```

Layouts read the frame size (`useLayout()`): a portrait frame stacks cards and moves elements into the vertical safe
zone; any other size scales from the 1920×1080 design. For a batch (one overlay per chapter, per stat), write one
props file per item and loop over them in the shell.

## QA before delivery

```bash
node ../kit/contact.js out/chapter.mov --n 8 --safe landscape     # transparent files show on a checkerboard
node ../kit/contact.js out/counter-9x16.mov --n 8 --safe vertical
```

Read the sheet and check:
- The background is really transparent (checkerboard visible everywhere except the graphic; no black box). VP9
  alpha needs the `libvpx-vp9` decoder, which `contact.js` picks automatically.
- It reads on any footage: on light and dark the text keeps its own plate or a shadow (never white text on nothing).
- Text fits at the longest likely value (long names, big numbers, Arabic), inside the safe zone for the frame's format.
- It enters and leaves cleanly: no frame where it is half-cut by a wipe at the first or last frame.
- Arabic: wipes and slides start from the right, numbers stay left-to-right, letters never split.

Tell the user which file to use where: `.mov` for desktop editors, `.webm` for web and some mobile editors, the PNG
folder when an editor shows black where it should be transparent.

## Building a new overlay

1. Copy the nearest overlay in `src/overlays/` (they share `common.ts`: `useLayout()` gives scale `s`, `portrait`,
   `fps`, `dur`; `wipeOpen` / `wipeClose` give direction-aware clip-paths; `toDigits` converts to Arabic digits).
2. Never set a background on the root `AbsoluteFill`; the graphic carries its own plate, border or shadow.
3. Size everything as `value * s`; place by safe-zone margins (`portrait ? 110/150/250/450 : 96/54`), never fixed pixels.
4. Entrance 0.4–0.8 s on springs, hold, exit shorter than the entrance and finished one frame before the end.
5. Sounds with `<Sfx at kind volume>` on the landings, quieter than a voice would be (0.4–0.7).
6. Register it in `src/Root.tsx` with typed `defaultProps`, run `npm run check`, render with a transparent recipe and QA.

Ideas that fit the same system: progress or timeline bar, callout arrow with label, quote card, checklist that ticks,
before/after slider, map pin drop, price-free feature list, step counter ("Step 2 of 4"), end card with a logo.
No overlay shows prices or offers unless they come from `functions/src/billing/offerClaims.ts`; no synthetic people.
