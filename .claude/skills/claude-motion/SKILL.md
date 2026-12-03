---
name: claude-motion
description: Motion taste and art direction. Easing curves, springs, timing, staggered entrances, visual focus (one thing moves at a time), camera language, transitions, sound sync and RTL motion, plus the anti-patterns that make videos look like slideshows or templates. Use before designing or reviewing any animation, motion graphic, kinetic type, transition or video edit, whichever tool renders it.
---

# Claude Motion: taste

Motion exists to direct attention and to explain change. Every movement answers "where should the eye go now?"
If it doesn't, it's noise. These rules apply to both renderers (`claude-motion-design`, `claude-remotion`); the
numbers are defaults to break on purpose, not by accident.

## 1. Curves

| Use | Curve (kit name) | Why |
|---|---|---|
| Things entering | `out` (expo-out, `cubic-bezier(.16,1,.3,1)`) | fast start, long soft landing: feels responsive and calm |
| Big or heavy things entering | `outSoft` or `spring.heavy` | slower settle reads as weight |
| Things leaving | `in` (`cubic-bezier(.7,0,.84,0)`), shorter than the entrance | accelerates away, doesn't hold attention |
| Moving on screen (A → B), camera moves | `inOut` | starts and stops naturally |
| Whip pans, hard transitions | `whip` (`cubic-bezier(.87,0,.13,1)`) + motion blur | almost all the travel in the middle frames |
| Small objects landing (pills, icons, badges, numbers) | `back` or `spring.snappy` / `spring.bouncy` | one small overshoot, physical |
| Wind-up before a big exit | `anticipate` | a little pull back sells the throw |
| Never | `linear` for position or scale | robotic; linear is only for opacity loops, progress bars and continuous drifts |

**Springs** (stiffness/damping): `gentle` 120/20 (no visible overshoot), `snappy` 400/30 (UI-like),
`bouncy` 220/12 (two visible bounces: use rarely), `heavy` 90/20 mass 1.6 (big cards). Springs make
staggered groups feel alive because each element settles on its own time.

## 2. Timing

| Element | Entrance | Exit |
|---|---|---|
| Icon, pill, tick, small badge | 0.2–0.35 s | 0.15–0.25 s |
| Word or line of text | 0.45–0.7 s | 0.25–0.4 s |
| Card, panel, photo | 0.6–0.9 s | 0.35–0.5 s |
| Camera move between subjects | 0.8–1.4 s | — |
| Whip transition | 0.45–0.65 s | — |
| Hold (time on screen, readable) | 0.4 s + 0.25 s per word, at least 1 s for anything important | — |

- Exits are about 60 % of the entrance and use an `in` curve.
- **Overlap**: the next element starts before the previous one finishes (about 30–50 % in). Sequential, non-overlapping
  animation is what makes motion feel like a slideshow.
- **Rest**: after a burst of motion, hold still for at least 0.3–0.5 s so the eye can read. Constant motion is as
  tiring as none.

## 3. Stagger

- Words: 0.05–0.09 s apart. Latin characters: 0.02–0.035 s (never split Arabic into characters).
  Cards and list items: 0.08–0.15 s. Grid cells: from the centre or from the start corner.
- Keep the whole stagger under about 0.5 s. A long cascade makes the last item late for its own sentence.
- Order follows reading order: left to right in English, **right to left in Arabic** (the kit does this with `dir`).
- Children lag their parent slightly (0.03–0.06 s, "follow-through"): a card lands, then its contents settle.

## 4. Focus: one thing at a time

- The eye goes to what moves. **Only the element being talked about moves**; everything else is still, dimmed
  (opacity 0.35–0.5) or softly blurred.
- One focal point per moment, one accent colour per frame (ProHost: orange for the key word, steel blue for
  structure). If two things are orange, neither is.
- Lead the eye: an element should appear where the eye already is, or travel there from where it was. Cut or
  whip in the direction the next content lies.
- Scale shows importance: the key number is 3–5× the size of its label.
- Text holds still while it must be read. Animate it in, let it sit, then move the camera or exit it.

## 5. Camera language

- **Push-in** (1.00 → 1.03–1.06 over a beat): adds life to a static frame; never noticeable as a "zoom".
- **Focus move**: fly to the subject (`camera.focus`) with `inOut`, 0.8–1.2 s; the subject ends centred in the safe zone.
- **Whip**: between boards, with `whip` easing and motion blur, 0.5–0.65 s, plus a whoosh peaking mid-move.
- **Pull-back reveal**: end by zooming out to show the whole system (all boards at once): the "it all fits" moment.
- **Shake**: only for an impact, under 0.3 s, 6–14 px. Never as decoration.
- Don't zoom and rotate together except in a whip. Don't move the camera while text animates in.

## 6. Transitions

Every transition needs a reason: direction (next item is to the right → move right), a match (a shape becomes the
next frame's shape), or a carry (an object travels into the next scene). Use 2–3 transition types per video, not ten.
A hard cut on the beat of the voice is often the best transition.

## 7. Sound sync

| Sound | Put its hit on |
|---|---|
| whoosh / swish | the fastest frame of the move (middle of a `whip` or `inOut`) |
| pop / click / tick | the frame the element arrives (when a spring first reaches its target) |
| impact | the landing frame of the hero word or number; pair with a short shake or a flash |
| riser | ends exactly at the reveal it builds to |
| chime / sparkle | the payoff or the logo, once |
| type | each character or word of a typing effect, quietly |

Sound effects sit under the voice (the mix ducks music under voice). If everything has a sound, nothing does:
about one effect per beat, plus the transitions.

## 8. Arabic and right-to-left

- Mirror direction: slides, wipes, progress bars, swipes and arrows go from the start side (right) in Arabic.
- Don't mirror: numbers, times, fractions, logos, clocks, media controls, charts' time axis. Wrap numbers and Latin
  words in left-to-right islands (`dir="ltr"`), or "4/7" turns into "7/4".
- Never split Arabic into letters (it breaks joining) and never add letter-spacing; line height at least 1.25.
- Arabic lines run longer: plan shorter copy, not smaller type.

## 9. Anti-patterns (fix on sight)

- Everything fades in at once; everything bounces; every element has its own animation style.
- Slideshow rhythm: hold → hard fade → hold, identical every 3 s.
- Text moving while it should be read; long entrances (> 1 s) on text; elastic or 3D-flipped text.
- Motion in random directions; transitions on every cut; spinning logos.
- Linear easing on position; overshoot on big, heavy things.
- A blank or half-built first frame (frame 0 is what people see while it autoplays muted, and often the cover).
- Captions that jump position or size between pages.

## 10. Review (every render)

1. **Contact sheet**: does each still read on its own? One focal point each?
2. **Mute test**: does it make sense with no sound (most feeds autoplay muted)?
3. **Squint test**: blur your eyes; is the brightest, biggest thing the one that matters?
4. **Speed test**: watch at 2× — any moment where nothing changes for 3 s is a drop-off point.
5. **Language test**: the Arabic version checked as its own layout, not assumed from the English.
