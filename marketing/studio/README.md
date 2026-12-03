# ProHost Studio

A content and motion-graphics studio driven by Claude skills: research → hook → script → motion → render →
self-review → mix. Works for ProHost and for any personal channel (swap the voice file).

Start any job by asking Claude for it in plain words ("make a Reel about…", "write hooks for…", "turn these notes
into a carousel", "chapter titles for my video"). The `content-studio` skill routes it; the specialists are:

| Skill (`.claude/skills/`) | Does |
|---|---|
| `content-studio` | the pipeline, project folder, formats, quality bar, guardrails |
| `claude-youtube` | demand research, competitor outliers and gaps, ranked ideas, retention structures |
| `youtube-agent` | hook lab with a scorecard, title + thumbnail as one unit (`kit/thumbtest.js`), voice check |
| `youtube-script-writer` | AV script (voice ↔ on-screen text ↔ visual ↔ SFX) + `shots.json` for the renderers |
| `content-os` | raw notes → posts, carousels, captions, threads, keeping the author's tone |
| `claude-motion` | motion taste: curves, timing, stagger, focus, camera, sound sync, RTL, anti-patterns |
| `claude-motion-design` | the HTML kit: camera rig, adaptive motion blur, cues, lint, render, mix |
| `claude-remotion` | Remotion: springs, voice-synced captions, the render → inspect → fix → re-render loop |
| `remotion-motion-graphics` | transparent overlays (ProRes 4444, WebM alpha, PNG) for any editor |

## Folders

| Path | What |
|---|---|
| `kit/` | `motion.js` (engine), `studio.css` (brand), `render.js`, `mix.js`, `sfx.js`, `contact.js`, `sheet.js`, `thumbtest.js` |
| `templates/reel-9x16.html` | a complete 14 s reel in English and Arabic (`?lang=ar`) using every technique |
| `remotion/` | Remotion project: `Explainer` (voice-led listicle with captions) and the overlays |
| `voice/` | `prohost.md` (ProHost's voice and media rules), `TEMPLATE.md` (fill in for your own voice) |
| `ideas/` | `inbox.md` (raw notes) and `bank.md` (extracted ideas) |
| `projects/<date>-<slug>/` | one folder per job: brief, research, hooks, script, shots, scene or props; `out/` is not committed |
| `projects/example-3-mistakes/` | a worked example: brief, scored hooks, AV script, `shots.json`, thumbnail |

## Quick commands

```bash
cd marketing/studio
node kit/render.js templates/reel-9x16.html --preview --lint            # stills + contact sheet + lint
node kit/render.js templates/reel-9x16.html --lint --blur auto          # final render with motion blur
node kit/mix.js templates/out/reel-9x16.mp4                             # sound effects, -14 LUFS
node kit/contact.js <any video> --n 8 --safe vertical                   # look at a finished file
node kit/thumbtest.js <thumb.png> --title "Title"                       # thumbnail at real feed sizes
cd remotion && npm install && npx remotion render Explainer out/x.mp4 --props=../projects/example-3-mistakes/shots.json
node ../kit/mix.js out/x.mp4 --keep-audio --no-sfx                    # normalise a Remotion render to -14 LUFS
```

Needs Node 18+, ffmpeg and Chromium with Playwright (`npm i -g playwright && npx playwright install chromium`).
Cloud sessions already have all three.

## Rules that always apply

- No AI presenter, synthetic people or invented testimonials; no media that pretends to be real.
- ProHost offers and prices only from `functions/src/billing/offerClaims.ts`; never a retired claim.
- Renders are never committed: deliver them as files; ProHost's finished kits go where `marketing/README.md` says.
- Music must be licensed for the platform; the procedural sound effects in `kit/sfx.js` are ours.
