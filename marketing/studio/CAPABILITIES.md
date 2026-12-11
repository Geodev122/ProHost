# ProHost Studio: what it can do

The single list of everything this repository's Instagram content studio can do, for people and for any Claude
session. Just ask in plain words (English or Arabic); the `content-studio` skill routes the job. How-to for people:
[`HOW_TO_USE.md`](HOW_TO_USE.md). Folder map: [`README.md`](README.md). Updated 10 Dec 2026.

**Defaults:** Instagram first (@prohost.app); every still in the **grid look** (navy/paper, alternating with the newest
live tile); English and Lebanese Arabic; files are made here, publishing is a separate step that needs the owner's
explicit OK per item.

## Capabilities at a glance

| Area | It can | How (skill · tool) | Ask like |
|---|---|---|---|
| Ideas and research | find what the audience searches and asks, study competitors' outlier Reels and carousels, rank ideas with a format, plan a calendar | `claude-instagram` (WebSearch, `web-fetch`, screenshots you paste) | "What should we post next week for clinics?" |
| Hooks and packaging | 10+ hooks per idea scored on a scorecard, the cover and caption's first line as one unit, captions, hashtags, alt text, voice check | `instagram-agent` · `kit/covertest.js` | "Write hooks for a Reel about empty offices" |
| Scripts | Reel AV scripts with on-screen text, shots, camera, sound per line (`shots.json`), carousel slides, Story frames with stickers | `instagram-script-writer` | "Script a 20 s Reel from this hook" |
| Notes → content | voice notes, bullet dumps, transcripts → Reels, carousels, captions, Stories, LinkedIn posts, in your tone | `content-os` · `ideas/` | "Turn these notes into a carousel" |
| Grid-look stills | Reel covers, single posts, carousels (2-20 slides), Story frames, EN and AR, navy or paper, lint-checked | `instagram-grid` · `templates/*.html` · `kit/grid.css` · `carousel.js` · `render.js` | "Make a cover for this Reel in our grid style" |
| Grid row (one picture over 3 posts) | a 3-tile row that reads as one visual on the profile, each tile readable alone, EN and AR sets, a profile preview, the posting order | `instagram-grid` · three `.slide`s in one HTML, exported by `carousel.js --jpg` (example: `projects/2026-12-10-red-december-boost/triptych.html`) | "Three posts that form one picture on our grid" |
| Grid banner (one continuous picture over 3 posts) | one panorama (3104 × 1350) drawn as a single picture and cut into three 4:5 posts so the profile's 3:4 crops meet without a jump; seam lint (no text across a seam or in the bleed, no clipped text), the row as the grid shows it, a phone profile preview, contact sheets; seasonal looks with gradients and light allowed | `kit/banner.js` · a `.pano` page (example: `projects/2026-12-11-red-december-xmas-banner/`) | "A Christmas banner across our top row, 20 samples" |
| Boost ads | a 9:16 ad with narration (EN and AR), hook in the first second, offer from `offerClaims.ts`, cover, caption, UTM ad links; the owner boosts it in Ads Manager | `instagram-agent` · `claude-motion-design` · `render.js` + `mix.js` | "Make an ad we can boost for clinics" |
| Meta ad campaigns | app-install (Android) and traffic (iPhone) campaigns created PAUSED in the owner's ad account from the finished ads, once the owner links the app in Meta and saves a token in the secure form; the owner edits and publishes in Ads Manager | `marketing/meta-ads/create.js` (`--plan`, `--check`, `--apply`) | "Set up the app install campaign in Ads Manager" |
| App how-to videos (YouTube) | short guide videos from the app's real screens (rendered by the Design Screenshots workflow with `data=tutorial`, prices, places and phones blurred), a phone camera that zooms to each tap, tap rings, highlights, step chips and burned-in captions; YouTube Shorts 1080×1920 and landscape 1920×1080 from one page, EN and Lebanese AR, thumbnails, titles, descriptions with chapters | `claude-motion-design` · `projects/2026-12-10-youtube-pro-host-guide/` (`guide.html`, `beats.js`, `prep.py`) · `render.js` + `mix.js` | "A YouTube video showing hosts how to accept a request" |
| Grid rhythm | checks a new tile against the live grid (navy/paper alternation, readability at tile size) | `covertest.js --grid` (prints `rhythm: OK` or the theme to use) | "Does this fit our grid?" |
| Motion graphics | kinetic type, camera moves over a big canvas, motion blur, springs, counters, sound effects on cues, -14 LUFS mix | `claude-motion` (taste) · `claude-motion-design` · `kit/motion.js`, `render.js`, `mix.js`, `sfx.js` | "Animate this hook as a 10 s Reel" |
| 3D motion | CSS 3D scenes on one perspective stage: cube turns, fly-throughs, card flips, door swings, word prisms, extruded slabs and numbers, 3D boards, tumbling coins and confetti, with motion blur (`S.speed`) | `claude-motion-design` · `kit/motion.js` (example: `projects/2026-12-10-red-december-boost/reel.html`) | "Make it more 3D" |
| Lebanese voice-over | Arabic narration with a Lebanese accent: ElevenLabs voice Fadi through Creative Claw (paid, only with the owner's OK; Chirp 3 HD has no Lebanese voice). English stays on Cloud TTS (`voiceover.yml`) | `creative-claw` · `ffmpeg silencedetect` for timings | "Arabic voice-over in a Lebanese accent" |
| Voice-led Reels | Remotion explainer with captions synced to a voice, batches from data | `claude-remotion` · `remotion/` | "A 40 s explainer with my voice-over" |
| Overlays for editors | transparent section titles, comparison cards, animated numbers, lower thirds (ProRes 4444, WebM alpha, PNG) for CapCut, Edits, Premiere… | `remotion-motion-graphics` | "Animated title overlays for my CapCut edit" |
| Real footage → Reel | trim, reframe 16:9 → 9:16 / 4:5 (crop with focus, navy pad, blurred fill), overlays at set times, loudness, cover frame | `reel-from-footage` · `kit/reframe.js` | "Make this clinic tour video a Reel with titles" |
| Arabic | Lebanese copy written for itself, RTL layout review (numbers, logo, progress, safe zones) | `arabic-rtl-copy` | "Arabic version of this carousel" |
| Campaigns | goal, one offer (from `offerClaims.ts` only), calendar with the grid rhythm, every piece produced, results check | `campaign-planner` | "Plan a 2-week campaign for psychologists" |
| Publishing (ProHost) | single image posts, carousels (images and videos), Reels with a custom cover, Stories; dry-run plan first; never twice | `instagram-publisher` · Maintenance `igpublish` | "Show me the publish plan" → "Publish carousel3" |
| Results (ProHost) | per post: views, reach, saves, shares, likes, comments, follows, Reel watch time; account: 7/28-day reach, engagement, followers | `instagram-insights` · Maintenance `iginsights` | "How did our posts do this week?" |
| Owner approval page | one private link with every ready item (preview, key frames, caption, hashtags, alt text, link, date) and Approve / Ask for changes saved for later sessions | Artifact page with a `db` `approvals` collection (first one: December kit, 3 Dec 2026; see `docs/claude/content-studio.md`) | "Put everything that is ready on one page for me to approve" |
| Calendar tasks + agent knowledge | Every planned post, Page setup step and Instagram day is a task in the owner's Google Calendar (rollover format), updated the moment he ticks, approves or marks Posted; what goes out is explained to the social agent | `tools/tasksync/` · content desk session + Maintenance `contentfeed` · `functions/src/adapter/agentContent.ts` | "Add the new posts to my Calendar tasks" |
| LinkedIn (posted by hand) | Page kit (logo, cover, tagline, About, steps), PDF document posts, LinkedIn cuts of Reels without "link in bio", a dated plan with captions, alt text and UTM links, one private checklist page with ticks | `marketing/linkedin/plan.py` · `licut.py` · Artifact page with a `db` `ticks` collection | "Plan two weeks of LinkedIn posts" |
| Live grid snapshot | the latest 12 posts with their images, likes, comments, and whether publishing is allowed | Maintenance `igmedia` (images in `marketing/live/`) | "Refresh our grid images" |
| Self-review | contact sheets, layout lint (overlap, clipping, safe zones, small text), cover tests, loudness check, before any delivery | every skill · `contact.js`, `sheet.js` | (always on) |

## Skills (`.claude/skills/`)

| Skill | One line |
|---|---|
| `content-studio` | start here: the pipeline, project folder, formats and safe zones, quality bar, guardrails |
| `claude-instagram` | research, competitor outliers, ranked ideas with formats, retention structures, calendar |
| `instagram-agent` | hook lab, cover + caption first line, caption, hashtags, alt text, voice check |
| `instagram-script-writer` | Reel AV scripts + `shots.json`, carousel slides, Story sequences |
| `content-os` | raw notes → organised posts in the author's tone; the idea bank |
| `claude-motion` | motion taste: easing, timing, focus, camera, transitions, sound sync |
| `claude-motion-design` | the HTML motion kit: build, render, lint, mix |
| `claude-remotion` | Remotion videos with voice-synced captions and the inspect-fix loop |
| `remotion-motion-graphics` | transparent overlays for any editor |
| `instagram-grid` | the grid look, templates, safe areas, rhythm |
| `reel-from-footage` | `reframe.js`: real footage into Reels |
| `arabic-rtl-copy` | Lebanese Arabic copy and RTL review |
| `instagram-publisher` | `igpublish`: plan, approve, publish |
| `instagram-insights` | `iginsights`: numbers and the weekly report |
| `campaign-planner` | multi-post campaigns end to end |

## Tools (`marketing/studio/kit/`, run with Node from `marketing/studio`)

| Tool | Command | Makes |
|---|---|---|
| `new.js` | `node kit/new.js <reel\|carousel\|post\|story\|cover\|campaign> "<title>"` | `projects/<date>-<slug>/` with templates (paths fixed), `brief.md`, `caption.md` |
| `render.js` | `node kit/render.js page.html [--preview --stills 0] [--lint] [--blur auto] [--alpha mov\|webm]` | MP4 / ProRes / WebM, stills, contact sheet, grid crop, cue sheet, lint |
| `carousel.js` | `node kit/carousel.js page.html [--jpg]` | one image per `.slide`, contact sheet with lint boxes, grid crop, lint JSON |
| `covertest.js` | `node kit/covertest.js still.png --caption "…" --handle prohost.app --grid ../live/post01.jpg,…` | the tile in the grid (light/dark), Reels tab, full screen, feed; the rhythm check |
| `reframe.js` | `node kit/reframe.js clip.mp4 --aspect 9x16 --mode crop --focus 0.4 --overlay t.mov@0.5 --cover 1` | Instagram-ready MP4 at -14 LUFS + cover JPEG |
| `mix.js` | `node kit/mix.js out/x.mp4 [--cues …] [--voice v.wav] [--music m.mp3] [--keep-audio] [--tp -2.5] [--no-pre-limit]` | sound effects on cues, voice, ducked music, -14 LUFS (limits a peaky voice's peaks first so it still reaches -14) |
| `contact.js` | `node kit/contact.js video.mp4 [--every 1] [--safe vertical]` | contact sheet of any video (alpha on a checkerboard) |
| `motion.js` · `sfx.js` · `sheet.js` | used by pages and the tools above | the motion engine, procedural sound effects, sheets |
| `grid.css` · `studio.css` | `<link rel="stylesheet" href="…/kit/grid.css">` | the grid look (stills) · the motion-board palette |

Templates (`marketing/studio/templates/`): `cover-9x16.html`, `post-4x5.html`, `carousel-4x5.html`, `story-9x16.html`
(grid look, `?theme=dark|light`, `?lang=ar`), `reel-9x16.html` (a 14 s motion Reel showing every technique).
Remotion (`marketing/studio/remotion/`): `Explainer`, `SectionTitle`, `ComparisonCard`, `AnimatedCounter`, `LowerThird`.
Worked example: `projects/example-3-mistakes/` (brief, scored hooks, AV script, `shots.json`, grid cover, carousel, caption).

## Instagram account tasks (Maintenance workflow, run from GitHub Actions)

This container can't reach Instagram; these run in `.github/workflows/maintenance.yml` (one at a time):
`gh api -X POST repos/geodev122/prohost/actions/workflows/maintenance.yml/dispatches -f ref=<branch> -f 'inputs[task]=<task>' -f 'inputs[code]=<code>'`

| Task | Writes? | Does |
|---|---|---|
| `igmedia` | commits `marketing/live/post*.jpg` | latest 12 posts with images, likes, comments; whether the token may publish |
| `iginsights` | commits `marketing/live/insights.json` + `insights.md` | Insights per post and for the account (code = number of posts, default 12) |
| `igpublish` | **publishes** (code = item id) | empty code = dry-run plan of every `captions.json` item; with an id, publishes it once (`ig_stats/published`) |
| `lipublish` | **publishes** to LinkedIn | the same items on the LinkedIn Company Page; empty = plan. Runs in Geodev122/social-agent Maintenance (removed from ProHost 10 Dec 2026) |
| (token) | kept fresh by the social agent | the agent renews the @prohost.app token and hands it to ProHost (`agentAdapter` op `studioToken`); `igsetup` / `igsmoke` / `igtest` left with the agent on 10 Dec 2026 (they run in Geodev122/social-agent) |

The Meta app is **ProHost-IG** (Instagram API with Instagram Login). Its token is a secret: it lives only in GitHub
secrets and Firestore `app_config/instagram`, never in a session, a file or a chat. Permissions confirmed on 3 Dec
2026: publishing (`instagram_business_content_publish`, 50 posts per 24 h) and Insights (`iginsights`: READ OK).

## Can't (and what to do instead)

| Not possible here | Instead |
|---|---|
| Browse Instagram (needs a signed-in app) | screenshots and numbers you paste; WebSearch; `igmedia` for our own account |
| Story stickers (link, poll, question), Instagram's music library, scheduling for later, Trial Reels, editing a caption after posting, deleting a post | the owner does it in the app; the studio leaves the sticker band free and marks such Stories `"manual": true` |
| Like comments or reply as a person | the DM/comment agent replies as ProHost's automated assistant (`docs/claude/agent.md`) |
| Other people's accounts' Insights, demographics, ad results | competitor research by hand (`claude-instagram`); Meta Ads Manager for ads |
| AI presenters, synthetic people, invented testimonials or numbers | real footage, real people with consent, motion graphics, true facts with sources |
| Prices or offers from memory | only what `functions/src/billing/offerClaims.ts` allows today, or none |
| Post without the owner's OK | dry-run plan → explicit "publish <id>" from the owner → publish |

## Where things live

| What | Where |
|---|---|
| Brand voice (EN + Lebanese AR) | `marketing/studio/voice/prohost.md` |
| The live grid (images, Insights) | `marketing/live/` (from `igmedia` / `iginsights`) |
| Grid plan and design DNA | `marketing/README.md` ("Instagram grid") |
| Publishable items and their captions | `marketing/social/captions.json` (shapes in `scripts/maintenance/igplan.js`) |
| Files Instagram fetches | `public/social/` → `https://pro-host.tech/social/<file>` after the site deploys |
| Projects | `marketing/studio/projects/<date>-<slug>/` (sources committed, `out/` never) |
| Ideas | `marketing/studio/ideas/inbox.md`, `bank.md` |
| Agent rules (DM/comment agent, media rules) | `docs/claude/agent.md`; studio rules `docs/claude/content-studio.md` |
