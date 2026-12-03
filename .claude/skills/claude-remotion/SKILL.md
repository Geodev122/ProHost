---
name: claude-remotion
description: Builds and renders videos in Remotion (React) with natural spring physics, text and captions synced to the voice, and a mandatory self-review loop - render, extract frames, look at them, fix overlaps and clipped or badly timed text, render again - before anything is delivered. Use for voice-led Instagram Reels and explainers, data-driven batches of Reels, or any request that names Remotion.
---

# Claude Remotion

The project is `marketing/studio/remotion/` (Remotion 4, React 19, TypeScript). It shares the brand, the easing
curves and the sound effects with the HTML kit, so both renderers move and sound alike. Read `claude-motion` for
taste first.

## Setup (once per machine)

```bash
cd marketing/studio/remotion
npm install          # also writes the procedural sound effects to public/sfx/ (postinstall)
npm run check        # TypeScript must pass before any render
npx remotion studio  # optional: live preview in the browser
```

Cloud sessions use the Chromium already installed (see `remotion.config.ts`; override with `REMOTION_BROWSER`).
Elsewhere Remotion downloads its own browser. Licence: Remotion is free for individuals and small companies (up to 3
people at the time of writing) and needs a paid company licence above that. Check remotion.dev/license before
commercial use.

## What's in the project

| File | What |
|---|---|
| `src/Root.tsx` | compositions: `Explainer`, `ExplainerAr` (1080×1920, length from the beats), overlays (see `remotion-motion-graphics`) |
| `src/Explainer.tsx` | voice-led listicle: animated background, progress bar ("2 of 3"), beats (outlined number, kinetic headline, sub line, logo end card), captions, voice, sound effects on every beat |
| `src/lib/brand.ts` | colours, fonts (`@remotion/fonts`, Inter + Cairo from `public/fonts`), `dir()`, Arabic-safe `tracking()` / `leading()`, `SAFE` |
| `src/lib/motion.ts` | `EASE` (the kit's curves), `SPRING` presets, `springAt()`, `tween()`, `exitAt()` |
| `src/lib/MaskText.tsx` | words rising out of masks on springs, accent words, `pulseAt` (key words land in colour), RTL-safe |
| `src/lib/Captions.tsx` | voice-synced captions: `paginate()` (no page crosses a sentence or a pause; words spread evenly), active word in orange |
| `src/lib/captions.ts` | `estimateCaptions()` for designing before the voice exists |
| `src/lib/Sfx.tsx` | `<Sfx at={s} kind="whoosh" volume={0.6} />`: the effect's hit lands exactly on `at` |

## Render

```bash
# from a shot list written by instagram-script-writer (extra fields are ignored)
npx remotion render Explainer ../projects/<p>/out/video.mp4 --props=../projects/<p>/shots.json
# Arabic demo, or any composition with inline props
npx remotion render ExplainerAr ../projects/<p>/out/video-ar.mp4
npx remotion render Explainer out/x.mp4 --props='{"lang":"en","beats":[...]}'
# one frame (fast checks while designing)
npx remotion still Explainer out/f.png --frame=45 --props=../projects/<p>/shots.json
```

MP4 is H.264; add `--crf 18` for higher quality uploads. The composition length comes from the beats
(`calculateMetadata`), so changing the script never needs a code change.

Loudness and music (the render already carries its voice and effects; `--keep-audio` keeps them, ducks any music
under them and normalises to -14 LUFS, true peak ≤ -1.5 dB):

```bash
node ../kit/mix.js ../projects/<p>/out/video.mp4 --keep-audio --no-sfx [--music licensed.mp3 --music-db -18]
```

## Physical motion

- Everything that arrives uses a spring (`springAt(frame, fps, startSec, SPRING.x)`): `snappy` for words,
  `gentle` for panels, `bouncy` only for small things like numbers and the logo, `heavy` for big cards.
- Exits use `exitAt()` (an `in` curve, shorter than the entrance). Moves on screen use `tween(..., EASE.inOut)`.
- Stagger with time offsets (`start + i * 0.07`), never by delaying whole Sequences.
- Every value is a function of the frame. No `Math.random()` (use `random(seed)` from `remotion`), no CSS
  animations, no `useEffect` timers: anything else renders differently from the preview.

## Text synced with the voice

1. **Real word timings first.** Transcribe the actual voice (creative-claw `transcribe` or Picsart
   `media_transcribe`, with the user's go-ahead for any cost; or the TTS provider's timings) and convert to
   `Caption[]` from `@remotion/captions` (`text` with a leading space for every word but the first, `startMs`,
   `endMs`). Pass it as `captions`, and the voice file (in `public/`) as `voice`.
2. **Until then**, captions are estimated from each beat's `say` over its `start`–`end` (`estimateCaptions`), so the
   layout can be designed now and the timings swapped in later without touching it.
3. **Beat timings follow the voice**: put each beat's `start`/`end` on the line timings; headline entrances start a
   few frames before the word is spoken, never after.
4. Captions: at most 4 words and 22 characters a page, one line, never across a sentence end or a pause, held until
   the next page when the gap is short, inside the safe zone (bottom 470 px, clear of the right-hand buttons).

## The self-review loop (mandatory)

Never send a render you haven't looked at. After **every** render:

```bash
node ../kit/contact.js ../projects/<p>/out/video.mp4 --n 8 --safe vertical          # overview
node ../kit/contact.js ../projects/<p>/out/video.mp4 --every 0.5 --safe vertical    # dense pass before delivery
node ../kit/contact.js ../projects/<p>/out/video.mp4 --at 0,0.4,3.1,6.7             # exact moments: cuts, landings
```

Read the sheet image, then check, frame by frame:
- **Frame 0 reads** on its own (it's the muted autoplay and often the cover). The opening beat uses a negative start
  and `pulseAt`, so the hook is already there and its key word lands at 0.3 s.
- **No overlaps**: headline vs. sub vs. captions vs. progress bar; nothing under the platform's buttons (the dashed
  safe zone on the sheet).
- **No clipped or orphaned text**: masks cutting descenders or Arabic marks, a lonely word on a line or a caption page.
- **Timing**: each headline is fully readable before it leaves (0.4 s + 0.25 s per word); captions match the words
  being said; no page shows words from the next sentence.
- **Arabic**: right-to-left order, numbers and Latin words in the right place, the accent on the right word, letters
  joined (never split), nothing smaller than the English.
- **Composition**: one focal point, content centred slightly above the middle, not top-heavy.

Fix in code, render again, check again. Repeat until a full pass finds nothing, then deliver and say what you
checked. Lessons from this loop are in the "Lessons" list below; add new ones there.

## Lessons

- Frame 0 was empty because the first headline animated in from nothing: the opening beat now starts in place and
  only its accent words land (`pulseAt`).
- Beats anchored near the top left a dead band above the captions: the beat block is centred between the progress
  bar and the captions.
- `createTikTokStyleCaptions` groups words across sentence ends ("…office empty. One:"). Use `paginate()` instead.
- Fixed-size pages leave orphans (4 + 4 + 1): pages split each sentence evenly.
- At 66 px, 26 characters don't fit one line in an 820 px box; captions cap at 22 and balance any second line.
- Cairo looks smaller than Inter at the same size: Arabic sub lines are a step bigger.

## New compositions

Add a component under `src/`, register it in `src/Root.tsx` with `defaultProps` (typed with `satisfies`) and, if
its length depends on props, a `calculateMetadata`. Use `brand.ts` tokens and fonts, `motion.ts` curves and
`<Sfx>`; keep the content inside `SAFE`. Run `npm run check`, render, then do the self-review loop.
