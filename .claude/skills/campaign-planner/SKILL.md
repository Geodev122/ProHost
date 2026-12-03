---
name: campaign-planner
description: Plans and produces a multi-post Instagram campaign for ProHost - one goal and one offer (only from offerClaims.ts), a dated calendar that keeps the grid's navy/paper rhythm and mixes Reels, carousels, single posts and Stories, every piece built from the studio templates, captions and captions.json entries ready, and a results check after with instagram-insights. Use when asked for a campaign, a launch, a promo, a month of content, a series for one audience, or "plan the next N posts".
---

# Campaign planner

A campaign is several posts that push one goal for one audience over a set time. It is planned as a whole so the
posts build on each other and the grid stays coherent.

## 1. The frame (write `projects/<date>-<campaign>/campaign.md`)

- **Goal** and the one number that measures it (DMs with a keyword, link taps, sign-ups, follows).
- **Audience:** one person (e.g. "a psychologist who rents a room by the year and uses it two mornings a week").
- **Offer:** none, or exactly one that `functions/src/billing/offerClaims.ts` allows today, worded as that file says,
  with its end date. Never a retired claim (`RETIRED_CLAIMS`). If unsure, no offer: the live grid works without one.
- **Dates:** start, end, posting days. **Languages:** EN, AR (Lebanese), or both.
- **DM keyword** for the CTA (e.g. ROOM, LIST): the DM agent already answers keywords through its normal flow.
- **Bio link** for the period (e.g. a pro-host.tech page with UTM tags) and who changes it (the owner, in the app).

## 2. The calendar

| # | Date | Format | Theme | Hook (pattern) | Point | CTA | Files | Status |
|---|---|---|---|---|---|---|---|---|

Rules:
- Start from the **newest live tile**: the first grid post takes the opposite theme, then alternate (paper, navy, …).
  Reels count in the grid too (their cover is the tile).
- Mix formats across a week: 1-2 Reels (reach), 1-2 carousels (saves), single posts for statements, Stories most days
  (DM and link traffic). Never two posts in a row with the same structure or hook pattern.
- Each post stands alone (people see one, not the series) but the series repeats the keyword and the visual system.
- Post at the times `instagram-insights` shows the audience is active; without data, weekday evenings Beirut time.

## 3. Produce

For each row: `node marketing/studio/kit/new.js <kind> "<campaign>-<n>"` → copy in the `C = { en, ar }` block → export
(JPEG for anything `igpublish` will post) → lint 0 → `covertest.js --grid` with the rhythm OK → caption in
`caption.md` → the item in `marketing/social/captions.json` (shapes in `instagram-publisher`). Hooks come from
`instagram-agent`, scripts from `instagram-script-writer`, Arabic from `arabic-rtl-copy`, footage from
`reel-from-footage`, motion from `claude-motion-design` / `claude-remotion`.

## 4. Approve, publish, learn

- Show the owner the whole campaign at once: a sheet of all tiles in order (`covertest.js` with `--grid`), the
  captions and the calendar. Publish nothing without their explicit OK, one item at a time (`instagram-publisher`).
- After the first week: `iginsights`, compare with the goal number, adjust the remaining posts (keep the format and
  hook pattern that earned saves and shares; change the weakest).
- At the end: a short `results.md` in the campaign folder for the next plan.

## Guardrails

No invented testimonials, numbers or people; no AI presenter. Prices and offers only from `offerClaims.ts`. The
website names no country or city; Instagram copy may name the market when the owner wants it.
