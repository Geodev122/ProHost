---
name: youtube-agent
description: Hook lab and packaging judge. Writes 10+ hooks from proven attention patterns, scores them, picks one; judges the title and thumbnail idea as one unit (mock-up at real feed sizes); and checks every line against the voice file so it sounds like the user, not like AI. Use for hooks, opening lines, titles, thumbnails, cover frames and captions' first lines, on YouTube, Shorts, Reels or TikTok.
---

# YouTube agent: hooks and packaging

The first 1.5 seconds and the package (title + thumbnail, or cover + caption line) decide whether anything else gets
watched. This skill writes options, scores them honestly and picks a winner. It never invents a result the video
cannot deliver.

## Inputs

- The brief and research (`content-studio`, `claude-youtube`): who it is for, the one promise, the angle.
- The voice file: `marketing/studio/voice/<name>.md`. **Read it first, every time.** Its "never say" list and its
  sample lines matter more than any formula below.

## 1. Hook lab

1. Write the **promise** in one plain sentence: what the viewer gets or avoids by watching to the end.
2. Draft **at least 10 hooks, each built on a different pattern** from `references/hook-patterns.md` (not ten versions
   of one idea). Each hook has three layers that have to agree:
   - **Spoken**: at most 12 words for Shorts and Reels (about 2–3 s), 25 for long-form.
   - **On screen** (frame 0): at most 6 words, the hook's sharpest phrase, not a transcript of the spoken line.
   - **Visual**: what moves or is shown in the first second (a number, a before/after, an object, a contradiction).
3. **Score** each one with the scorecard below. Throw out anything that fails the truth gate.
4. Keep the top 3. Read them aloud (in the voice file's register); rewrite the winner once by **subtraction** (cut
   every word that doesn't change the meaning).
5. Write `hooks.md`: the promise, the table of all hooks with scores, the winner with all three layers, and why it won.

### Hook scorecard (0–2 each, max 12; ship at 9+)

| Criterion | 0 | 2 |
|---|---|---|
| **Instant who**: the right viewer knows in 1 s it's for them | generic ("Hey guys") | names their situation ("Your office is empty 4 days a week") |
| **Specific**: concrete nouns, a number, a real thing | abstract ("grow your business") | concrete ("4 of 7 days") |
| **Gap**: opens a question the video answers | closed, tells everything | the viewer must keep watching to close it |
| **Stakes**: what it costs not to know | none | a loss, a mistake, money or time they recognise |
| **Visual on frame 0**: can be shown, not only said | talking only | a picture that carries the hook muted |
| **Voice match**: sounds like the voice file | AI tells, wrong register | could be the user's own sentence |

**Truth gate (pass/fail):** the video keeps the promise in its body, numbers are real and sourced, no fake urgency,
no claim the brand can't make (ProHost: offers only from `functions/src/billing/offerClaims.ts`).

## 2. Title + thumbnail as one unit

The thumbnail is the picture, the title is the sentence underneath it, and together they open one gap. They must
not say the same thing twice.

1. Write 5 **title** options: under 55 characters with the key words first (truncation on phones), a specific
   promise, no clickbait the video can't pay off. For search-led videos, start with the words people search for.
2. Write 3 **thumbnail** briefs, each: the one focal object or emotion, at most 4 words of text (often 0–2), the
   contrast plan (light subject on dark or the reverse), and where the text sits so the duration badge doesn't cover it
   (keep the bottom-right corner clear).
3. Pair them and score each pair:

| Check | Pass when |
|---|---|
| One read in 1 s | one focal point, text readable at the smallest feed size |
| Complement, not repeat | the thumbnail shows what the title does not say |
| Contrast | it stands out on both the light and the dark feed background |
| Promise kept early | the first 30 s of the video shows the thing in the thumbnail |
| Honest | no fake screenshots, no invented results, no synthetic people (a real photo of a real person needs their consent) |

4. **Mock it up and look at it.** Build the thumbnail as a 1280×720 still with the HTML kit (a page with
   `S.scene({ w: 1280, h: 720, dur: 1 })` and no animation), then test it at real feed sizes:

```bash
node marketing/studio/kit/render.js projects/<p>/thumb.html --preview --stills 0 --out projects/<p>/out
node marketing/studio/kit/thumbtest.js projects/<p>/out/thumb_t00.00.png --title "Your title here" --channel "Channel"
```

   `thumbtest.js` draws the thumbnail with the title in a home feed, a search row and an "up next" column, on light
   and dark, down to 168×94 px. Read the PNG it writes. If the text isn't readable at the smallest size, it's too
   long or too thin: cut words, make them bigger, raise contrast.

For Reels and TikTok the same unit is **cover frame + first caption line** (the first 125 characters of the caption
show before "more"). The HTML kit writes `<stem>_cover.png` and the 3:4 grid crop `_grid.png`; check both.

## 3. Voice check (every line before it leaves)

- Compare with the voice file: words it uses, words it never uses, sentence length, humour, how it addresses the viewer.
- Remove AI tells (list in `.claude/skills/content-os/references/ai-tells.md`): "unlock", "dive into",
  "game-changer", "in today's fast-paced world", rhetorical triplets, rows of em dashes, "Let's be honest", and an
  emoji at the end of every line.
- Read it aloud at speaking pace. If you wouldn't say it to a friend, rewrite it.
- Arabic: write in the dialect the voice file names (ProHost: Lebanese, with the English words people actually use);
  never translate an English hook word for word; write a new one in Arabic.

## Output

`hooks.md` in the project folder, then hand the winner to `youtube-script-writer`. In your reply, show the top 3
hooks with scores and the chosen title + thumbnail pair, and say which one you'd ship and why, in one line each.
