---
name: content-studio
description: Start here for any social video or content job (Reel, Short, TikTok, YouTube video, explainer, carousel, caption, motion graphic, overlay). Routes the job through the studio pipeline (research → hook → script and shot list → motion → render → self-review → mix → delivery), sets the project folder and the guardrails. Use when asked to make, plan, write, animate or render content, for ProHost or for the user's own channel.
---

# Content studio: the pipeline

One job goes through up to eight specialist skills. Most jobs need only some of them; pick the entry point, then
follow the arrows. Each skill hands the next one a file, never a vague idea.

| Step | Skill | Hands over |
|---|---|---|
| 1. What should we make? | `claude-youtube` (research, competitors, demand, structure) | `research.md`: the angle, 3–5 ideas ranked by demand, the structure |
| 2. Will anyone stop for it? | `youtube-agent` (hook lab, title + thumbnail as one unit, voice check) | `hooks.md`: the winning hook, title, thumbnail brief, scores |
| 3. What exactly is said and shown? | `youtube-script-writer` (visual AV script) | `script.md` + `shots.json` (every line → on-screen text, visual, motion, SFX) |
| (any time) raw notes → content | `content-os` (notes → posts, threads, captions, scripts; no filler, same tone) | the formatted pieces |
| 4. How should it move? | `claude-motion` (taste: curves, stagger, focus, timing) | motion notes in `shots.json` |
| 5a. Build it in HTML | `claude-motion-design` (`marketing/studio/kit/`: camera, blur, SFX sync, lint) | `scene.html` → `out/*.mp4` |
| 5b. Build it in Remotion | `claude-remotion` (springs, voice-synced captions, render → inspect → fix loop) | composition + props → `out/*.mp4` |
| 5c. Overlays for an editor | `remotion-motion-graphics` (transparent chapter titles, comparison cards, counters, lower thirds) | `out/*.mov` / `*.webm` with alpha |

Choose 5a or 5b, not both:
- **5a, HTML kit**: short, designed pieces (Reels, Stories, feed posts, ads). It has a camera rig over a big canvas,
  adaptive motion blur on fast moves, a layout lint and a sound cue sheet built in. Fastest path for 6–30 s.
- **5b, Remotion**: anything driven by a voice track or longer than about 30 s (explainers, YouTube segments),
  data-driven batches (one composition, many props), and every overlay the user will drop into an editor.

## Start of every job

1. **Read the voice file** before writing a single line: `marketing/studio/voice/<name>.md`. ProHost work uses
   `voice/prohost.md`; the user's own channel uses their file (copy `voice/TEMPLATE.md` if it doesn't exist and ask
   them to fill the five questions at the top; until then, ask for 2–3 pieces they wrote and read those).
2. **Write the brief** in `marketing/studio/projects/<YYYY-MM-DD>-<slug>/brief.md`, keeping it to about 10 lines:
   platform and format, audience (one person, not a demographic), the one thing they should feel or do, the
   language(s), the length, the deadline, and what already exists (footage, voice, screenshots).
3. If the brief is missing something that changes the result (platform, language, length), ask once, all at once.
   Otherwise choose sensible defaults and say what you chose.

## Project folder

```
marketing/studio/projects/2026-12-03-empty-office/
  brief.md        research.md     hooks.md        script.md      shots.json
  scene.html      (HTML kit, or)  props.json      (Remotion props)
  out/            renders, stills, contact sheets, lint, cue sheets, mixes   ← gitignored
```

Commit the sources (brief, research, hooks, script, shots, scene or props). Never commit renders or audio mixes:
deliver them with SendUserFile, and put finished ProHost media where `marketing/README.md` says.

## Formats (pixels, safe zone, length)

| Format | Canvas | Safe zone (keep text inside) | Typical length |
|---|---|---|---|
| Reel / Short / TikTok | 1080×1920 | top 250, bottom 450, left 70, right 150 (platform buttons) | 7–30 s (hook in the first 1.5 s) |
| Story | 1080×1920 | top 220, bottom 300, sides 60 | 5–15 s per card |
| Feed post (video or still) | 1080×1350 | 60 top/bottom, 70 sides (the grid crops to 3:4) | 6–20 s |
| YouTube / landscape | 1920×1080 | 54 top/bottom, 96 sides (90 % title-safe) | any |

## The quality bar (every deliverable)

- **Frame 0 already reads.** No black first frame, no empty canvas; the thumbnail and a muted autoplay must both work.
- **Something new every 1.5–3 s** (a word, a cut, a camera move, a number), but **one focal point at a time**.
- **Self-review is not optional.** After every render: open the contact sheet and the lint report, look at the
  stills yourself, fix every overlap, clipped word, off-safe-zone element or unreadable line, render again. Only
  then deliver, and say what you checked (lint counts, loudness).
- **Sound is designed, not added**: every effect sits on a motion cue; voice beats music; -14 LUFS, true peak ≤ -1.5 dB.
- **Both languages are designed, not translated**: Arabic is checked as its own layout (RTL, no split letters, numbers
  in left-to-right islands, shorter lines).

## Guardrails (ProHost and general)

- No AI presenter, no synthetic people, no first-person testimonial by an invented character, nothing that makes
  generated media pass as real (`docs/claude/agent.md`, `docs/GEMINI_USE.md`). Narration over motion graphics is fine;
  real people appear only with their consent and their real words.
- ProHost offers, prices and promo codes come only from `functions/src/billing/offerClaims.ts`; never a retired claim
  (that file's `RETIRED_CLAIMS`). When in doubt, show no price.
- Brand: steel blue `#2B5A8C` (never `#246BEE`), orange `#F25F4C`, navy `#1C2A40`, Inter + Cairo (bundled in
  `marketing/social/assets/fonts/`). Logo files: `marketing/source/assets/` (the wordmark is for light backgrounds only).
- Music and sound: the procedural effects in `kit/sfx.js` are ours. Any music must be licensed for the platform;
  write its source in the project's `brief.md`.
- Publishing to ProHost's Instagram goes only through Maintenance `igpublish`; this studio makes files, it never posts.
- Secrets (API keys, tokens) are never printed, logged, committed or put in a brief.

## Tools in this environment

- Node 22, ffmpeg/ffprobe, and Chromium with Playwright are already installed in cloud sessions. On another machine:
  Node 18+, ffmpeg, and `npm i -g playwright && npx playwright install chromium`.
- YouTube itself may be blocked by the network. Research then goes through the WebSearch tool or the `web-fetch` agent
  (see `claude-youtube`). Paid media tools (creative-claw, Picsart, Orshot) are used only when the user asks or agrees to the cost.
