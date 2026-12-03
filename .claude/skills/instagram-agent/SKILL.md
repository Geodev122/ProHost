---
name: instagram-agent
description: Instagram hook lab and packaging judge. Writes 10+ hooks from proven attention patterns for a Reel's first second, a carousel's first slide or a Story's first frame, scores them and picks one; judges the cover and the caption's first line as one unit (mock-up in the profile grid, Reels tab, full screen and home feed with covertest.js); writes the caption, hashtags and alt text; and checks every line against the voice file so it sounds like the user, not like AI. Use for hooks, opening lines, covers, carousel first slides, captions, hashtags and CTAs on Instagram.
---

# Instagram agent: hooks, covers and captions

On Instagram three things decide whether anything else is seen: the **first second** of a Reel (or the first slide
of a carousel, or the first frame of a Story), the **cover** in the grid and the Reels tab, and the **caption's first
line** (about 125 characters show before "more"). This skill writes options, scores them honestly and picks a winner.
It never invents a result the post cannot deliver.

## Inputs

- The brief and research (`content-studio`, `claude-instagram`): who it is for, the one promise, the angle, the format.
- The voice file: `marketing/studio/voice/<name>.md`. **Read it first, every time.** Its "never say" list and its
  sample lines matter more than any formula below.

## 1. Hook lab

1. Write the **promise** in one plain sentence: what the viewer gets or avoids by watching or swiping to the end.
2. Draft **at least 10 hooks, each on a different pattern** from `references/hook-patterns.md` (not ten versions of one
   idea). Each hook has layers that have to agree:

| Format | Spoken (if any) | On screen | Visual |
|---|---|---|---|
| **Reel** | ≤ 12 words, 2–3 s | ≤ 6 words, already readable on frame 0 (many watch muted) | what moves in the first second |
| **Carousel slide 1** | none | ≤ 10 words, the whole hook; it is also the grid tile | one focal shape, high contrast |
| **Story frame 1** | optional | ≤ 8 words, in the Story safe zone | a question, a poll, a number |

3. **Score** each with the scorecard. Throw out anything that fails the truth gate.
4. Keep the top 3. Read them aloud in the voice file's register; rewrite the winner once by **subtraction** (cut every
   word that doesn't change the meaning).
5. Write `hooks.md`: the promise, the table of all hooks with scores, the winner with all layers, and why it won.

### Hook scorecard (0–2 each, max 12; ship at 9+)

| Criterion | 0 | 2 |
|---|---|---|
| **Instant who**: the right person knows in 1 s it's for them | generic ("Hey guys") | names their situation ("Your office is empty 4 days a week") |
| **Specific**: concrete nouns, a number, a real thing | abstract ("grow your business") | concrete ("4 of 7 days") |
| **Gap**: opens a question the post answers | closed, tells everything | they must keep watching or swiping to close it |
| **Stakes**: what it costs not to know | none | a loss, a mistake, money or time they recognise |
| **Works muted**: carried by the picture and the words on screen | needs the sound | reads with the sound off |
| **Voice match**: sounds like the voice file | AI tells, wrong register | could be the user's own sentence |

**Truth gate (pass/fail):** the post keeps the promise, numbers are real and sourced, no fake urgency, no claim the
brand can't make (ProHost: offers only from `functions/src/billing/offerClaims.ts`).

A good hook makes people **send** the post to someone ("this is you") or **save** it ("I'll need this"): those are the
signals Instagram weighs most for reaching people who don't follow you yet. Ask of each hook: who would they send it to?

## 2. Cover + caption's first line, as one unit

The cover is the picture, the caption's first line is the sentence under it, and together they open one gap. They
must not say the same thing twice.

- **Reel cover (1080×1920).** The profile grid shows it as a **3:4 tile, cropping 240 px at the top and the bottom**,
  so the words and the focal object sit in the middle 1080×1440. At most 5 words, big (the tile is about 130 px wide
  on a phone). Make it a designed frame, not a random video frame; set it as the cover when posting. For ProHost it is
  made in the **grid look** by default (`templates/cover-9x16.html`, skill `instagram-grid`), in the theme opposite to
  the newest live tile: `covertest.js --grid` prints `rhythm: OK` or says which theme to switch to.
- **Carousel slide 1 / feed post (1080×1350).** The grid crops about 34 px off each side. Slide 1 is the cover: it has
  to work alone in the grid.
- **Caption's first line** (≤ 125 characters, ideally under 80): a second hook that adds what the cover doesn't say,
  with the words people would search for (Instagram search reads captions; there are no titles).
- **Grid rhythm.** The new tile sits next to the latest ones: keep the account's look (ProHost: light/dark alternation,
  design DNA in `marketing/README.md`, "Instagram grid").

**Mock it up and look at it:**

```bash
cd marketing/studio
node kit/render.js projects/<p>/cover.html --preview --stills 0          # the cover as a PNG (out/cover_t00.00.png)
node kit/covertest.js projects/<p>/out/cover_t00.00.png --caption "First line of the caption" --handle prohost.app \
     --grid ../live/post01.jpg,../live/post02.jpg                         # optional: the latest grid images
```

`covertest.js` draws the cover in the profile grid (light and dark, next to the latest tiles), and for 9:16 also the
Reels tab and the full screen with the app's buttons, handle and caption line; for 4:5 the home feed with the caption
cut at "more". **Read the PNG.** Fail it if the words don't read in the grid tile, if anything important sits under the
buttons, or if the caption's visible start doesn't carry a hook. ProHost's latest grid images come from Maintenance
`igmedia` (saved to `marketing/live/`).

Score the pair: one read in 1 s · complements, doesn't repeat · stands out on light and dark · the post delivers the
cover's promise early · honest (no fake screenshots, invented results or synthetic people).

## 3. Caption, hashtags, alt text

```
<line 1: the hook, ≤ 125 characters, with the search words>

<1–3 short lines of value or the story; line breaks, no wall of text>

<one CTA: "Send this to someone who…", "Save it for…", "Comment WORD and we'll send…", or "Link in bio">

#specific #specific #specific
```

- **One CTA**, matched to the goal: reach → send; usefulness → save; leads → comment a keyword or DM (ProHost's DM agent
  answers keywords like LIST and HOW through its normal flow); traffic → link in bio (only Stories have link stickers).
- **Hashtags: few and specific** (3–5 that describe the topic and the audience). Instagram has been limiting how many
  count; check the current limit before posting, and never paste a block of 30.
- **Alt text** for every image and slide: what it shows and the words on it, in one or two plain sentences.
- **Arabic captions** are written in the dialect, not translated (ProHost: Lebanese; "الرابط بالبايو" = Link in bio).
- No URLs in the caption (they aren't clickable), no price unless it is a live offer claim.

## 4. Voice check (every line before it leaves)

- Compare with the voice file: words it uses, words it never uses, sentence length, humour, how it addresses people.
- Remove AI tells (`.claude/skills/content-os/references/ai-tells.md`): "unlock", "dive into", "game-changer",
  rhetorical triplets, rows of em dashes, "Let's be honest", an emoji at the end of every line.
- Read it aloud. If you wouldn't say it to a friend, rewrite it.
- Arabic: write a new hook in the dialect; never translate an English hook word for word.

## Output

`hooks.md` (hooks, scores, cover brief) and `caption.md` (caption, hashtags, alt text, in each language) in the project
folder; then hand the winner to `instagram-script-writer`. In your reply show the top 3 hooks with scores, the chosen
cover + first line, and the covertest PNG, with one line on why.
