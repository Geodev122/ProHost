# Red December boost ad + grid triptych

Started 2026-12-10 (owner request, 10 Dec). Pipeline and rules: `.claude/skills/content-studio/SKILL.md`. Replaces the
December kit plan on Instagram (`marketing/kit-december/`), which the owner cancelled the same day.

- **Goal:** sign-ups of new hosts in December. The number: Red December claims (`offerClaims` / Play offer `red-december`)
  and link clicks to https://pro-host.tech/reddecember from the boost (UTM below).
- **Who it's for:** the owner of a clinic or an office that sits empty most of the week ("it costs me every day, and half
  the week nobody's in it").
- **Formats:** one 9:16 Reel for a paid boost (`reel.html`, v2 3D: 24.9 s EN / 28 s AR, EN and Lebanese AR narration) with a grid-look cover
  (`cover.html`); three 4:5 feed posts that form one picture across the profile's top row (`triptych.html`, EN or AR).
- **Language:** English and Lebanese Arabic (Arabic written for itself; the hook tile sits on the right in Arabic).
- **Theme:** triptych navy | paper | navy: the live top row is paper | navy | paper (igmedia 10 Dec, 9 posts, newest paper),
  so the new row checkers it. `covertest.js` rhythm OK for the first tile posted (navy after paper).
- **Hook:** "Your clinic costs you money every day." (hooks.md: 12 drafts, scored).
- **Structure:** cost (hook) → most of the week it's empty → doctors and therapists book the empty hours, by the hour,
  shift or day → listing your space is the only paid part → Red December: code REDDECEMBER, first year free → download,
  list before 31 Dec → booking a clinic is always free (v2, owner 10 Dec).
- **CTA:** download ProHost and list your space; code REDDECEMBER; link in bio (the video shows no URL).
- **Offer:** only `RED_DECEMBER` in `functions/src/billing/offerClaims.ts`: 12 free months, code REDDECEMBER, new hosts,
  1 listing, yearly plan, ends 31 Dec 2026, renews yearly unless cancelled (fine print on screen and in captions).
- **Proof / facts used:** none beyond the offer. No prices, no people, no places, no testimonials, no invented numbers.
- **Voice:** EN Cloud TTS Chirp 3 HD via `.github/workflows/voiceover.yml` (`scripts/marketing/rdad_en.json`); AR (v2, the
  owner asked for a Lebanese accent) ElevenLabs v4 voice Fadi via Creative Claw with the owner's OK (11 credits), lines from
  `rdad_ar.json`. Both in `marketing/audio/voiceovers-rdad-{english,arabic}/`. Synthetic narrator, no presenter on screen.
- **Music:** `marketing/audio/music/post1_hosts.wav`, our own track generated with Vertex AI Lyria for the ProHost posts
  (prompt in `scripts/marketing/music.json`). Sound effects: the studio's procedural `kit/sfx.js`.
- **Deadline:** the offer ends 31 Dec 2026; boost as soon as the owner approves.

## Checks before it goes out
- [x] Lint 0 errors on every export (Reel EN/AR with `--strict`, triptych EN/AR 0/0, covers 0/0)
- [x] `covertest.js --grid`: rhythm OK (navy after the newest paper tile), words read in the tile
- [x] Caption's first ~125 characters carry the hook; alt text written (caption.md)
- [x] Images exported as JPEG (`--jpg`)
- [ ] Owner approved the final files and captions (approval page)
