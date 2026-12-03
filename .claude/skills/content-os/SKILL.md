---
name: content-os
description: Turns raw ideas, voice notes, bullet dumps and transcripts into organised, persuasive content (Reel scripts, carousels, LinkedIn posts, threads, captions, newsletters, video descriptions) without changing the author's tone and without filler intros. Keeps an idea bank so nothing is lost. Use when the user pastes notes or a transcript, asks to "make this a post", to repurpose content across platforms, or to write captions.
---

# Content OS: notes in, content out

The author already has the ideas and the voice. The job is to find the strongest idea in the mess, give it a shape
that holds attention, and get out of the way. Edit by subtraction; add only structure.

## The pipeline

1. **Capture.** Put the raw material in `marketing/studio/ideas/inbox.md` (or the project folder), untouched, with
   the date. Voice notes: transcribe first (the creative-claw or Picsart transcription tools, with the user's go-ahead
   for any cost), then treat the transcript as notes.
2. **Extract atoms.** List every usable unit, one per line, tagged:
   `[claim]` an opinion they hold, `[story]` something that happened, `[number]` a fact with its source,
   `[how]` a step or method, `[objection]` what people push back with, `[phrase]` a line worth keeping word for word.
3. **Pick one idea per piece.** The idea is a sentence the reader could repeat to a friend. Everything that doesn't
   serve it goes back to the bank (`ideas/bank.md`) for another piece.
4. **Shape** it into the format (`references/formats.md`): the hook (from `youtube-agent` patterns), the body
   (one structure), one call to action.
5. **Tone lock.** Reuse the author's `[phrase]` atoms verbatim. Keep their sentence length, their humour, their
   language mix (ProHost Arabic mixes in English words like "calendar" and "requests"; keep that). Read the voice file.
6. **Kill filler** (list below), then cut 20 % more. If a sentence can go without the meaning changing, it goes.
7. **Check** against the voice file and `references/ai-tells.md`; read it aloud; check facts and offers.

## Persuasion without hype

- Lead with the reader's situation, not the product. The product appears as the turn, not the opening.
- One concrete detail beats three adjectives ("4 empty mornings a week" beats "underused, costly, frustrating").
- Show the cost of doing nothing once, plainly. No fake urgency, no fake scarcity.
- Answer the main objection inside the piece (from the `[objection]` atoms).
- One call to action, specific and easy ("Comment OFFICE and we'll send the steps" or "Link in bio"). Never two.
- ProHost: offers, prices and codes only from `functions/src/billing/offerClaims.ts`.

## Filler to delete on sight

Openers: "In today's world…", "Have you ever wondered…", "Let's talk about…", "Here's the thing:", "I wanted to share…",
"Buckle up", "So, …". Closers: "In conclusion", "At the end of the day", "I hope this helps", "What do you think? Let
me know in the comments!" (ask a specific question instead or end on the point). Padding: "very", "really", "truly",
"actually", "basically", "in order to", "it's important to note that", "when it comes to".

## Repurposing one idea across platforms

One idea gives: a Reel script (AV table via `youtube-script-writer`), a carousel (6–10 slides: hook slide,
one point per slide, a summary slide, a CTA slide), a LinkedIn post (story-led, short paragraphs), a caption (first line
is the hook; the rest adds what the video can't), and a long-form section. Each is rewritten for its platform,
never pasted: a caption that repeats the video word for word wastes the second chance to hook.

## Outputs

Write the pieces into the project folder (`posts.md`, `captions.md`, `carousel.md`), each with its platform, its
character count and the hook pattern used. Carousels and stills can be built with the HTML kit (`claude-motion-design`):
one page per slide at 1080×1350, `render.js --preview --stills` to export them.
