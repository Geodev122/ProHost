# ProHost Studio

An Instagram content and motion-graphics studio driven by Claude skills: research → hook and cover → script or
slides → motion → render → self-review → mix → caption. Works for ProHost and for any personal account (swap the
voice file). **Step-by-step guide: [`HOW_TO_USE.md`](HOW_TO_USE.md).**

Start any job by asking Claude for it in plain words ("make a Reel about…", "write hooks for…", "turn these notes
into a carousel", "cover and caption for my Reel", "overlays for my CapCut edit"). The `content-studio` skill routes
it; the specialists are:

| Skill (`.claude/skills/`) | Does |
|---|---|
| `content-studio` | the pipeline, project folder, Instagram formats and safe zones, quality bar, guardrails |
| `claude-instagram` | demand research, competitor outlier Reels and carousels, own Insights, ranked ideas with a format, structures, calendar |
| `instagram-agent` | hook lab with a scorecard, cover + caption's first line as one unit (`kit/covertest.js`), caption, hashtags, alt text, voice check |
| `instagram-script-writer` | Reel AV script + `shots.json`, carousel `slides.md`, Story `story.md` |
| `content-os` | raw notes or voice memos → Reels, carousels, Stories, captions, keeping the author's tone |
| `claude-motion` | motion taste: curves, timing, stagger, focus, camera, sound sync, RTL, anti-patterns |
| `claude-motion-design` | the HTML kit: camera rig, adaptive motion blur, cues, lint, render, mix |
| `claude-remotion` | Remotion: springs, voice-synced captions, the render → inspect → fix → re-render loop |
| `remotion-motion-graphics` | transparent overlays for Reels (ProRes 4444, WebM alpha, PNG) for CapCut, Edits or any editor |
| `instagram-grid` | the @prohost.app grid look (default for every still), grid templates, safe areas, navy/paper rhythm check |
| `reel-from-footage` | real footage → Reel or 4:5 video with `kit/reframe.js` (crop, pad, blur, overlays, loudness, cover) |
| `arabic-rtl-copy` | Lebanese Arabic copy written for itself and the RTL layout review |
| `instagram-publisher` | publishes posts, carousels, Reels and Stories to @prohost.app via Maintenance `igpublish` (dry run, owner OK) |
| `instagram-insights` | reads real results via Maintenance `iginsights` (reach, saves, shares, watch time) and writes the weekly report |
| `campaign-planner` | multi-post campaigns: goal, offer from `offerClaims.ts`, calendar with the grid rhythm, production, results |

Everything the studio can and can't do, with example requests: [`CAPABILITIES.md`](CAPABILITIES.md).

## Folders

| Path | What |
|---|---|
| `kit/` | `motion.js` (engine), `grid.css` (the grid look, default for stills), `studio.css` (motion boards), `render.js`, `mix.js`, `sfx.js`, `contact.js`, `sheet.js`, `carousel.js`, `covertest.js` (+ rhythm check), `new.js` (project starter), `reframe.js` (footage → Reel) |
| `templates/cover-9x16.html` · `post-4x5.html` · `story-9x16.html` | grid-look Reel cover, single post and Story frame (`?theme=dark|light`, `?lang=ar`) |
| `templates/carousel-4x5.html` | a 6-slide carousel in the grid look (cover, 3 points, the fix, end card) with counter and progress bar, EN and AR |
| `templates/reel-9x16.html` | a complete 14 s motion Reel in English and Arabic (`?lang=ar`) using every technique |
| `remotion/` | Remotion project: `Explainer` (voice-led Reel with captions) and the overlays (`SectionTitle`, `ComparisonCard`, `AnimatedCounter`, `LowerThird`; 1080×1920 by default) |
| `voice/` | `prohost.md` (ProHost's voice and media rules), `TEMPLATE.md` (fill in for your own voice) |
| `ideas/` | `inbox.md` (raw notes) and `bank.md` (extracted ideas) |
| `projects/<date>-<slug>/` | one folder per job: brief, research, hooks, script, shots, scene or props; `out/` is not committed |
| `projects/example-3-mistakes/` | a worked example: brief, scored hooks, AV script, `shots.json`, Reel cover, caption, carousel |

## Quick commands

```bash
cd marketing/studio
node kit/render.js templates/reel-9x16.html --preview --lint            # stills + contact sheet + lint
node kit/render.js templates/reel-9x16.html --lint --blur auto          # final render with motion blur
node kit/mix.js templates/out/reel-9x16.mp4                             # sound effects, -14 LUFS
node kit/contact.js <any video> --n 8 --safe vertical                   # look at a finished file
node kit/carousel.js templates/carousel-4x5.html                       # one PNG per slide + sheet + grid crop + lint
node kit/covertest.js <cover.png> --caption "First line" --grid ../live/post01.jpg   # cover in grid, Reels tab, full screen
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
