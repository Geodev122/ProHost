# Play Store listing text (ASO)

`en-US.txt` and `ar.txt`: paste into Play Console › Grow users › Store presence › Main store listing
(Arabic under "Manage translations"). Limits: title ≤ 30, short description ≤ 80, full description ≤ 4000 characters
(all within limits). Screenshots: `../screenshots/phone/`.

Keyword focus (Play indexes the title, short and full description): rent / book · clinic room · therapy room · office ·
meeting room · training room · coworking space · by the hour · shift · per attendee · Beirut · Lebanon. Play's metadata policy
forbids ranking/"best"/"#1"/price or promotion claims in the title, icon and short description — keep the one promotion,
Red December (code REDDECEMBER: the first year of ProHost Premium · 1 listing, yearly, free for new subscribers until
31 December 2026; link `pro-host.tech/reddecember`; `functions/src/billing/offerClaims.ts`), in promotional content
(Promotional content / LiveOps), not in the listing text.

## App icon

`icon-512.png` is the Play listing icon (512×512, full bleed — Google rounds the corners; upload it under Store presence ›
App icon). It is the unchanged ProHost check logo on a soft white → pale-blue background with a faint Steel Blue glow at the
bottom. The in-app adaptive background (`mipmap-*/ic_launcher_background.png`) and the legacy/round icons use the same
background; the foreground logo layer is untouched.
