---
name: content-studio
description: Start here for any Instagram or social content job (Reel, carousel, Story, feed post, cover, caption, explainer, motion graphic, overlay). Routes the job through the studio pipeline (research → hook and cover → script or slides → motion → render → self-review → mix → caption → delivery), sets the project folder, the formats and the guardrails. Use when asked to make, plan, write, animate or render content, for ProHost or for the user's own account.
---

# Content studio: the pipeline

Instagram first: Reels, carousels, Stories and feed posts. One job goes through up to fourteen specialist skills; most
jobs need only some of them. Pick the entry point, then follow the arrows. Each skill hands the next one a file, never
a vague idea. The step-by-step guide for people is `marketing/studio/HOW_TO_USE.md`; everything the studio can and
can't do, with example requests, is in `marketing/studio/CAPABILITIES.md`.

**Default look: the @prohost.app grid** (`instagram-grid`, `kit/grid.css`). Every cover, post, carousel and Story still
starts from a grid template and alternates navy/paper with the newest live tile, unless the owner asks otherwise.

| Step | Skill | Hands over |
|---|---|---|
| 1. What should we post? | `claude-instagram` (demand, competitor outliers, own Insights, format choice, structure, calendar) | `research.md`: ranked ideas with their format, the structure |
| 2. Will anyone stop for it? | `instagram-agent` (hook lab, cover + caption first line as one unit, caption, hashtags, alt text, voice check) | `hooks.md`, `caption.md`, the covertest PNG |
| 3. What exactly is said and shown? | `instagram-script-writer` (Reel AV script, carousel slides, Story frames) | `script.md` + `shots.json`, or `slides.md`, or `story.md` |
| (any time) raw notes → content | `content-os` (notes → Reel scripts, carousels, captions, Stories; no filler, same tone) | the formatted pieces |
| 4. How should it move? | `claude-motion` (taste: curves, stagger, focus, timing) | motion notes in `shots.json` |
| 5a. Build it in HTML | `claude-motion-design` (`marketing/studio/kit/`: camera, blur, SFX sync, lint, carousel export, cover test) | `scene.html` / `carousel.html` → `out/` |
| 5b. Build it in Remotion | `claude-remotion` (springs, voice-synced captions, render → inspect → fix loop) | composition + props → `out/*.mp4` |
| 5c. Overlays for an editor | `remotion-motion-graphics` (transparent section titles, comparison cards, counters, lower thirds; 9:16, 4:5 or 16:9) | `out/*.mov` / `*.webm` with alpha |
| 5d. Real footage → Reel | `reel-from-footage` (`kit/reframe.js`: trim, crop/pad/blur to 9:16 or 4:5, overlays at set times, -14 LUFS, cover frame) | `out/*_9x16.mp4` |
| (every still) the look | `instagram-grid` (grid DNA, templates, safe areas, rhythm check) | grid-look stills that fit the profile |
| (every Arabic piece) | `arabic-rtl-copy` (Lebanese copy, RTL layout review) | Arabic copy and a checked `?lang=ar` render |
| 6. Publish (ProHost) | `instagram-publisher` (Maintenance `igpublish`: posts, carousels, Reels with cover, Stories; dry run, owner OK) | the live permalink |
| 7. Learn | `instagram-insights` (Maintenance `iginsights`: reach, saves, shares, watch time; weekly report) | `insights.md` + a report with the next tests |
| (several posts, one goal) | `campaign-planner` (goal, offer from `offerClaims.ts`, calendar with grid rhythm, production, approval, results) | `campaign.md` + every piece |

Choose by the job:
- **Carousel, single post, cover, Story still** → 5a in the grid look: `templates/carousel-4x5.html`, `post-4x5.html`
  (export with `kit/carousel.js … --jpg`), `cover-9x16.html`, `story-9x16.html` (export with `render.js --preview --stills 0`).
  Start any project with `node marketing/studio/kit/new.js <reel|carousel|post|story|cover|campaign> "<title>"`.
- **Footage the user filmed** → 5d: `kit/reframe.js`, plus overlays from 5c.
- **Designed Reel or Story video (6–30 s, no voice or a short one)** → 5a: `templates/reel-9x16.html` + `render.js`. It
  has a camera rig, adaptive motion blur, a layout lint and a sound cue sheet built in.
- **Voice-led Reel (talking points, explainer, longer than ~30 s) or a batch of similar Reels** → 5b: Remotion
  `Explainer` rendered straight from `shots.json`.
- **The user films themselves and edits in CapCut, Edits, Premiere…** → 5c: transparent overlays to drop on top.

## Start of every job

1. **Read the voice file** before writing a single line: `marketing/studio/voice/<name>.md`. ProHost work uses
   `voice/prohost.md`; the user's own account uses their file (copy `voice/TEMPLATE.md` if it doesn't exist and ask
   them to fill the five questions at the top; until then, ask for 2–3 pieces they wrote and read those).
2. **Write the brief** in `marketing/studio/projects/<YYYY-MM-DD>-<slug>/brief.md`, keeping it to about 10 lines:
   format (Reel / carousel / Story / post), audience (one person, not a demographic), the goal (reach = sends, saves,
   leads = DMs or link clicks), the one thing they should feel or do, the language(s), the length or slide count, the
   deadline, and what already exists (footage, voice, screenshots).
3. If the brief is missing something that changes the result (platform, language, length), ask once, all at once.
   Otherwise choose sensible defaults and say what you chose.

## Project folder

```
marketing/studio/projects/2026-12-03-empty-office/
  brief.md   research.md   hooks.md   caption.md
  script.md + shots.json  (Reel)   slides.md + carousel.html  (carousel)   story.md  (Story)
  scene.html / cover.html (HTML kit)   props.json (Remotion, when not shots.json)
  out/       renders, slides, stills, contact sheets, lint, cover tests, mixes   ← gitignored
```

Commit the sources (brief, research, hooks, script, shots, scene or props). Never commit renders or audio mixes:
deliver them with SendUserFile, and put finished ProHost media where `marketing/README.md` says.

## Instagram formats (pixels, safe zone, length)

| Format | Canvas | Safe zone (keep text inside) | `S.scene` safe | Typical length |
|---|---|---|---|---|
| Reel | 1080×1920 | top 250, bottom 450, left 70, right 150 (buttons, caption, audio line) | `vertical` | 7–30 s for reach (up to 3 min); hook in the first 1.5 s |
| Reel cover | 1080×1920 | words in the middle 1080×1440 (the grid crops 240 px top and bottom to 3:4) | `vertical` | still |
| Story | 1080×1920 | top 250, bottom 250, sides 60 (bars and the reply field) | `story` | 5–15 s per frame, 4–7 frames |
| Carousel / feed post | 1080×1350 (4:5) | 60 top/bottom, 70 sides, and ~34 px more each side for the 3:4 grid crop | `feed` | up to 20 slides (6–10 typical) |
| Landscape (other platforms) | 1920×1080 | 54 top/bottom, 96 sides | `landscape` | any |

Caption: about 125 characters show before "more"; 2,200 maximum. Hashtags: a few specific ones (check the current
limit). Alt text on every image. Only Stories (link sticker) and the bio have clickable links.

## The quality bar (every deliverable)

- **Frame 0 already reads.** No black first frame, no empty canvas; the cover and a muted autoplay must both work.
- **Muted works.** Words on screen carry the story without sound; captions on every voice line.
- **The cover passes `covertest.js`** (grid tile, Reels tab, full screen or feed) before posting.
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
- Brand: the Instagram grid uses navy `#001f4e`, orange `#fd631d`, paper `#fefefc`, Inter + Cairo (`kit/grid.css`,
  the `instagram-grid` skill); motion boards may use the app palette in `kit/studio.css` (steel blue `#2B5A8C`, never
  `#246BEE`). Fonts are bundled in `marketing/social/assets/fonts/`; the mark is `marketing/social/assets/mark.png`.
  Check every still next to the live tiles: `covertest.js --grid ../live/post01.jpg,…` prints the rhythm check.
- Music and sound: the procedural effects in `kit/sfx.js` are ours. Any music must be licensed for the platform;
  write its source in the project's `brief.md`.
- The studio makes files; publishing is a separate, approved step. ProHost posts, carousels, Reels and Stories are
  published with Maintenance `igpublish` (`instagram-publisher`: dry run first, then only after the owner's explicit OK
  for that item). Stickers, music from Instagram's library and scheduling are done by the owner in the app. The user's
  own account: they post.
- Secrets (API keys, tokens) are never printed, logged, committed or put in a brief.

## Tools in this environment

- Node 22, ffmpeg/ffprobe, and Chromium with Playwright are already installed in cloud sessions. On another machine:
  Node 18+, ffmpeg, and `npm i -g playwright && npx playwright install chromium`.
- Instagram needs a signed-in app, so this session can't browse it: research goes through the WebSearch tool, the
  `web-fetch` agent, screenshots and numbers the user pastes, and for ProHost Maintenance `igmedia` (see
  `claude-instagram`); the account's own numbers come from Maintenance `iginsights` (`instagram-insights`). Paid media tools (creative-claw, Picsart, Orshot) are used only when the user asks or agrees to
  the cost.
