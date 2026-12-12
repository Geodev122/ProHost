---
name: instagram-insights
description: Reads @prohost.app's real Instagram results through the Maintenance workflow's iginsights task (read-only) - views, reach, saves, shares, likes, comments, follows and Reel watch time per post, plus account reach, engagement and followers over 7 and 28 days - and turns them into a weekly report with what to repeat, what to drop and the next posts to test. Use when asked how posts performed, for analytics, a weekly or monthly report, what works on the account, or before planning new content.
---

# Instagram insights: what actually worked

## Get the numbers (read-only, safe to run any time)

```bash
gh api -X POST repos/geodev122/prohost/actions/workflows/maintenance.yml/dispatches -f ref=<branch> -f 'inputs[task]=iginsights' -f 'inputs[code]='
```
`code` = how many recent posts (default 12, max 50). The workflow commits `marketing/live/insights.json` (everything)
and `marketing/live/insights.md` (tables) to the branch; pull it, read it. The first line says `insights: READ OK` or,
if the token lacks `instagram_business_manage_insights`, what to do (add it in the Meta app, reconnect Instagram in the social
agent console; the agent hands the new token to ProHost). Each metric is read on its own, so one Meta rename never hides the rest; `errors` lists any that failed.
`igmedia` adds the images (`marketing/live/post*.jpg`) when the report needs to show which design did what.

## What each number means

| Metric | Meaning | Read it as |
|---|---|---|
| views | times the post was shown (replays count) | raw exposure |
| reach | unique accounts that saw it | the real audience size |
| saves → **save %** = saves ÷ reach | kept for later | value; the strongest signal for carousels |
| shares → **share %** = shares ÷ reach | sent to someone | reach to new people; the strongest signal for Reels |
| follows | follows that came from this post | how well it converts strangers |
| profile_visits, link taps | interest in the business | lead intent |
| ig_reels_avg_watch_time (ms) | average seconds watched | compare with the Reel's length: under ~50 % means the hook or pacing lost people |
| accounts_engaged, total_interactions | account-level engagement in the window | trend, not per post |

Judge posts by **save % and share %**, then follows and DMs, never by likes alone.

## Sanity checks (always run them)

- **Likes far above reach** (e.g. 600+ likes on a post that reached 11 accounts) can't come from the posts' own
  audience: those likes don't reflect real interest and don't help distribution. Say so plainly, recommend not buying
  or swapping engagement, and judge content on reach, saves, shares and follows instead.
- Posts from the same day compete with each other; compare like with like (same format, similar age; a post keeps
  collecting views for ~2 weeks).
- Small numbers (reach under ~100) are noise: report them, but don't draw conclusions from one post.

## The weekly report (`marketing/studio/reports/<YYYY-MM-DD>-insights.md`)

1. Account: followers (change since last report), 7-day and 28-day reach and engagement, link taps.
2. Table of posts with save % and share %, best first; the images or links.
3. **Repeat:** the 1-2 patterns behind the best posts (hook pattern, format, topic, theme).
4. **Drop or change:** what underperformed, with the likely reason.
5. **Next tests:** 2-3 concrete posts for `claude-instagram` / `campaign-planner`, each changing one thing.
6. Anomalies (the sanity checks above) and anything that needs the owner.
Keep the previous reports: the trend matters more than one week.

## Can't

Demographics, Stories older than 24 h, ad results and competitor accounts are not in this task. Competitors: the
research steps in `claude-instagram`. Story insights must be read within 24 h of posting.
