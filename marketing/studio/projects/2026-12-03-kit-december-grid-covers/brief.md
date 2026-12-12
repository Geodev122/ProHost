# December kit: grid-look covers

Started 2026-12-03 with `kit/new.js cover`. Pipeline and rules: `.claude/skills/content-studio/SKILL.md`.

- **Goal:** the 16 feed videos of `marketing/kit-december` (8 Reels + 8 feed videos, all 9:16) keep the profile grid in
  the @prohost.app look when they go out. Their own covers are the hook frame (gradient, orange headline words).
- **Formats:** Reel cover, 1080x1920; the grid shows y 240-1680.
- **Language:** English and Lebanese Arabic (one cover per concept and language, 8 in all).
- **Theme:** the newest live tile (post01, coworking) is paper, so feed #1 is navy and the plan alternates. In the kit's
  posting order this gives v1 navy, v2 paper, v3 navy, v4 paper for both the Reel and the feed video of a concept.
- **Hook:** the video's own hook, shortened to the grid headline (at most 2 lines).
- **CTA:** none that names an offer: the cover stays on the grid after 31 Dec, so Red December lives in the caption.
- **Offer or price:** none on the cover.
- **Copy:** `cover.html` `ALL` block, `?c=v1..v4&lang=en|ar&theme=dark|light`.

## Render
`for c in v1 v2 v3 v4; do for l in en ar; do for t in dark light; do node ../../kit/render.js "cover.html?c=$c&lang=$l&theme=$t" --preview --stills 0 --name "$c-$l-$t"; done; done; done`
Delivered JPEGs (the theme the plan uses): `marketing/kit-december/grid-covers/grid-cover-<v>-<slug>-<lang>.jpg`.

## Checks
- [x] Lint 0 errors, 0 warnings on all 16 renders (EN and AR, navy and paper)
- [x] Headlines on 2 lines; the Arabic covers keep the 150 px right margin
- [x] Rhythm: alternates with the live grid (post01 paper, post02 navy, post03 paper)
- [ ] Owner's choice per item on the review page (grid cover or kit cover)
