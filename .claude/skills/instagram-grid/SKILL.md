---
name: instagram-grid
description: The @prohost.app grid look and how to keep it - flat navy or paper, the checkmark logo, the huge Inter headline, one orange rule and one orange block, navy/paper alternation - with the studio's grid templates for covers, single posts, carousels and Stories in English and Arabic, and the rhythm check against the live grid. Use for any ProHost cover, post, carousel slide or Story still, when asked to "match our grid", for the next post's theme, or to review whether a design fits the profile.
---

# Instagram grid: the look every ProHost still uses by default

The profile grid is the shop window. Every cover, post, carousel and Story still is made in the grid look unless the
owner asks for something else. Source of truth: the live tiles in `marketing/live/post*.jpg` (refresh with Maintenance
`igmedia`), `marketing/social/post.css` and `story.css`, and the grid plan in `marketing/README.md` ("Instagram grid").

## The design DNA

| Part | Rule |
|---|---|
| Background | flat navy `#001f4e` or paper `#fefefc`. No photos, gradients, dots, shadows or textures. |
| Logo | the checkmark mark (`marketing/social/assets/mark.png`) + "ProHost" in Inter 800, top-left at x 76. In Arabic it moves to the right edge but keeps mark-then-wordmark. |
| Eyebrow | uppercase Inter 600, 30 px, letter-spacing 6 px; orange on navy, navy on paper. Names who it's for ("FOR PSYCHOLOGISTS") or the topic. |
| Headline | Inter 800, 128 px (104 on inner slides, 150 on covers), line-height 1.04, letter-spacing -5.2 px, 2-3 short lines with chosen breaks. White or navy only: no orange words. |
| Rule | one orange `#fd631d` bar, 270 x 7, under the headline. |
| Sub | Inter 400, 54 px, one or two lines of value. |
| Orange block | exactly one: a CTA block (navy text) on navy frames; a full-width band at the bottom on paper frames. |
| CTA wording | a DM keyword ("DM us ROOM to get started."), "Send us a DM.", "Link in bio", "Swipe". |
| Arabic | Cairo, no letter-spacing, line-height 1.2; numbers in `<span dir="ltr">`; Lebanese copy (see `arabic-rtl-copy`). |
| Rhythm | navy and paper alternate from one post to the next. The newest live post decides: if it is paper, the next is navy. |

## Templates (all use `marketing/studio/kit/grid.css`)

| Need | Template | Export |
|---|---|---|
| Reel cover 9:16 | `templates/cover-9x16.html?theme=dark|light&lang=ar` | `render.js … --preview --stills 0` |
| Single feed post 4:5 | `templates/post-4x5.html` | `carousel.js post-4x5.html --jpg` (one JPEG + grid crop + lint) |
| Carousel 4:5 | `templates/carousel-4x5.html` (cover, 3 points, the fix, end card) | `carousel.js carousel-4x5.html --jpg` |
| Story frame 9:16 | `templates/story-9x16.html` (sticker band kept empty) | `render.js … --preview --stills 0` |

Start a project with `node marketing/studio/kit/new.js <reel|carousel|post|story|cover|campaign> "<title>"`: it copies
the templates with their paths fixed, plus `brief.md` and `caption.md`. Copy lives in each file's `C = { en, ar }` block.
For your own layout, use the classes: `.g .g-post|.g-cover|.g-story .g-dark|.g-light`, then `.g-logo`, `.g-stack` with
`.g-eyebrow .g-h .g-rule .g-sub .g-cta|.g-foot`, `.g-band`, and for carousels `.g-count .g-num .g-prog .g-ticks`.

## Safe areas the templates already respect

- **Feed post / carousel (1080 x 1350):** text 76 px from the sides (the grid crops ~34 px each side to 3:4).
- **Reel cover (1080 x 1920):** the grid shows only y 240-1680; the Reels UI covers the top 250, bottom 450, right 150.
  All text in y 300-1470, x 76-930. The paper band starts at y 1320 and holds one line.
- **Story (1080 x 1920):** the bars cover the top 250 and the bottom ~250-340; text in y 270-1670; leave the sticker band.

## Check every still before delivery

1. Lint 0 errors and 0 warnings (the export prints it; `*_lint.json` lists any).
2. `node marketing/studio/kit/covertest.js <still> --handle prohost.app --caption "<first line>" --grid ../live/post01.jpg,../live/post02.jpg,…`
   (newest first). It prints `rhythm: OK` or a WARNING with the theme to switch to, and draws the tile in the light and
   dark grid, the Reels tab and full screen.
3. Look at the covertest PNG yourself: the headline must read at tile size; nothing important cropped.
4. Arabic: render `?lang=ar` too and look at it as its own layout.

## Don'ts

- No new colours, fonts, icons sets, emoji, photos or illustrations on grid posts. The example cover's "week" squares
  show how far a visual can go: flat shapes in navy, white and orange.
- No price or offer unless it comes from `functions/src/billing/offerClaims.ts`; the live grid avoids prices on purpose.
- Don't change `marketing/social/post.css` / `story.css` (they render the live posts); new work uses `grid.css`.
- Motion Reels themselves may use `studio.css`; their **cover** and **end card** follow the grid look.
