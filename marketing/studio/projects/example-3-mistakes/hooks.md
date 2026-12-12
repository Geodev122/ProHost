# Hooks: 3 mistakes that keep your office empty

**Promise:** you'll know the three habits that keep a good room empty, and the third costs the most.

| # | Pattern | Spoken | On screen | Who | Spec | Gap | Stakes | Visual | Voice | Total |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | List with payoff | Three mistakes that keep your office empty. | 3 mistakes / your office *empty* | 2 | 1 | 2 | 1 | 2 | 2 | **10** |
| 2 | The cost | Your office is empty four days a week. You pay for all seven. | Empty *4 days* | 2 | 2 | 1 | 2 | 2 | 2 | **11** |
| 3 | Contrarian | Stop looking for a long-term tenant. | Stop. | 1 | 1 | 2 | 1 | 1 | 1 | 7 |
| 4 | The question | How many mornings was your office empty last week? | How many mornings? | 2 | 1 | 2 | 1 | 1 | 2 | 9 |
| 5 | The insider | Therapists don't want your office for a year. They want Tuesdays. | They want *Tuesdays* | 1 | 2 | 2 | 1 | 1 | 2 | 9 |

Truth gate: all pass (no numbers presented as research; "4 days" is framed as an example week, not a statistic).

**Winner for the Reel: #1** (the Reel *is* a list, so the hook and the structure agree and the progress bar pays it
off). **#2 becomes the cover** ("Empty 4 days" + the week grid), so the cover and the Reel's first second don't repeat
each other, and **the caption's first line** joins them: "Empty office 4 days a week? These 3 mistakes keep it that
way." (62 characters, all visible before "more", with the words an owner would search for).

## Cover + caption first line (`covertest.js`)

- Cover: `cover.html` (1080×1920, EN and `?lang=ar`): "Empty / *4 days*" + a 7-day grid (3 booked ✓, 4 empty ✕),
  inside the Reel safe zone and the middle 1080×1440 that the profile grid keeps.
- Tested next to the live grid (`marketing/live/post01-03.jpg`): the words read in the 3:4 tile on light and dark; the
  navy tile keeps the grid's light/dark alternation; nothing sits under the buttons on full screen; the caption line
  carries the hook. Arabic passes the same checks.
- Carousel slide 1 (`carousel.html`) passes the grid test too; its hook is smaller in the tile than the Reel cover's,
  which is fine for a carousel (people meet it in the feed at full size first).

## Why the Reel cover isn't the Reel's first frame

The first frame has to start the motion (the hook rising word by word); the cover has to work as a still in a tile
130 px wide. Two jobs, two designs. Set `cover.png` as the cover when posting ("Edit cover" → "Add from camera roll").
