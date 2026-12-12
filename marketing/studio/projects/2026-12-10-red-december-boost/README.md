# Red December: boost ad + grid triptych (10 Dec 2026)

Sources here; renders in `out/` (gitignored, delivered to the owner). Brief, hooks, script and captions are in this folder.

| File | What | Export |
|---|---|---|
| `reel.html` | 9:16 boost ad, EN or `?lang=ar`, timed to the narration | `node ../../kit/render.js reel.html --lint --strict --blur auto --name rdad_en` then `mix.js` (header of the file) |
| `cover.html` | the Reel's grid-look cover (only if the Reel is also posted to the profile) | `node ../../kit/render.js cover.html --preview --stills 0` |
| `triptych.html` | three 4:5 posts that read as one picture across the top row, EN or `?lang=ar` | `node ../../kit/carousel.js triptych.html --jpg` |

## Posting the triptych
1. Post the three tiles as **three separate single-image posts**, in this order: `-03` first, then `-02`, then `-01`
   (the profile puts the newest post top-left, so the first one posted ends up top-right).
2. Post them back to back (same hour) and post nothing else in between, or the row shifts by one.
3. Pin nothing while they lead the grid: a pinned post takes the top-left slot and breaks the row.
4. Choose one set: English **or** Arabic (both would take two rows).
5. Row preview (grid crop): crop each JPEG to x 34–1046 and put them side by side, e.g.
   `ffmpeg -i out/triptych-01.jpg -i out/triptych-02.jpg -i out/triptych-03.jpg -filter_complex "[0]crop=1012:1350:34:0[a];[1]crop=1012:1350:34:0[b];[2]crop=1012:1350:34:0[c];[a][b][c]hstack=3" row.png`.

## Boosting the ad without breaking the row
Create the ad in Meta Ads Manager from the uploaded video (an ad that is not a profile post does not appear on the grid),
or post the Reel and turn off its profile-grid display if the app offers it. If the Reel must be a profile post, post it
**before** the three tiles so the triptych still lands as the top row.
