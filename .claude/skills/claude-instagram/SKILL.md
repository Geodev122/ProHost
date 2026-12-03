---
name: claude-instagram
description: Instagram research and planning before anything is written. Finds what the audience actually searches, asks and sends each other, studies competitor accounts (outlier Reels and carousels, their hooks, covers, structures and the questions in their comments), reads the account's own results, turns that into ranked post ideas with the right format (Reel, carousel, Story, single post), picks a structure that holds attention to the end, and builds a posting calendar. Use when asked what to post, for content ideas, competitor or account analysis, a content calendar, or how to structure a Reel or carousel.
---

# Claude Instagram: research, ideas, formats, structure

Good posts come from demand that already exists (what people search, ask and forward to each other) plus a gap no one
fills well. This skill finds both, picks the format that fits the idea, and a structure that holds attention to the
end. Output: `research.md` in the project folder (see `content-studio`).

## 1. Demand: what people search, ask and send

Collect raw questions and phrases first; interpret them afterwards.

| Source | How | What you get |
|---|---|---|
| Web | WebSearch (load it with ToolSearch `select:WebSearch`) on the seed + "how to", "why", "vs", "mistakes", "cost", "for beginners"; the `web-fetch` agent to read the best forum and Reddit threads | real phrasings and sub-questions |
| Instagram search | the user types the seed into Instagram's search on their phone and pastes or screenshots the suggestions and top results (Instagram needs a signed-in app; this session can't browse it) | the words people use on Instagram |
| Your own audience | comments and DMs on your posts; for ProHost, the questions people send the DM agent (read in aggregate, never copy a person's details into research) | the highest-intent demand there is |
| Your own results | Instagram app → Professional dashboard → Insights (views, reach, watch time, skip rate where shown, sends, saves, follows per post); for ProHost Maintenance `iginsights` (per-post reach, saves, shares, watch time in `marketing/live/insights.md`; skill `instagram-insights`) and `igmedia` (latest 12 posts with images in `marketing/live/`) | what already works for this account |

Write every phrase down verbatim, then group them into 5–10 **demand clusters** (one job the person wants done each).

## 2. Competitors: what already works, and what it misses

1. List 5–10 accounts that serve the same person, including adjacent niches.
2. On each account's **Reels tab** (view counts show on each tile), find **outliers**: Reels with far more views than
   the account's usual (outlier × = views ÷ the median of its last ~12 Reels; 3× or more is a signal). For carousels,
   look for unusually high likes and comments against the account's normal. The user can screenshot the Reels tab and
   the grid; read the numbers off the screenshots.
3. For each outlier record: the hook (pattern from `instagram-agent/references/hook-patterns.md`), the cover, the
   format, the length or slide count, the structure, where the pace changes, and the caption's first line.
4. Read their comments for **gaps**: "what about…", "this doesn't work when…", "can you do one on…". Each repeated
   question is an idea.
5. Never copy a competitor's script, footage, graphics or cover. Learn the pattern, make your own. Instagram favours
   original content over reposts, and watermarked videos from other apps are shown less.

Table in `research.md`:

| Account | Post | Format | Views / likes | Age | Outlier × | Hook pattern | Structure | Gap from comments |
|---|---|---|---|---|---|---|---|---|

## 3. Ideas, ranked, each with its format

Write 5–10 ideas. Each has a working hook, the demand cluster, the gap it fills and the **format**:

| Format | Best for | Signal it earns |
|---|---|---|
| **Reel** (9:16, 7–30 s for reach; up to 3 min) | a demonstration, a before/after, a story, a fast list | reach to non-followers, watch time, sends |
| **Carousel** (4:5, up to 20 slides; 6–10 is typical) | steps, checklists, myths vs truth, frameworks, comparisons | saves, sends, time spent; good for followers |
| **Story** (9:16, frame by frame, 24 h) | questions, polls, behind the scenes, offers with a link sticker | replies and DMs from people who already follow |
| **Single post** (4:5) | one strong statement, an announcement, a grid anchor | likes, the profile's look |

Score 1–5 on each: **Demand** (evidence linked) · **Gap** (we can say it better or differently) · **Fit** (the account
can say it credibly) · **Send/Save** (would someone forward or keep it?) · **Cost** (5 = cheapest to make). Rank by the
total, drop any idea scoring 1 on Demand or Fit, recommend one and say why in two lines.

## 4. Structure: nobody leaves in the middle

People swipe away when the next seconds feel predictable or a promise is paid too early. Pick a structure from
`references/retention.md`, then apply the rules:

- **Promise early, pay late**, with partial payoffs along the way so it never feels like stalling.
- **Open the next loop before closing the current one** ("…and that's fine, until the third mistake").
- **Re-hook at each boundary**: a Reel every 5–7 s; a carousel on every slide (each slide ends with a reason to swipe).
- **Strongest point last, second-strongest first**, weaker ones in the middle with the fastest pacing.
- **Pattern interrupts** every 3–6 s in Reels (cut, camera move, graphic, number).
- **No throat-clearing**: no intro, no "before we start", no "follow for more" before the first payoff.
- **Loop endings for Reels**: the last line runs into the first so a rewatch feels seamless (rewatches add watch time).
- **One idea per post.** A second idea is a second post.

Write the chosen structure as a beat list (Reel) or slide list (carousel) in `research.md`, then hand off to
`instagram-agent` (hook, cover, caption) and `instagram-script-writer` (the full script).

## 5. Calendar and testing

- One row per post: date, format, idea, demand cluster, hook pattern, CTA, goal (reach / saves / leads).
- Mix formats across the week (e.g. 2–3 Reels, 1–2 carousels, Stories most days); never more than two posts in a row
  with the same structure or hook pattern.
- **Trial Reels** (shown first to non-followers, where available in the app) are the cheap way to test two hooks on the
  same idea: post both as trials, keep the one that wins on views and skip rate.
- **Review weekly**: which hooks kept people (watch time, skip rate), which posts were sent or saved, which brought
  DMs; feed that back into `research.md` and the idea bank (`marketing/studio/ideas/bank.md`).
- ProHost already has a grid plan in `marketing/README.md` ("Instagram grid"); extend it, don't fork it.
