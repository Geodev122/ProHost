---
name: reel-from-footage
description: Turns real footage (a phone clip of a space, a screen recording of the app, a 16:9 video) into an Instagram Reel or 4:5 video post with the studio's reframe.js - trim, reframe by crop with a chosen focus, by flat brand-navy padding or by a blurred fill, transparent motion overlays placed at exact times, -14 LUFS sound, H.264 + AAC with faststart, and a cover frame - then checks it with a contact sheet. Use when the user has a video and wants it as a Reel, wants titles or numbers over their footage, or wants to cut a long video into short ones.
---

# Reel from footage

Real footage of real places beats anything generated: use what the owner filmed. Never add synthetic people or an AI
presenter; real people appear only with their consent.

## The tool

```bash
node marketing/studio/kit/reframe.js <video> [--aspect 9x16|4x5|1x1] [--start s] [--end s] [--mode crop|pad|blur]
     [--focus 0..1] [--focus-y 0..1] [--overlay title.mov@0.4,count.mov@6] [--cover 1.2] [--mute] [--lufs -14] [--out file.mp4]
```
- `crop` (default) fills the frame; `--focus` moves the crop (0 = left, 1 = right) to keep the subject.
- `pad` puts the whole picture on flat brand navy `#001f4e` (grid look); the bands above and below can carry a title
  overlay. Best for screen recordings and wide shots where cropping loses the point.
- `blur` puts it over a blurred copy of itself, for footage where navy bands look wrong.
- `--overlay file@t`: transparent ProRes 4444 / WebM overlays (from `remotion-motion-graphics`, or a motion page
  rendered with alpha) shown from t seconds to their end, scaled to the output width.
- Output: `out/<stem>_<aspect>.mp4`, 30 fps, H.264 High, AAC 48 kHz, loudness -14 LUFS, true peak -1.5 dB, faststart.
  `--cover t` also writes `<stem>_<aspect>_cover.jpg`.

## Recipe

1. **Find the moments.** Watch or sheet the source: `node kit/contact.js source.mp4 --every 2`. For speech, transcribe
   (Whisper-style tools if available, or the user's notes) and mark the lines worth keeping.
2. **Hook first.** The first 1.5 s must already show the point (the result, the space, the number). Cut the intro.
3. **Reframe.** Try `crop` with a focus; if the subject moves across the frame, split into parts with different
   `--focus` values and join them (`ffmpeg -f concat`), or use `pad`.
4. **Words on screen.** Muted viewers need them: a `SectionTitle` or `LowerThird` overlay from Remotion
   (`remotion-motion-graphics`), placed with `--overlay`. Keep text in the Reel safe zone (top 250, bottom 450,
   right 150).
5. **Sound.** The tool normalises the source. Music or effects: `node kit/mix.js out/x.mp4 --keep-audio --music m.mp3`
   (licensed music only; write its source in `brief.md`).
6. **Cover.** Design one in the grid look (`templates/cover-9x16.html`) rather than a random frame; test with
   `covertest.js --grid`.
7. **Check.** `node kit/contact.js out/x.mp4 --safe vertical` and look at every frame: subject in frame, nothing under
   the buttons, overlays on time, no black frames. Then deliver, or publish via `instagram-publisher` (`"reel": true`
   with the mp4 and cover in `public/social/`).

## Long video → several Reels

Mark 3-5 standalone moments (each with its own hook and payoff, 15-45 s), run `reframe.js` once per moment with
`--start/--end`, give each its own cover and caption. Never cut mid-sentence; end on the payoff.
