---
name: claude-youtube
description: Research before writing. Finds what the audience actually searches and asks, studies competitors (outlier videos, their hooks, structures, packaging and the complaints in their comments), turns that into ranked video ideas, and picks a retention structure with re-hooks so viewers don't drop mid-video. Use when asked what to post, for content ideas, competitor or channel analysis, a content calendar, or how to structure a video.
---

# Claude YouTube: research, ideas, structure

Good ideas come from demand that already exists (what people search, ask and watch) plus a gap no one fills well.
This skill finds both, then picks a structure that holds attention to the end. Output: `research.md` in the project
folder (see `content-studio`).

## 1. Demand: what people search and ask

Collect raw questions and phrases first. Interpret them afterwards.

| Source | How | What you get |
|---|---|---|
| Search suggestions | WebSearch tool (load it with ToolSearch `select:WebSearch`) with the seed + "how to", "why", "vs", "best", "for beginners", "mistakes", "cost" | real phrasings and sub-questions |
| Questions people ask | WebSearch for forums, Q&A and Reddit threads on the seed; the `web-fetch` agent to read the best threads | pains in the audience's own words |
| Your own audience | comments on your posts; for ProHost, the questions people send the DM agent (read in aggregate, never copy a person's details into research) | the highest-intent demand there is |
| YouTube itself | only where the network allows it (blocked in some cloud sessions): the search bar's suggestions, `yt-dlp --flat-playlist` on a channel's videos list, or the YouTube Data API with the user's key (ask with `request_credential` for `www.googleapis.com`; never put a key in a file or in chat) | view counts and dates for outlier analysis |

Write every phrase down verbatim, then group them into 5–10 **demand clusters** (one job the viewer wants done each).

## 2. Competitors: what already works, and what it misses

1. List 5–10 channels or accounts that serve the same viewer, including adjacent niches.
2. For each, find **outliers**: videos with far more views than that channel's usual (outlier score = views ÷ the
   channel's median views of recent videos; 3× or more is a signal). Outliers show topic and packaging demand
   that isn't explained by the size of the channel.
3. For the top outliers, record: title, thumbnail pattern, the first spoken line (hook pattern from
   `youtube-agent/references/hook-patterns.md`), structure, length, and where the pace changes.
4. Read their comments for **gaps**: "you didn't explain…", "what about…", "this doesn't work when…". Every repeated
   complaint is a video idea.
5. Never copy a competitor's script, footage, graphics or thumbnail. Learn the pattern, make your own.

Table in `research.md`:

| Channel | Video | Views | Age | Outlier × | Hook pattern | Structure | Gap from comments |
|---|---|---|---|---|---|---|---|

## 3. Ideas, ranked by demand

Write 5–10 ideas. Each has a working title, the demand cluster it serves, the gap it fills, and the hook in one line.
Score 1–5 on each:

| Demand | Gap | Fit | Packaging | Cost |
|---|---|---|---|---|
| people search or ask for it (evidence linked) | we can say something better or different | the channel or brand can say it credibly | it fits in one 8-word hook and one thumbnail | effort to make (5 = cheapest) |

Rank by the total, but drop any idea that scores 1 on Demand or Fit. Recommend one and say why in two lines.

## 4. Structure: nobody leaves in the middle

Viewers leave when the next 10 seconds feel predictable or when a promise is paid too early. Pick one structure from
`references/retention.md`, then apply the rules:

- **Promise early, pay late.** State the payoff in the hook; deliver the full payoff near the end, with partial
  payoffs along the way so it never feels like stalling.
- **Open the next loop before closing the current one** ("…and that's fine, until the third mistake").
- **Re-hook at every section boundary**: a one-line reason to keep watching. Shorts: every 5–7 s. Long-form: at
  each chapter and roughly at 25 %, 50 % and 75 %.
- **Order points 2nd-strongest first, strongest last**, weaker ones in the middle with the fastest pacing.
- **Pattern interrupts** every 3–6 s in Shorts (cut, camera move, graphic, number) and every 20–40 s in long-form
  (new angle, B-roll, on-screen graphic, change of place).
- **No throat-clearing**: no intro, no "before we start", no subscribe request before the first payoff.
- **Loop endings for Shorts**: the last line runs into the first so a rewatch feels seamless.
- **One idea per video.** A second idea is a second video.

Write the chosen structure as a beat list with timings in `research.md`, then hand off to `youtube-agent` (hook and
packaging) and `youtube-script-writer` (the full AV script).

## Calendars

For a series or a month: one row per post (date, platform, format, idea, demand cluster, hook pattern, CTA), and
no more than two posts in a row with the same structure or hook pattern. ProHost already has a posting plan in
`marketing/README.md` ("Posting plan"); extend it, don't fork it.
