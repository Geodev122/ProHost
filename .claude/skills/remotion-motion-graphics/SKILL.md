---
name: remotion-motion-graphics
description: Ready-made motion graphic elements with a transparent background (section titles, comparison cards, animated numbers, lower thirds, and new ones built the same way) rendered as ProRes 4444, WebM with alpha or PNG sequences, to drop over Reel footage in any editor (CapCut, Edits, Premiere, Final Cut, DaVinci Resolve, web). Instagram Reel size (1080×1920) by default, 4:5 feed and 16:9 on request, English or Arabic from props. Use when the user wants overlays, titles, callouts or animated stats for their own edit.
---

# Remotion motion graphics: transparent overlays

The overlays live in `marketing/studio/remotion/src/overlays/` and render with no background, so they sit on top of
any footage: typically a Reel the user filmed on their phone. Each takes its text from props, scales to any frame size and mirrors for Arabic. Taste rules:
`claude-motion`; project setup and the review loop: `claude-remotion`.

## The library

| Composition | Props | Default | Motion |
|---|---|---|---|
| `SectionTitle` | `number`, `kicker`, `title`, `lang` | 1080×1920, 4 s | plate wipes open from the reading-start side, accent bar grows, number pops, kicker fades in, title rises word by word; wipes away |
| `ComparisonCard` | `title?`, `left {label, items[]}`, `right {label, items[]}`, `lang` | 1080×1920, 6 s | two cards rise, rows reveal in pairs (✕ muted, ✓ highlighted), the winner lifts with a chime |
| `AnimatedCounter` | `to`, `from?`, `decimals?`, `prefix?`, `suffix?`, `label`, `lang`, `digits? ("latn" or "arab")` | 1080×1920, 4 s | counts fast then settles, lands with a pop, label follows; numbers stay left-to-right in Arabic |
| `LowerThird` | `name`, `role`, `lang` | 1080×1920, 5 s | accent block grows, name plate wipes open from the start side, role follows; reverses out |

Each one plays its own sound effects (ticks, pops, swishes, chimes) placed on the motion. They are rendered into the
`.mov` and `.webm` audio; mute the track in the editor if you score it yourself.

## Render recipes (verified)

```bash
cd marketing/studio/remotion
# ProRes 4444 with alpha: Premiere Pro, Final Cut Pro, DaVinci Resolve, After Effects
npx remotion render SectionTitle out/section.mov --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png
# WebM VP9 with alpha: web pages, browsers, editors that read WebM alpha
npx remotion render ComparisonCard out/comparison.webm --codec=vp9 --pixel-format=yuva420p --image-format=png
# PNG sequence with alpha: works everywhere (import as an image sequence)
npx remotion render LowerThird out/lowerthird --sequence --image-format=png
```

`--image-format=png` is required for transparency (the project default is JPEG, which has no alpha).

Change the text, the size or the language from the command line, no code needed:

```bash
npx remotion render AnimatedCounter out/counter.mov --codec=prores --prores-profile=4444 \
  --pixel-format=yuva444p10le --image-format=png \
  --props='{"to":12,"suffix":"h","label":"booked this week","lang":"en"}'
npx remotion render ComparisonCard out/comparison-ar-4x5.webm --codec=vp9 --pixel-format=yuva420p --image-format=png \
  --width=1080 --height=1350 --props=../projects/<p>/comparison-ar.json      # 4:5 feed video
```

Layouts read the frame size (`useLayout()`): 9:16 (`reel`) keeps everything out of Instagram's buttons on the right
and the caption at the bottom (safe zone top 250, bottom 450, left 70, right 150); 4:5 (`feed`, 1080×1350) uses the
feed margins; 16:9 (`landscape`) moves titles and lower thirds to the bottom-start corner. Verified at 1080×1920 and
1080×1350 in both languages. For a batch (one overlay per section, per stat), write one props file per item and loop
over them in the shell.

**Using them in a phone editor:** CapCut and Instagram's Edits app take a transparent overlay as a layer (add it as an
overlay, not as a main clip); if an editor shows black where it should be transparent, use the PNG sequence or the
WebM. Place the overlay over the full frame: its position is already designed for the Reel safe zone.

## QA before delivery

```bash
node ../kit/contact.js out/section.mov --n 8 --safe vertical      # transparent files show on a checkerboard
node ../kit/contact.js out/comparison-ar-4x5.webm --n 8 --safe feed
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
   `aspect` (`reel` / `feed` / `landscape`), `safe` (the safe-zone margins in output pixels), `fps`, `dur`;
   `wipeOpen` / `wipeClose` give direction-aware clip-paths; `toDigits` converts to Arabic digits).
2. Never set a background on the root `AbsoluteFill`; the graphic carries its own plate, border or shadow.
3. Size everything as `value * s`; place by `safe.left/right/top/bottom` (plus a little air), never fixed pixels; check
   it at 1080×1920 and 1080×1350.
4. Entrance 0.4–0.8 s on springs, hold, exit shorter than the entrance and finished one frame before the end.
5. Sounds with `<Sfx at kind volume>` on the landings, quieter than a voice would be (0.4–0.7).
6. Register it in `src/Root.tsx` with typed `defaultProps`, run `npm run check`, render with a transparent recipe and QA.

Ideas that fit the same system: progress or timeline bar, callout arrow with label, quote card, checklist that ticks,
before/after slider, map pin drop, price-free feature list, step counter ("Step 2 of 4"), end card with a logo, "Save this" / "Send this to…" prompt, poll-style question card.
No overlay shows prices or offers unless they come from `functions/src/billing/offerClaims.ts`; no synthetic people.
