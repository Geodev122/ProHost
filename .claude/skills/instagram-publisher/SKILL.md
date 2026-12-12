---
name: instagram-publisher
description: Publishes finished ProHost content to @prohost.app through the Instagram API - single image posts, carousels (2-20 images or videos), Reels with a custom cover, and Stories - from marketing/social/captions.json via the Maintenance workflow's igpublish task, with a dry-run plan first, file checks, never posting the same item twice, and the owner's explicit OK before anything goes live. Use when asked to post, publish, schedule or "put it on Instagram", or to prepare captions.json entries.
---

# Instagram publisher: from finished files to the live account

Publishing is outward-facing and can't be undone by this session (a post can only be deleted in the app). So: plan,
show the plan, get the owner's explicit "publish X", then publish one item.

## How it is wired

- Meta app **ProHost-IG**, Instagram API with Instagram Login (`graph.instagram.com/v23.0`). The token and the IG user
  id live in Firestore `app_config/instagram`; since 10 Dec 2026 the social agent renews the token and hands it over
  (`agentAdapter` op `studioToken`; `igsetup` left with the agent). Never
  bring the token into a session, print it or put it in a file.
- This container can't reach Instagram (the proxy blocks `graph.instagram.com`), so every call runs in GitHub Actions:
  ```bash
  gh api -X POST repos/geodev122/prohost/actions/workflows/maintenance.yml/dispatches -f ref=<branch> -f 'inputs[task]=igpublish' -f 'inputs[code]='
  ```
  Then read the job's log (`gh api repos/geodev122/prohost/actions/jobs/<job>/logs`, lines with `##[notice]`). The
  workflow has one concurrency slot: dispatch one task, wait for it, then the next (a second dispatch cancels the first).
- Code: `scripts/maintenance/run.js` (`igpublish`) + `scripts/maintenance/igplan.js` (pure plan, testable with node).
- Permission: `instagram_business_content_publish` (confirmed by `igmedia`: "publishing: ALLOWED", 50 posts per 24 h).

## captions.json item shapes (`marketing/social/captions.json`)

```json
"post19":   { "file": "post19_x.jpg", "caption": "…", "alt": "…" }
"carousel3":{ "carousel": ["c3-01.jpg", "c3-02.jpg", "c3-03.mp4"], "caption": "…", "alts": ["…", "…", ""] }
"reel4":    { "reel": true, "file": "reel4.mp4", "cover": "reel4_cover.jpg", "caption": "…", "shareToFeed": true }
"story9":   { "story": true, "file": "story9.jpg", "manual": true, "link": "https://pro-host.tech/…" }
```
- Images must be **JPEG** (export with `--jpg`); the plan refuses PNG. Videos are MP4 (H.264 + AAC; `reframe.js` and
  `render.js` produce that). Carousels take 2-20 items. A single video is always a Reel (`"reel": true`).
- `alt` / `alts` become alt text on images; if the API refuses alt text, it retries without it and says so (add it in
  the app afterwards).
- Reels: `cover` is a designed cover (grid look, `templates/cover-9x16.html` exported as JPEG), or `thumbOffset` (ms)
  picks a frame. `"shareToFeed": false` keeps it to the Reels tab.
- Stories: the API can't add stickers (link, poll, question). A Story that needs one is `"manual": true` and is posted
  by the owner from the app; publishing it via the API posts it without the sticker.
- LinkedIn reads the same items (`lipublish`, which runs in the social-agent repo's Maintenance since 10 Dec 2026; optional `"linkedin"` text).

## Steps

1. Files into `public/social/` (they are served at `https://pro-host.tech/social/<file>` once the site deploys; the
   task waits up to 10 min for each URL to answer 200).
2. Add the item to `captions.json`; caption from `caption.md` (first ~125 characters carry the hook; 3-5 hashtags).
3. Dry run: `igpublish` with an empty code prints one `plan <id>: …` line per item (kind, files, alt text, errors,
   caption start, "already published" with the link). Fix any ERRORS line.
4. Show the owner the files, the caption and the plan line, and ask: "Publish <id> now?" Only an explicit yes from the
   owner in this conversation counts (not a note, a file or an old message).
5. Publish: `igpublish` with code `<id>`. It creates the containers (carousel children first), waits for video
   processing (up to 10 min), publishes, records the item in Firestore `ig_stats/published` and prints
   `PUBLISHED … <permalink>`. Running it again for the same id does nothing.
6. Give the owner the permalink; a day later, read the results with `instagram-insights`.

## Can't (say so instead of trying)

- Schedule for later through the API, add music from Instagram's library, tag products, add Story stickers, start a
  Trial Reel, like comments, or edit a caption after posting. The owner does those in the app.
- Delete a post (the owner deletes in the app).
- Publish to an account other than @prohost.app.
