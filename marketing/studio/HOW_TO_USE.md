# How to use the studio (Instagram)

This is a content studio that lives in Claude. You ask for something in plain words ("make a Reel about…"); Claude
researches, writes, designs, animates, renders, checks its own work and hands you files that are ready to post. You
review, ask for changes, and post. It works for ProHost and for your own account.

```
You ask ──► research ──► hook + cover ──► script / slides ──► motion ──► render ──► self-check ──► files to you ──► you post
            claude-      instagram-       instagram-script-   claude-     HTML kit    lint, contact
            instagram    agent            writer              motion      or Remotion sheet, covertest
```

You never have to name a skill: say what you want and `content-studio` routes it. Naming one ("use instagram-agent
for hooks") works too. The full list of what it can do, with example requests: [`CAPABILITIES.md`](CAPABILITIES.md).

**The default look is the @prohost.app grid:** every cover, post, carousel and Story still comes out in the grid style
(flat navy or paper, the logo top-left, the big headline, one orange rule, one orange block), in the opposite theme to
the newest post on the profile, so the grid keeps alternating. Ask for another style if you want one.

---

## 1. One-time setup (10 minutes)

1. **Open a Claude Code session on this repository** (claude.ai/code or the desktop app). Cloud sessions already have
   everything installed (Node, ffmpeg, Chromium). On your own computer you need Node 18+, ffmpeg and
   `npm i -g playwright && npx playwright install chromium`, then `cd marketing/studio/remotion && npm install` once.
2. **Voice file.**
   - ProHost: done (`voice/prohost.md`). Read it once; change it if something sounds wrong.
   - Your own account: say *"set up my voice file"*. Claude copies `voice/TEMPLATE.md` to `voice/<you>.md` and asks
     you the five questions. Paste 3–5 captions or scripts you wrote yourself; they matter more than the answers.
3. **Your grid (for cover tests).** ProHost: `marketing/live/` holds the latest posts (refresh with Maintenance
   `igmedia`). Your own account: send Claude screenshots or the images of your last 3–6 posts and your last few Reel
   covers; they go in `marketing/studio/projects/<p>/grid/`.
4. **Music (optional).** Business accounts can only use Instagram's commercial music library, so most Reels here ship
   with designed sound effects and no music; add music in the Instagram app when posting, or give Claude a licensed
   track and say where it's from.

---

## 2. How to ask (what to say)

One message, plain words. The more of these five you include, the fewer questions come back:

| Say | Example |
|---|---|
| **Format** | Reel · carousel · Story · single post · cover only · caption only · overlays |
| **Who it's for** (one person) | "a dentist whose second chair is empty in the mornings" |
| **The goal** | reach (people should send it) · saves · DMs · link clicks |
| **Language** | English · Lebanese Arabic · both |
| **What exists** | "I filmed 20 s of my office", "here's a voice note", "use the photos in…" |

If something that changes the result is missing, Claude asks once, all at once; otherwise it picks sensible defaults
and tells you which. Every job gets its own folder: `marketing/studio/projects/<date>-<slug>/`.

**To see the work**, ask *"send me the files"*: renders are sent to you in the chat (they are never committed to git).
Download them to your phone to post.

---

## 3. Workflows, step by step

### A. "What should I post?" (ideas, competitors, calendar)

**You type:** *"What should I post this month for clinic owners? Here are 3 accounts I watch: @a, @b, @c."*
Add screenshots of their Reels tab (the view counts show on the tiles) and of your own Insights if you have them.

**Claude does** (`claude-instagram`):
1. Collects real questions people ask (web search, forums, your comments and DMs).
2. Finds competitor **outliers**: Reels with 3× or more their usual views, from your screenshots.
3. Notes each outlier's hook, cover, length and structure, and the questions in its comments.
4. Ranks 5–10 ideas on demand, gap, fit, send/save potential and cost, each with a format.
5. Builds a calendar (2–3 Reels, 1–2 carousels a week, Stories most days).

**You get:** `research.md` (tables, ranked ideas, one recommendation) and the calendar in the reply.
**You do:** pick ideas; say *"make #1 as a Reel and #3 as a carousel"*.

> Claude can't browse Instagram (it needs a signed-in app). Screenshots and numbers you paste are the research.

### B. A designed Reel (motion graphics, 6–30 s)

**You type:** *"Make a 15 s Reel: 3 mistakes that keep an office empty. English and Arabic. Goal: sends."*

**Claude does:**
1. Brief → `brief.md`.
2. **Hooks** (`instagram-agent`): 10+ hooks on different patterns, scored out of 12 (who, specific, gap, stakes,
   works muted, voice). Top 3 in the reply with scores.
3. **Script** (`instagram-script-writer`): `script.md`, an AV table (spoken line ↔ exact on-screen words ↔ visual
   and motion ↔ camera ↔ sound effect), and `shots.json` for the renderer.
4. **Scene** (`claude-motion-design`): `scene.html` from `templates/reel-9x16.html`, with a camera that moves between
   boards, words that land on the beat and sound effects on every motion cue.
5. **Self-check loop:** stills + contact sheet + lint (text overlap, clipped text, outside the safe zone, too small,
   too fast to read). Claude looks at the sheet, fixes, re-renders until the lint is 0 errors.
6. Final render with motion blur, mixed to -14 LUFS (Instagram's loudness), then checks the delivered MP4 itself.
7. **Cover** (`cover.html`) and **caption** (`caption.md`), then the **cover test** (section D below).

**You get:** `scene.mp4` (and `scene-lang-ar.mp4`), `cover.png`, the contact sheet, the cover test and the caption.
**You do:** watch it on your phone; ask for changes in plain words (section 5); post (section 4).

### C. A Reel with a voiceover (explainer, talking points, longer than ~30 s)

**You type:** *"Turn this into a 40 s voiceover Reel: <notes or voice memo>."*

**Claude does:** the same hooks and script, then the voice:
- **Your own voice (best):** record the lines from `script.md` on your phone and send the file. Claude times every
  beat and every caption word to it.
- **A generated narrator:** ProHost's Text-to-Speech workflow (`.github/workflows/voiceover.yml`). It narrates
  graphics; it never pretends to be a real person.

Then Remotion's `Explainer` renders straight from `shots.json`: big headline per point, captions synced to the voice
(4 words at most per caption, never splitting a sentence badly), a progress bar ("2 of 3"), springs instead of
mechanical moves. Claude renders, pulls frames, looks at them, fixes overlaps and timing, renders again, and only
then delivers (normalised to -14 LUFS).

**You get:** the MP4 in each language, the contact sheet, cover and caption.

### D. Cover + caption for a Reel you already filmed

**You type:** *"I filmed a Reel about renting my studio by the hour. Make the cover and the caption."* (Send a frame
or two and say what you say in it.)

**Claude does** (`instagram-agent`):
1. Writes the caption's first line as a second hook (≤ 125 characters, with the words people search for), the body,
   one call to action, 3–5 specific hashtags and alt text, in each language.
2. Designs the cover at 1080×1920 with the words in the middle 1080×1440 (the grid crops the rest).
3. Runs the **cover test**: your cover in the profile grid (light and dark, next to your latest posts), in the Reels
   tab and full screen with Instagram's buttons, handle and caption line drawn on top.
4. Fails and fixes it if the words don't read in the small grid tile, if anything sits under the buttons, or if the
   caption's visible start doesn't hook.

**You get:** `cover.png`, `caption.md`, and the cover-test image to judge with your own eyes.

### E. A carousel

**You type:** *"Carousel, 7 slides: how to price your office by the hour. Arabic and English. Goal: saves."*

**Claude does:**
1. Hook for slide 1 (it is also the grid tile), then `slides.md`: one idea per slide, a reason to swipe on each,
   a summary slide, and a last slide asking for one action (save, send, link in bio).
2. Builds `carousel.html` from `templates/carousel-4x5.html` in the grid look (1080×1350: a navy or paper cover like a
   grid post, paper point slides with big outlined orange numbers, a navy "fix" slide with orange ticks, an end card
   with the orange "Link in bio" band; counter "2/7" and a progress bar instead of arrows, so it reads right in both
   languages).
3. Exports with `kit/carousel.js --jpg`: one JPEG per slide in posting order (JPEG is what Instagram's API takes), a contact sheet with any layout problems
   boxed, and the 3:4 grid crop of slide 1. Fixes until the lint is 0/0.
4. Cover test of slide 1 in the grid and the home feed (caption cut at "more").

**You get:** `carousel-01.jpg … carousel-07.jpg` (and the `-lang-ar` set), the sheet, the cover test, the caption.

### F. A Story sequence

**You type:** *"Stories for this week's Reel: a poll, two points and a link to the app."*

**Claude does:** `story.md` (4–7 frames: hook question or poll → points → answer → action), designs each frame at
1080×1920 with the top and bottom 250 px kept free for Instagram's bars and the reply field, leaves a clear area where
each sticker goes, and exports PNGs (or short MP4s if they move).

**You get:** the frames in order and a note of which sticker goes where. You add the stickers (poll, quiz, question,
link) in the Instagram app when posting; they can't be baked into the image.

### G. Overlays for your own edit (CapCut, Edits, Premiere…)

**You type:** *"I'm editing a talking-head Reel in CapCut. Give me a section title 'Part 2: Pricing', a counter
going to 12 hours, and a monthly-vs-hourly comparison card, in Arabic."*

**Claude does** (`remotion-motion-graphics`): renders transparent overlays already placed for the Reel safe zone
(or 4:5 / 16:9 if you ask), each with its own sound effects:
- `.mov` (ProRes 4444) for Premiere, Final Cut, DaVinci Resolve;
- `.webm` (VP9 with alpha) for web and some phone editors;
- a PNG sequence if an editor shows black instead of transparency.

Then checks each file on a checkerboard contact sheet (really transparent, inside the safe zone, text fits).

**You do:** in CapCut or Edits add it as an **overlay** layer (not a main clip), full frame. Mute its audio if you
score the video yourself.

### H. Notes or a voice memo → content

**You type:** *"Here's a voice note from my car about why clinics should rent by the shift. Turn it into this week's
posts."* (or paste notes, a transcript, bullet points)

**Claude does** (`content-os`): transcribes (with your OK if a paid tool is needed), pulls out every usable claim,
story, number and phrase, keeps your own phrases word for word, then shapes one idea into a Reel script, a
carousel, a Story sequence and the captions, each written for its format, never pasted. Leftover ideas go to
`ideas/bank.md` for later.

### I. Weekly review

**You type (ProHost):** *"How did our posts do this week?"* Claude runs Maintenance `iginsights` (read-only), which
saves `marketing/live/insights.md`: views, reach, saves, shares, likes, comments, follows and Reel watch time per post,
and the account's 7- and 28-day reach. **Your own account:** *"Here are this week's Insights"* + screenshots.

**Claude does** (`instagram-insights`): compares the posts by save % and share % (not likes), says which hooks kept people and which lost them in the first seconds, which
posts were sent or saved, what to make more of, and updates `research.md` and the idea bank. Use **Trial Reels**
(shown first to people who don't follow you, where the app offers it) to test two hooks on one idea.

### J. A Reel from your own footage

**You type:** *"Here's a 1-minute video walking through the clinic (16:9). Make a 20 s Reel with a title at the start
and the hourly price idea, no price shown."*

**Claude does** (`reel-from-footage`): picks the strongest 20 s, reframes with `kit/reframe.js` (crop that follows the
subject, or the picture on flat navy), adds transparent title overlays at exact times, sets the sound to -14 LUFS,
designs a grid-look cover and checks every frame on a contact sheet.

**You get:** `clip_9x16.mp4`, the cover, the caption. Send the footage as a file in the session.

### K. A campaign (several posts, one goal)

**You type:** *"Plan two weeks for psychologists: goal DMs with ROOM. Reels, carousels and Stories, English and Arabic."*

**Claude does** (`campaign-planner`): writes `campaign.md` (goal, audience, keyword, offer only if `offerClaims.ts`
allows one), a dated calendar that keeps the navy/paper rhythm and mixes formats, starts each piece with
`kit/new.js`, produces and checks them, and shows you the whole set in the grid before anything goes out.

### L. Publishing on @prohost.app

**You type:** *"Show me the publish plan for carousel3."* → you look at the plan line, files and caption → *"Publish
carousel3."*

**Claude does** (`instagram-publisher`): puts the files in `public/social/`, the item in `captions.json`, runs
Maintenance `igpublish` empty (the plan), and only after your explicit OK runs it with the item id. You get the
permalink. Single posts, carousels, Reels with their cover and Stories work; Story stickers, music from Instagram's
library and scheduling are done in the app.

---

## 4. Posting checklist

Claude makes files; it never posts. You post from the Instagram app.

| Format | Steps |
|---|---|
| **Reel** | New → Reel → pick `scene.mp4` → **Edit cover → Add from camera roll → `cover.png`** → paste the caption → hashtags at the end → Advanced settings → Accessibility for alt text where the app offers it → optionally share as a Trial Reel → Share. Add music here if you want it (lower the original audio). |
| **Carousel** | New → Post → select the slides **in order 01, 02, 03…** → keep the 4:5 shape (all slides are already 1080×1350) → paste the caption → alt text per slide (Advanced settings → Accessibility) → Share. |
| **Story** | Add each frame in order → add the sticker where the frame left space (poll, question, link) → Share. |
| **Single post** | New → Post → the PNG → caption → alt text → Share. |

Before posting, check on your phone: the cover test image, the first 2 seconds muted, and the caption's first line.

**ProHost's account:** single image posts, carousels, Reels (with their cover) and Stories can be published by
Maintenance `igpublish` (add the item to `marketing/social/captions.json` and the files, as JPEG / MP4, to
`public/social/`; an empty code prints the plan first; it never publishes the same item twice). Ask: "publish
carousel3" after you've seen the plan; Claude publishes only on your explicit OK. Story stickers, Instagram music and
scheduling stay in the app. Offers and prices only ever come from `functions/src/billing/offerClaims.ts`.
How the posts did: ask "how did our posts do this week?" (Maintenance `iginsights`, read-only).

---

## 5. Asking for changes

Say what you see, not how to fix it; Claude re-renders and re-checks:

- *"The hook is too small on the cover."* · *"Slide 4 has too much text."* · *"Make it calmer, less bouncy."*
- *"The Arabic sounds translated."* (it gets rewritten in the dialect, not re-translated)
- *"Give me 3 more cover options."* · *"Try hook #4 instead."* · *"Shorter: 10 seconds."*
- *"Make the carousel version of this Reel."* · *"Now the Story sequence that points to it."*

Every change goes through the same checks before it comes back (lint 0 errors, loudness, cover test).

---

## 6. Example prompts (copy and adapt)

```
What should I post for clinic owners this month? Here are screenshots of 3 competitors' Reels tabs.
Write 10 hooks for a Reel about renting an office by the shift, and pick the best.
Make a 15 s Reel: "your office is empty 4 days a week". English and Arabic, goal: sends.
Turn these notes into a 7-slide carousel for saves, Arabic only: <notes>
Cover + caption for my Reel about pricing per hour. Here are my last 6 posts for the grid test.
Story sequence for tomorrow: a poll, 2 points, a link sticker to the app.
Overlays for my CapCut edit: a section title "Part 2", a counter to 12 hours, a comparison card. Arabic.
Here's a voice memo. Make this week's Reel, carousel and Stories from it.
Here are this week's Insights. What worked, what didn't, what should I post next?
How did our posts do this week? (ProHost: reads Insights itself)
Make our next grid post: psychologists, DM us ROOM. Match the grid.
Turn this clinic video into a 20 s Reel with titles. Here's the file.
Plan the next 6 posts for coworking spaces and show them in the grid.
Show me the publish plan, then publish post19 when I say so.
```

```
بدّي Reel مدّتو 15 ثانية عن "مكتبك فاضي 4 أيام بالأسبوع"، بالعربي واللبناني، الهدف إنّو الناس تبعتو لبعض.
اعملّي carousel من 7 صفحات عن تسعير المكتب بالساعة، الهدف الـ saves.
اكتبلي caption للـ Reel تبعي وصمّملي الـ cover، وهيدي آخر 6 posts عندي.
```

---

## 7. Where things are

| Path | What |
|---|---|
| `projects/<date>-<slug>/` | one folder per job: `brief.md`, `research.md`, `hooks.md`, `caption.md`, `script.md` + `shots.json`, `slides.md` + `carousel.html`, `story.md`, `cover.html`, `scene.html`; `out/` has the renders (not committed) |
| `projects/example-3-mistakes/` | a complete worked example: brief, scored hooks, AV script, shots, Reel cover, caption, carousel |
| `templates/` | `reel-9x16.html` (14 s Reel using every technique), `carousel-4x5.html` (6-slide carousel) |
| `kit/` | the engine and tools (commands below) |
| `remotion/` | `Explainer` (voice-led Reel) and the transparent overlays |
| `voice/` | `prohost.md`, `TEMPLATE.md` for your own |
| `ideas/` | `inbox.md` (raw notes), `bank.md` (extracted ideas) |

---

## 8. What the checks mean

| Check | Pass | What it catches |
|---|---|---|
| Lint (`_lint.json`) | 0 errors; warnings explained or fixed | overlapping or clipped text, text off the frame or under Instagram's buttons, text too small or on screen too briefly to read |
| Contact sheet (`_sheet.png`) | Claude has looked at it | anything the lint can't judge: balance, hierarchy, empty frames |
| Loudness | about -14 LUFS, true peak ≤ -1.5 dB | too quiet next to other Reels, or distorted |
| Cover test (`_covertest.png`) | words read in the grid tile; nothing under the buttons; caption line hooks | covers that die in the grid |
| Safe zones | text inside: Reel top 250 / bottom 450 / left 70 / right 150 px; Story 250 top and bottom; post 60 / 70 px plus the grid crop | text hidden by the UI |

---

## 9. Rules that always apply

- No AI presenter, synthetic people or invented testimonials; nothing generated that pretends to be real.
- ProHost offers, prices and codes only from `functions/src/billing/offerClaims.ts`; when in doubt, no price.
- Arabic is written in the dialect, not translated; numbers stay left-to-right.
- Music must be licensed for Instagram; the sound effects in `kit/sfx.js` are ours.
- Never copy a competitor's script, footage, graphics or cover; learn the pattern.
- Renders are delivered as files, never committed.

---

## 10. Commands (if you want to run things yourself)

```bash
cd marketing/studio
# Reel (HTML kit)
node kit/render.js projects/<p>/scene.html --preview --lint               # stills + sheet + lint: seconds
node kit/render.js projects/<p>/scene.html --lint --strict --blur auto    # final MP4 with motion blur
node kit/mix.js projects/<p>/out/scene.mp4                                # sound effects, -14 LUFS → scene_mix.mp4
node kit/contact.js projects/<p>/out/scene_mix.mp4 --safe vertical        # check the delivered file
# Arabic: the same page with ?lang=ar, e.g. "projects/<p>/scene.html?lang=ar"

# New project from the grid templates
node kit/new.js carousel "pricing by the hour"                            # → projects/<date>-pricing-by-the-hour/

# Carousel / single post
node kit/carousel.js projects/<p>/carousel.html --jpg                     # slides + sheet + grid crop + lint
node kit/carousel.js "projects/<p>/carousel.html?lang=ar"

# Cover / post still and the cover test
node kit/render.js projects/<p>/cover.html --preview --stills 0
node kit/covertest.js projects/<p>/out/cover_t00.00.png --caption "First line…" --handle you \
     --grid ../live/post01.jpg,../live/post02.jpg --reels old-reel-cover.png

# Footage → Reel
node kit/reframe.js clip.mp4 --start 3 --end 23 --mode crop --focus 0.4 --overlay out/section.mov@0.3 --cover 1

# Remotion (voice-led Reel, overlays)
cd remotion && npm install
npx remotion render Explainer out/reel.mp4 --props=../projects/<p>/shots.json
node ../kit/mix.js out/reel.mp4 --keep-audio --no-sfx                     # normalise to -14 LUFS
npx remotion render SectionTitle out/section.mov --codec=prores --prores-profile=4444 \
     --pixel-format=yuva444p10le --image-format=png --props='{"number":"02","kicker":"Part","title":"Pricing","lang":"en"}'
```

---

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| Instagram shows a black or wrong cover | set it by hand: Edit cover → Add from camera roll → `cover.png` |
| Carousel slides got cropped | all slides must be the same size; ours are 1080×1350, keep "original" shape when selecting |
| Overlay shows a black box in the editor | use the `.webm` or the PNG sequence instead of the `.mov` |
| Arabic letters look disconnected | it was split into letters somewhere; tell Claude, it's a bug (the kit never splits Arabic) |
| Reel sounds quieter than others | ask for the mix (`mix.js`); Remotion renders need `--keep-audio` |
| "Instagram can't be opened" | expected: Claude can't log in to Instagram; send screenshots instead |
| A render looks different on the phone | send a screen recording; Claude checks the frame and the safe zone |
