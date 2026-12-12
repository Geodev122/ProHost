---
name: content-os
description: Turns raw ideas, voice notes, bullet dumps and transcripts into organised, persuasive Instagram content (Reel scripts, carousels, Story sequences, captions) and, when asked, other platforms (LinkedIn posts, threads, newsletters) without changing the author's tone and without filler intros. Keeps an idea bank so nothing is lost. Use when the user pastes notes or a transcript, asks to "make this a post", to repurpose content across platforms, or to write captions.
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
4. **Shape** it into the format (`references/formats.md`): the hook (from `instagram-agent` patterns), the body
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

## One idea, every Instagram format

One idea gives: a Reel (AV table via `instagram-script-writer`), a carousel (6–10 slides: hook slide, one point per
slide, a summary slide, a CTA slide), a Story sequence (question or poll → points → answer → link sticker or DM ask),
and a caption for each (first line is the hook; the rest adds what the post can't). Each is rewritten for its format,
never pasted: a caption that repeats the Reel word for word wastes the second chance to hook. Spread them over the
week (Reel first for reach, carousel two days later for saves, Stories pointing back to both). On request the same idea
also becomes a LinkedIn post or a thread (`references/formats.md`).

## Outputs

Write the pieces into the project folder (`caption.md`, `slides.md`, `story.md`, `posts.md` for other platforms), each
with its format, its character count and the hook pattern used. Carousels are built from
`marketing/studio/templates/carousel-4x5.html` and exported with `kit/carousel.js` (one PNG per slide, a contact sheet
with the lint, and the grid crop of slide 1); see `claude-motion-design`.
