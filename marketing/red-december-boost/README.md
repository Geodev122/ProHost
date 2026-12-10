# Red December: boost ad + grid row (10 Dec 2026)

The finished files to post. They replace the December kit (`../kit-december/`), which the owner cancelled on 10 Dec 2026
before anything from it was posted. Sources, hooks, script, captions and checks are in
`../studio/projects/2026-12-10-red-december-boost/`; the owner approves on the page "ProHost on Instagram"
(https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8, source in `approval/`).

Offer (from `functions/src/billing/offerClaims.ts`, `RED_DECEMBER`): code **REDDECEMBER**, the first year of Premium free for new
hosts (1 listing, yearly plan, renews yearly unless cancelled); the code works until 31 December 2026. Never write "free until
31 December": the free period is 12 months, and only the code ends on 31 December.

## Files

| File | What | Use |
|---|---|---|
| `ad-en.mp4` | Boost ad, English narration, 20.1 s, 1080×1920, -14.6 LUFS, true peak -1.7 dB | Ads Manager (or post as a Reel and Boost) |
| `ad-ar.mp4` | The same ad, Lebanese Arabic narration, 21.3 s, -14.3 LUFS, true peak -2.2 dB | Ads Manager, Arabic audience |
| `cover-en.jpg`, `cover-ar.jpg` | Grid-look covers (navy), 1080×1920 | the Reel cover if it is posted |
| `grid/en-01..03.jpg` | Grid row, English set, 1080×1350 | three single-image posts |
| `grid/ar-01..03.jpg` | Grid row, Arabic set (mirrored: the hook is on the right) | three single-image posts |
| `grid/profile-preview-en.jpg`, `-ar.jpg` | The profile with the new row over the 9 live posts | checking only, never posted |

Files 01 to 03 are numbered in grid order, left to right, in both sets.

## Posting

- **The ad.** Boosting is paid, so only the owner starts it. Best: Ads Manager with the video uploaded (no post on the grid, so the row
  stays intact); placements Instagram Feed + Reels; one ad per language, each to its own language audience; until 31 Dec at the
  latest. Button "Learn more" or "Download", link
  `https://pro-host.tech/reddecember?utm_source=instagram&utm_medium=paid_social&utm_campaign=red_december&utm_content=boost_en`
  (`boost_ar` for Arabic). Primary text, headline and alt text: `caption.md` in the project.
- **The grid row.** Post one set only (English or Arabic), as three separate single-image posts, file **03 first, then 02, then 01**,
  a minute or two apart; nothing pinned above them and nothing else in between, or the picture breaks. Bio link that evening:
  `https://pro-host.tech/reddecember?utm_source=instagram&utm_medium=post&utm_campaign=red_december&utm_content=grid_row`.
- If the ad is posted as a Reel and boosted instead, post it **before** the grid row so the row stays on top.
- Through the API (`igpublish`) only after the owner's explicit OK for that item: the tiles would first need `captions.json` entries.
