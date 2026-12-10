---
name: arabic-rtl-copy
description: Writes ProHost's Arabic social copy in Lebanese dialect (written for itself, never translated word for word) and checks every Arabic design as its own right-to-left layout - Cairo font, numbers and Latin words in left-to-right islands, mirrored alignment and progress, no clipped or split letters, shorter lines. Use for any Arabic caption, hook, carousel, cover, Story, subtitle or voice-over script, or when reviewing an Arabic render.
---

# Arabic copy and RTL layout

## Voice (from `marketing/studio/voice/prohost.md`)

- **Lebanese dialect**, spelled the way it is said: أجّرو، بالأسبوع، بدّن، بيستنّى، هيك، شو، إيمتى.
- **The owner's words (10 Dec 2026)**: a week is **أسبوع**, never جمعة (that is Friday); months as Lebanon says them:
  **ديسمبر**, never كانون الأوّل (and so for every month); never "studio" / ستوديو. Arabic voice-overs need a Lebanese
  accent: ElevenLabs Fadi via Creative Claw (paid, the owner's OK first), not Chirp 3 HD (no Lebanese voice).
- Keep the **English words people really use**: office, clinic, app, calendar, requests, bookings, shift, post.
  Write them in Latin letters inside the Arabic sentence ("بلا calendar، ما في requests"), with `بالـ` / `هالـ` before
  them when Lebanese would say it ("بالـ shift", "هالـ post").
- **Write, don't translate.** Start from the idea, not the English sentence. Usually shorter than the English.
- No فصحى stiffness (لا "قم بـ"، لا "يرجى")، no Gulf or Egyptian forms. Address one person, informal.
- CTAs: "ابعتلنا ROOM" (the keyword stays in Latin capitals, the same as in English so the DM agent recognises it),
  "اكبس عالرابط"، "احفظ هالـ post"، "ابعتو لحدا…". Never a price or offer unless it comes from `offerClaims.ts`.
- Check the meaning with the owner when a phrase could read two ways; never guess a slang word you aren't sure of.

## Layout (HTML kit, Remotion, editors)

| Rule | How |
|---|---|
| Direction | `<html lang="ar" dir="rtl">` (the kit's `S.scene({ lang: "ar", dir: "rtl" })` sets both). Remotion: `dir="rtl"` on the container. |
| Font | Cairo (bundled in `marketing/social/assets/fonts/`); weights 600/800 only. No letter-spacing ever (it breaks the joins). |
| Line height | 1.2 for headlines, 1.4-1.5 for body; Cairo's tall ascenders clip at Latin values. |
| Numbers and Latin words | wrap in `<span dir="ltr">` so "4 أيام" and "2/6" don't flip. Counters and progress bars use LTR digits. |
| Alignment | right-aligned; things that point "forward" point left (← "اسحب"); progress bars fill from the right (`grid.css` does it). |
| Logo | stays "mark then wordmark", anchored to the right edge (`grid.css` does it). |
| Reels | the Reels buttons stay on the right even for Arabic: keep the 150 px right margin (`grid.css` covers do it). |
| Captions / subtitles | one idea per line, max ~28 characters per line, break at a phrase, never inside a word. |
| Mixed lines | avoid starting or ending an Arabic line with a Latin word (the bidi order confuses readers); rephrase. |

## Review an Arabic render

1. Export `?lang=ar` and look at it as its own design (not side by side for symmetry).
2. Lint must be clean (`outside-safe-zone` often means a longer Arabic line pushed something down: shorten the copy,
   don't shrink the type below the template's size).
3. Check: no letter cut at the top or bottom of a line, no isolated letter forms, digits in the right order,
   punctuation (، ؟ .) on the correct side, the keyword (ROOM, LIST) intact.
4. Voice-over: Lebanese reading speed ~2.3-2.6 words per second; time the captions to the voice, not to the English.
