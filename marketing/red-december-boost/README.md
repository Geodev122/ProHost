# Red December: boost ad + grid row (10 Dec 2026)

The finished files to post. They replace the December kit (`../kit-december/`), which the owner cancelled on 10 Dec 2026
before anything from it was posted. Sources, hooks, script, captions and checks are in
`../studio/projects/2026-12-10-red-december-boost/`; the owner approves on the page "ProHost on Instagram"
(https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8, source in `approval/`).

Offer (from `functions/src/billing/offerClaims.ts`, `RED_DECEMBER`): code **REDDECEMBER**, the first year of Premium free for new
hosts (1 listing, yearly plan, renews yearly unless cancelled); the code works until 31 December 2026. Never write "free until
31 December": the free period is 12 months, and only the code ends on 31 December.

## Files

Version 2 (10 Dec 2026, owner's notes): Lebanese voice for the Arabic, أسبوع (never جمعة) and ديسمبر (never كانون الأوّل),
"listing your space is the only part you pay for, and this December it's free", a light "looking for a clinic? booking is always free",
and 3D motion (a word prism, a 3D week board, cube turns, an extruded 12, a door-swing end card). The English ad got the same changes.

| File | What | Use |
|---|---|---|
| `ad-en.mp4` | Boost ad v2 (3D), English narration, 24.9 s, 1080×1920, -14.1 LUFS, true peak -2.2 dB | Ads Manager (or post as a Reel and Boost) |
| `ad-ar.mp4` | The same ad, Lebanese voice (Fadi) and Lebanese words, 28.0 s, -14.4 LUFS, true peak -1.8 dB | Ads Manager, Arabic audience |
| `cover-en.jpg`, `cover-ar.jpg` | Grid-look covers (navy), 1080×1920 | the Reel cover if it is posted |
| `grid/en-01..03.jpg` | Grid row, English set, 1080×1350 | three single-image posts |
| `grid/ar-01..03.jpg` | Grid row, Arabic set (mirrored: the hook is on the right) | three single-image posts |
| `grid/profile-preview-en.jpg`, `-ar.jpg` | The profile with the new row over the 9 live posts | checking only, never posted |

Files 01 to 03 are numbered in grid order, left to right, in both sets.

## Posting

- **The ad.** Boosting is paid, so only the owner starts it. Prepared campaigns (paused) and the Meta setup: `../meta-ads/README.md`.
  Otherwise: Ads Manager with the video uploaded (no post on the grid, so the row
  stays intact); placements Instagram Feed + Reels; one ad per language, each to its own language audience; until 31 Dec at the
  latest. Button "Learn more" or "Download", link
  `https://pro-host.tech/reddecember?utm_source=instagram&utm_medium=paid_social&utm_campaign=red_december&utm_content=boost_en`
  (`boost_ar` for Arabic). Primary text, headline and alt text: `caption.md` in the project.
- **The grid row.** Post one set only (English or Arabic), as three separate single-image posts, file **03 first, then 02, then 01**,
  a minute or two apart; nothing pinned above them and nothing else in between, or the picture breaks. Bio link that evening:
  `https://pro-host.tech/reddecember?utm_source=instagram&utm_medium=post&utm_campaign=red_december&utm_content=grid_row`.
- If the ad is posted as a Reel and boosted instead, post it **before** the grid row so the row stays on top.
- Through the API (`igpublish`) only after the owner's explicit OK for that item. **Posted 11 Dec 2026** (owner's OK in chat): the
  English set as `captions.json` rdgrid3, rdgrid2, rdgrid1 (files `public/social/grid_red_december_1..3.jpg`), bilingual captions.
- **Replaced 12 Dec 2026** at the owner's request by a Christmas banner, one picture across the row: sample 12 "Torn wrapping
  paper" of 22 (`marketing/studio/projects/2026-12-11-red-december-xmas-banner/`), posted as `captions.json` rdxmas3, rdxmas2,
  rdxmas1 (files `public/social/xmas_red_december_1..3.jpg`). The owner archives rdgrid1-3 in the app.
