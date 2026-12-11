# Instagram content studio (`marketing/studio/`, `.claude/skills/`)

Read before touching `marketing/studio/`, `marketing/social/captions.json`, `marketing/live/`, the studio skills, or the
Maintenance tasks `igmedia`, `igpublish`, `iginsights`. The full list of what the studio can do is
`marketing/studio/CAPABILITIES.md`; keep it current whenever a skill, tool, template or task is added or changed.

## Rules

- Start every content job with the `content-studio` skill; it routes to the 14 specialists.
- Every still (Reel cover, feed post, carousel, Story frame) uses the @prohost.app grid look by default
  (`marketing/studio/kit/grid.css`, skill `instagram-grid`): flat navy `#001f4e` or paper `#fefefc`, the mark +
  "ProHost" top-left, Inter 800 headline, one 270 x 7 orange `#fd631d` rule, one orange block (CTA block on navy, band
  on paper). No photos, gradients or orange headline words. Only the owner can ask for another look.
- Navy and paper alternate with the newest live tile: run `covertest.js --grid ../live/post01.jpg,…` and follow its
  `rhythm:` line. Refresh `marketing/live/` with Maintenance `igmedia` when the grid may have changed.
- Lint 0 errors and 0 warnings on every export, English and Arabic, before delivery.
- Publishing is outward-facing: `igpublish` with an empty code (dry run) any time; with an item id only after the
  owner's explicit "publish <id>" in the conversation. Never twice (`ig_stats/published` guards it).
- Images for the API are JPEG (`carousel.js --jpg`); `igplan.js` refuses PNG. Videos are H.264 + AAC MP4.
- `iginsights` and `igmedia` are read-only and may run any time; they commit `marketing/live/` to the branch they run on.
- Offers and prices only from `functions/src/billing/offerClaims.ts`; the grid avoids prices on purpose. No AI
  presenter, synthetic people, invented testimonials or numbers (same rules as `docs/claude/agent.md`).
- The Instagram token never enters a session, file, log or chat; it lives in GitHub secrets and `app_config/instagram`.
- Don't edit `marketing/social/post.css` / `story.css` to restyle new work: they render the live posts. New work uses
  `grid.css`.

## How it runs

- This container's proxy blocks `graph.instagram.com` (CONNECT 403): Instagram calls run only in the Maintenance
  workflow, dispatched with `gh api … /dispatches -f ref=<branch> -f 'inputs[task]=…' -f 'inputs[code]=…'`; read the
  job log's `##[notice]` lines. Workflow id 375598044.
- The workflow has one concurrency slot (`production-maintenance`): a second dispatch cancels the queued first one.
  Dispatch one task, wait for it to complete, then the next.
- `scripts/maintenance/igplan.js` is the pure plan (image, carousel 2-20, Reel with cover or thumb offset, Story); test
  it with node before a run. `igpublish` HEAD-checks every file at `https://pro-host.tech/social/<file>`, creates
  carousel children first, waits for video processing up to 10 minutes, retries once without `alt_text` if refused.

## Lessons (3 Dec 2026)

- A 9:16 cover shows in the grid as the middle 1080 x 1440 (y 240-1680); the Reels UI covers the top 250, bottom 450
  and right 150. Grid covers keep text in y 300-1470; the paper band starts at y 1320 and holds one line.
- In Arabic the Reels buttons stay on the right: right-anchored text on covers keeps a 150 px right margin
  (`:root[dir=rtl] .g-cover`). Cairo's taller lines push bands and CTAs past the safe zone: shorten the copy or tighten
  the line height rather than shrinking the type.
- ffmpeg's `drawbox` does not write alpha: build test overlays from an RGBA PNG (`-loop 1 … -c:v prores_ks -profile:v 4444`).
- The first `iginsights` snapshot showed likes far above reach (e.g. 661 likes, 11 accounts reached) and account
  engagement above reach: likes on these posts don't reflect the posts' own audience. Judge content on reach, save %,
  share % and follows.
- Owner approval of a batch: one private artifact page with every ready item (preview, caption, hashtags, alt text, link,
  item id, date) and Approve / Ask for changes saved in its database (`approvals/<item id>`). The first one is
  https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8 (December kit). Read decisions with ArtifactData. An approval there is
  not a publish OK: publish only on "publish <id>" in the conversation. Videos made to post by hand (the December kit) are not in
  `captions.json`; add them there and their files in `public/social/` before `igpublish` can post them.
- Grid-look covers for videos whose own cover is the hook frame: one cover per concept and language, with the theme
  set by the posting order (`projects/2026-12-03-kit-december-grid-covers/cover.html?c=…`).

## LinkedIn (5 Dec 2026)

- The LinkedIn plan lives in `marketing/linkedin/plan.py` (the single source): it writes `README.md`, `plan.json` and, with
  `--site <dir>`, the owner's artifact (template `page.html`, ticks in the db `ticks` collection). Change a caption, date or
  link there and re-run; never edit README.md by hand. Owner, 5 Dec: never use Orshot; post natively until the API is approved.
- LinkedIn captions never say "link in bio": the link goes in the post text with `utm_source=linkedin`. The December kit videos
  say "Link in bio" in the narration and on an end-card pill, so LinkedIn gets cuts from `marketing/linkedin/licut.py` (cut at the
  pause before that line, feathered patch over the pill from a pill-free frame, audio fade, 1.4 s frame hold). Images whose CTA
  says "link in bio" get `marketing/social/li_post*.html` copies with a comment CTA.
- Page assets: the paper logo is the primary (the navy logo's blue check loses contrast); cover safe area is the middle of
  2256x382 (the logo covers the bottom left on desktop). PDF documents are 1080x1350 slides from grid-look HTML
  (`projects/2026-12-05-linkedin-page/`, `make-pdf.py`).
- Captions name no country or city; the Page location field (Beirut, Lebanon) is the only place a place is named.

## Calendar tasks and the content desk (5 Dec 2026)
- The owner's content pages are linked to his Tasks system (Google Calendar events in the rollover format of the Task Snooze artifact
  https://claude.ai/artifact/UgKnYzBwpNZyjcXFTDSuCK): ProHost on LinkedIn (14 tasks: Page setup, founder post, P1–P12), ProHost on
  Instagram (review task + one task per posting day) and ESPY Donors Management (one task per funder that needs action, category ESPY).
- Shared code `tools/tasksync/tasksync.js` (tests `tasksync.test.js`, run in CI): the pages inline it (`plan.py --site`, the approval page's
  `assemble.js`) and call Google Calendar through the artifact `mcp` capability as the owner, so a tick, an approval or a Posted mark
  updates its task at once. Each page keeps `cal/<key>` = {eventId, sig, planDue, done} in its db; an unchanged task costs no call.
- Rules: the page owns the plan text and its done state; Calendar owns the date (rollover and Postpone move it; the page moves it only
  when the plan date itself changes); a task the owner closed (✅) in Calendar stays closed until the page reopens it; a deleted event is
  never re-created; anything a helper appends after the "Sync key" line is kept. Never write ticks, approvals or Posted marks for the owner.
- Instagram day tasks open the Posted box only when every item of that day is approved by the owner (db `posted/<date>`).
- Content desk: session `session_01PcAGkiP9kgkxcVkhZUwQwC` (sonnet, ProHost repo) with the poke-only scheduled task
  `trig_01PcC2pkKyfR6yWYZNNdMqoN`. A LinkedIn Scheduled/Live tick or an Instagram Posted mark fires it with "CONTENT REPORT v1" + JSON; the
  desk writes a plain explanation and runs Maintenance `contentfeed apply <base64>`, which upserts `app_config/agent_content`. The adapter's
  `knowledge` op appends the live items to the release notes, so the social agent knows what people saw (Instagram and WhatsApp alike).
- Lesson: the approval page's source lived in `marketing/kit-december/approval/` until 10 Dec; since then it is
  `marketing/red-december-boost/approval/` (build.js for media + items.json, assemble.js for the HTML, `page.*` sources). `site/` is not
  committed; build it in the scratchpad.

## Red December boost ad and grid row (10 Dec 2026)
- Offer wording: the free period is 12 months and only the code ends on 31 Dec. Write "use the code by 31 Dec", never "free until 31 Dec"
  (the first draft said that and was corrected before delivery).
- Loudness: the AAC encode adds about 0.5 dB of true peak after loudnorm, so `mix.js` now aims the limiter at `--tp -2.5` and warns when
  the file still measures above -1.5 dB. Re-measure the delivered copy, not only the mix log.
- Motion blur: SVG elements have no offsetWidth; `motion.js` measures them with getBoundingClientRect. Before the fix, moves on SVG
  targets rendered with no blur.
- Arabic: a rotated stamp mirrored in RTL crossed the right safe line (150 px, physical even in RTL). Give the RTL rule its own
  transform-origin and margin, then run `--preview --lint` again.
- Grid row ("triptych"): three 1080x1350 `.slide`s in one page, in grid order left to right (`?lang=ar` mirrors it), exported with
  `carousel.js --jpg`. Each tile reads alone in the feed; one orange element (a ribbon at the same height on all three, the bow on the
  middle tile) carries the picture across. Keep it horizontal so the grid's 34 px side crop never breaks it, and alternate navy | paper |
  navy against the current top row. The row preview crops each tile to 3:4 (x 34-1046) and puts them side by side.
  Post right to left (03, then 02, then 01) so the row reads left to right, all three on the same day, one language set, nothing pinned.
- Boost ads are posted and boosted by the owner (Ads Manager or the Boost button); the page offers no "publish" for them (`selfOnly` in
  TaskSync) and the ad's link line is "Ad link" (`linkLabel`) with `utm_medium=paid_social`.

- Posted 11 Dec through `igpublish` (owner's OK in chat): English set, bilingual captions, 03 then 02 then 01, checked with `igmedia`.
  If a dispatch helper can't find the new run's id, list the Maintenance runs (`actions/workflows/maintenance.yml/runs`) and read the
  newest log before dispatching again: a publish that looked lost had gone through.

## Red December Christmas banner: one picture across the row (11 Dec 2026)
- The owner rejected the first grid row (rdgrid1-3): "each tile reads alone, nothing Christmas, pale and basic, like
  the posts we already have". A grid banner is **one continuous picture**, not three posts that each stand alone, and a
  seasonal banner may leave the flat grid look (gradients, light, shadows, a display face) while keeping the brand
  colours, the mark and Inter. Show many finished samples (the owner asked for 20+) and let the owner pick.
- Geometry: draw one `.pano` of 3104 × 1350 and cut it with `kit/banner.js`: post i = x `i*1012 … i*1012+1080`; the
  grid shows each post's centre 3:4 (x 34-1046 of it), so the visible strips meet exactly at x 1046 and 2058. Text
  never crosses a seam (±10 px) or sits in the 34 px bleed; the lint also fails text wider than its box (a clip-path
  tag hid the last letter of the code in the first try). Read `-row.jpg` and `-profile.jpg`, not only the panorama.
- Concepts are self-contained HTML pages in the project's `concepts/` on the shared `banner.css` + `shell.js` (seeded
  random, snow, stars, bulb strings, `?guides` overlay). Samples go to the owner on an artifact gallery page with the
  row and the phone view of each; renders stay in `out/` (git-ignored).
- The pick (12 Dec): sample 12, torn wrapping paper (`concepts/c12-torn-paper.html`), posted as rdxmas3/2/1. To replace a
  row, publish the new three first; the owner then archives the old three in the app (the API can't). Removing exactly three
  posts moves everything older up one whole row, so the grid stays aligned in either order.
- Never put a year on the free year ("PREMIUM 2027", month pages marked 2027): it reads as a calendar-year promise, while the
  free year starts when the host subscribes.

## Red December ad v2: Lebanese words, Lebanese voice, 3D (10 Dec 2026)
- The owner's words (now in `voice/prohost.md` and the `arabic-rtl-copy` skill): a week is **أسبوع**, never جمعة (Friday); months as
  Lebanon says them (**ديسمبر**, never كانون الأوّل); never "studio" / ستوديو (the rolling word is office → space → clinic). The voice
  file itself had taught "بالجمعة" and "studio": fix the source, not only the post.
- The offer must say what is paid: "Listing your space is the only part you pay for", then the free year. Add the light aside
  "Looking for a clinic? Booking is always free." (approved claim "Booking is free. Hosting is Premium.").
- Lebanese accent: Chirp 3 HD has no Lebanese voice and Gemini-TTS needs Vertex, which stays off. The Arabic ad uses ElevenLabs v4
  voice **Fadi** (Levantine) through Creative Claw, a paid tool, used with the owner's OK (one take, 11 credits; the estimate said 6
  because full tashkeel adds characters). Write the lines with full tashkeel and no `language_code` for mixed Arabic/English.
- ElevenLabs word timings ran ~0.3 s late against the real audio: take line and word times from `ffmpeg silencedetect` on the voice
  file (-36 dB, 0.06 s finds the gaps between words), never from the provider's timestamps.
- 3D in the kit (`reel.html` of the project is the example): one `#stage` with `perspective` holds every scene as a full-screen face;
  a single `S.loop` sets each face's transform from t (cube turn `translateZ(-540px) rotateY(a) translateZ(540px)`, vertical cube with
  960, fly-through, card flip, door swing with a spring). Hide off-screen faces with `display: none`, not `visibility`: a child that
  sets `visibility: visible` (pills, coins, blocks) shows through a hidden parent.
- `overflow: hidden`, `filter`, `opacity` and a 2D transform flatten `preserve-3d`: give each 3D object its own perspective box inside the
  scene. Tween presets (`S.in`) are 2D and go on an outer wrapper; the 3D transform on an inner one. Extrusion = 7-12 copies behind
  the face (`translateZ(-k*4px)`, darker the further back), with `data-lint-ignore` on copies that carry text. A `%`-height child of
  an inline `<span>` gets 0 height: give 3D containers `display: block`.
- Lint and perspective: a turning face's text boxes are trapezoids whose bounding boxes overlap the next line, so faces carry
  `data-lint-ignore` only while they turn, fly or flip (and the stamp while it slams in); every settled frame is still checked.
- Motion blur for 3D: `S.speed((t, dt) => px)` (new in `motion.js`) reports what `S.custom` / `S.loop` moves; the renderer adds
  sub-frames for it like for tweens and the camera.
- The lint checks text against text, not against pictures: the 3D clock's top sat on "every day." in the first final render with 0
  errors. Look at the hook frames yourself (the clock now sits at top 1100); keep dates on one line with `&nbsp;` ("31&nbsp;Dec.").
- A peaky voice (Fadi's stressed words, up to ~7 dB over the rest) left the Arabic mix at -15.3 LUFS: linear loudnorm stops raising the
  gain when the loudest peak reaches the ceiling, and a higher `--tp` barely helps. `mix.js` now limits the premix peaks first
  (lookahead `alimiter`, no auto level) when the linear gain would pass the ceiling, then measures again; it prints how much it took off
  ("premix peaks limited by up to 5.3 dB") and warns above 6 dB. `--no-pre-limit` turns it off. Quieter effects did not change it: the
  peaks were the voice.

## Meta ad campaigns (10 Dec 2026)
- `marketing/meta-ads/` (README, `campaign.json`, `create.js`) turns the finished ads into campaigns in the owner's ad account, all
  PAUSED; the owner edits budget, audience and dates in Ads Manager and publishes. Spending money is always the owner's step.
- Meta has no API for the setup: the App Dashboard app (Android package + class, iOS bundle + store ID), the authorised ad account,
  the Facebook Page and the Instagram link are the owner's browser steps. The token (Graph API Explorer, extended to ~60 days in
  the Access Token Debugger) is saved by the owner in the environment's settings, never in chat: a network secret for
  `graph.facebook.com` (+ `graph-video.facebook.com`) that the proxy adds, or `META_ACCESS_TOKEN`, which `create.js` hands to curl
  through stdin. The secure credential form (request_credential) was not offered in this session (10 Dec).
- Network: Meta's hosts are not in the Default environment. This session moved to the personal environment "ProHost" (Meta API,
  video upload and docs hosts added). Meta's docs read as text at `developers.facebook.com/documentation/ads-commerce/…/*.md`
  (index: `…/ads-commerce/llms.txt`); the API was v27.0 on 10 Dec 2026.
- Without the Meta SDK: Android install ads run but Meta can't measure installs (the script asks for install optimisation and falls
  back to link clicks); iPhone install ads are refused (SDK 8.0+ or a measurement partner needed), so iPhone gets a traffic campaign
  to pro-host.tech/reddecember, whose top button opens the App Store with the code. App ads need a Facebook Page.
- `create.js` calls the API through curl (Node's fetch ignores the proxy), sends no token, looks every object up by name and keeps
  IDs (no secrets) in `state.json`, so `--apply` can run again after a fix without duplicates.
- The Meta app is **ProHost, App ID `2128164094482376`** (owner registered it 10 Dec 2026; `campaign.json` `app.metaAppId`, which
  `create.js` uses by default). Meta's Graph API can't create an app or set its store IDs, ad accounts or Live mode (it updates
  only URLs and emails, with the app secret), so those stay the owner's steps. App Dashboard save errors seen: Bundle ID is a
  tag field (press Enter), and App domains must be empty unless a Website platform with that Site URL exists.
- Small budgets: Meta's minimum is per ad set per day (v27.0: 0.50 USD with lowest-cost bidding billed on impressions, 1 USD for
  accounts in some countries, 40 USD if billed on app installs), and it applies to lifetime budgets day by day. Lifetime budgets
  need fixed start and end times, so `create.js` saves the schedule in `state.json`; with one language, skip the locale split.
- First run lessons (10 Dec): the owner has two ad accounts; `/{app-id}/authorized_adaccounts` shows which one the app is
  authorised for (`act_39539665`, portfolio "prohost_app"). The Page is "Pro Host" (with a space). Meta appends a date and hash
  to creative names and refuses `CONTAIN` filters on adcreatives, so creative IDs live in `state.json`. `POST /ads` can answer
  code 31 "Please authenticate your account": a security checkpoint only the owner clears in Ads Manager; campaigns, ad sets and
  creatives can still be made, so a re-run then only adds the ads. If the owner pastes a token in chat (their choice), use it from
  a mode-600 scratchpad file, never echo it, and revoke it (`DELETE /me/permissions`) when the job is done.
- A campaign's objective is fixed at creation: changing it means a new campaign. Without the Meta SDK, an iPhone App promotion
  ad set is accepted but Meta rewrites its `user_os` to `iOS_ver_2.0_to_14.4` (almost no reach); iOS 14+ campaigns
  (`is_skadnetwork_attribution`) fail at the ad set with 2446981 "SKAdNetwork not ready". Say so before the owner spends on it.
- A Graph API Explorer token belongs to whichever Meta app was picked there: on 10 Dec it was the owner's older "ProHost" app
  (1093510090069240), not 2128164094482376. `DELETE /me/permissions` removes the owner's authorisation of that app; the studio's
  Instagram-login token (graph.instagram.com) is separate, and `igmedia` proves it still works after a revoke. Ads that are
  drafts in Ads Manager are invisible to the API until published.

## YouTube Pro Host guide videos (10 Dec 2026)

Owner request: short, fast how-to videos for Pro Hosts from real app screens, two topics (sign-in → published listing;
requests, Manage, edit and price, Renting Progress, revenue), English and Lebanese Arabic, YouTube Shorts 1080×1920 and
landscape 1920×1080: 8 files. Project `marketing/studio/projects/2026-12-10-youtube-pro-host-guide/` (`guide.html` renders
any cut from `?v=1|2&fmt=short|wide&lang=en|ar`; `beats.js` holds the shots, `prep.py` masks the screens, `youtube.md` the
titles, descriptions, chapters and tags).
- **Real screens come from the Design Screenshots workflow** with `data=tutorial` (test-only `TutorialData.kt`: neutral titles,
  no place names, no retired offers; four screens exist only in this mode: `pro_host_welcome`, `publish_success`,
  `drawer_host`, `accept_booking`). Dispatch with `gh api …/design-screenshots.yml/dispatches` (`only`, `store_as`, `data`),
  fetch with `scripts/migration/fetch_ref.py <name> <dir>`. A failed screen leaves `<screen>_<variant>.error.txt`.
- A tap on text that also appears on the page behind a sheet hits the page: `Tap.LastLiteral` taps the last match (the sheet's).
- **Mask before use.** `prep.py ocr` reads each screen three ways (ara+eng page layout; English page layout for Arabic digits
  and "$"; English sparse, psm 11, for small numbers) and `prep.py build` blurs every amount, place name and phone number.
  The sparse pass reads Arabic words as "$0555"-like numbers: drop those with `IGNORE` boxes. OCR misses dimmed text (the page
  behind a sheet) and some Arabic "0$": add `MANUAL` boxes. Re-OCR of the masked images can't prove a mask (it misses the
  same things): look at a gridded sheet of every masked screen.
- **Camera: zoom the whole phone, never crop inside the screen** (the first try cut the app's text at the sides). The phone
  scales and pans vertically inside its region with soft top and bottom fades; Shorts zoom harder (×2.2 of the beat's zoom,
  max 1.72) than landscape (×1.6, max 1.48). Rings, highlights and notes divide by the zoom so they keep their size.
- One voice per video and language serves both formats. English: Chirp 3 HD Achird (`voiceover.yml`, `ytg_en.json`).
  Arabic: ElevenLabs Fadi through Creative Claw (paid; re-takes per line add up: 52 credits used where about 30 were
  approved, so ask before any re-take). Arabic files start at 0 and are mixed with `--voice-at 0.3`.
- Our voice and captions never say "room" or "studio" (the app's own text still does; DECISIONS.md, 10 Dec). Tabs and titles
  that the Arabic app shows in English are said in English. YouTube chapters: first at 0:00, at least three, each ≥ 10 s.
- Robolectric has no map: the wizard's map placeholder notice is painted over (`PATCH` in `prep.py`).
