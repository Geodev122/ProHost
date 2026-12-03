---
name: youtube-script-writer
description: Writes visually mapped scripts. Every spoken line gets what is on screen (exact text), what we see and how it moves, the camera, the transition and the sound effect, as an AV table (script.md) plus a machine-readable shot list (shots.json) that the motion skills render directly. Use when asked for a script, a voiceover, a storyboard, a shot list, or to turn an idea or hook into a video plan.
---

# YouTube script writer: the AV script

A script is not text with a video attached. Each line is written together with the picture that carries it, so
the motion skills never have to guess. Inputs: the brief, `research.md` (structure), `hooks.md` (the winning hook)
and the voice file. Outputs: `script.md` (for people) and `shots.json` (for the renderers).

## Writing rules

- **For the ear**: short sentences, one idea per line, contractions, the words the voice file uses. Read every line
  aloud before you keep it.
- **On-screen text is not a transcript.** Show the 2–6 words that carry the line (the number, the noun, the turn),
  in sync with the moment they're said. Full captions are a separate layer (Remotion `Captions`).
- **Every line changes the picture.** If two lines in a row show the same frame, add a camera move, a highlight,
  a number or a cut, or merge the lines.
- **Pace**: English about 2.6–3 words per second; Lebanese Arabic about 2.3–2.6. On-screen text needs
  0.4 s + 0.25 s per word to be read; the HTML kit's lint flags anything shorter.
- **No filler**: no greeting, no "in this video", no recap of what was just said. The voice file's banned list applies.
- **Arabic is written, not translated**: new sentences in the dialect the voice file names, shorter than the English,
  numbers and Latin words in their own left-to-right islands on screen.
- **Truth**: numbers have a source (put it in the script's notes); ProHost offers only from
  `functions/src/billing/offerClaims.ts`; no invented testimonials or people.

## script.md: the AV table

```markdown
| # | Time | Voice (spoken) | On screen (exact) | Visual and motion | Camera / transition | SFX |
|---|---|---|---|---|---|---|
| 1 | 0.0–3.0 | Three mistakes that keep your office empty. | 3 mistakes / keep your office *empty* | words rise out of masks, stagger 0.07; "empty" lands orange with a spring | slow push 1.00→1.04 | swish on words, impact at "empty" |
| 2 | 3.0–6.6 | One: you only rent by the month. | Renting by the / *month* only | outlined "1" slides in from the start side; head masks up; sub fades | whip up to the next board | whoosh (whip), tick on "1" |
```

Rules for the table: times are seconds from the start; `/` is a line break in on-screen text; `*word*` is the accent
colour; motion words come from `claude-motion` (rise, mask, pop, wipe, spring, push, whip, pull-back, focus);
sound names are the kit's: whoosh, swish, riser, pop, click, tick, impact, chime, type, sparkle.

Under the table: the music mood and tempo, the CTA, the sources of any numbers, and the cover frame (which moment
makes the best still).

## shots.json: the same plan for the renderers

The shape is the Remotion `Explainer` props plus fields the HTML kit uses, so one file serves both:

```json
{
  "title": "3 mistakes that keep your office empty",
  "format": "reel-9x16",
  "fps": 30,
  "lang": "en",
  "voice": "voice/explainer_en.wav",
  "music": { "mood": "warm, steady pulse", "bpm": 100 },
  "beats": [
    {
      "start": 0, "end": 3, "kind": "title",
      "say": "Three mistakes that keep your office empty.",
      "head": "3 mistakes that keep\nyour office empty", "accent": ["3", "empty"],
      "visual": "navy board, kinetic type", "motion": "mask stagger 0.07; accent spring.snappy",
      "camera": "push 1.00→1.04", "transition": "whip-up 0.6",
      "sfx": [{ "at": 0.1, "k": "swish" }, { "at": 1.6, "k": "impact" }]
    }
  ]
}
```

| Field | Used by | Meaning |
|---|---|---|
| `beats[].start/end` | both | seconds; the next beat starts where this one ends |
| `kind` | Remotion | `title`, `point` (with `n`), or `end` (logo) |
| `say` | both | the spoken line; captions are made from it until real word timings exist |
| `head`, `accent`, `sub` | both | on-screen headline (`\n` breaks), accent words, smaller line |
| `visual`, `motion`, `camera`, `transition` | HTML kit (by hand) | design notes in the `claude-motion` vocabulary |
| `sfx[].at/k` | HTML kit | seconds from the beat's start; becomes `S.cue(start + at, k)` |
| `voice`, `captions` | Remotion | file in `remotion/public/`; word timings when transcribed |

Render it directly with Remotion (extra fields are ignored):

```bash
cd marketing/studio/remotion && npx remotion render Explainer out/x.mp4 --props=../projects/<p>/shots.json
```

## Timing against a real voice

1. Write the script with estimated times (words ÷ pace).
2. Record or generate the voice: the user's own recording (best), or ProHost's Cloud Text-to-Speech workflow
   (`.github/workflows/voiceover.yml`, `scripts/marketing/voiceover*.json`, which writes per-line durations to
   `report.json`). Synthetic voices narrate graphics; they never pretend to be a real person.
3. Re-time every beat to the real audio (`start`/`end` from the line timings, word timings into `captions` when a
   transcription is available) before any motion is designed. Motion follows the voice, never the other way round.
4. No silence longer than 0.8 s unless a visual beat fills it on purpose.

Hand-off: `claude-motion` (taste) → `claude-motion-design` (HTML kit) or `claude-remotion`.
