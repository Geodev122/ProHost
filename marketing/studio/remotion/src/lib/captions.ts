import type { Caption } from "@remotion/captions";

/**
 * Word timings for captions.
 * Best: real timings from a transcription of the actual voice (creative-claw `transcribe`, Picsart `media_transcribe`,
 * or the TTS provider's alignment), converted to Caption[] (text with a leading space for every word but the first).
 * Fallback (no voice yet): spread each line's words over its [start, end] by character length, so captions and
 * motion can be designed now and swapped for real timings later without touching the layout.
 */
export function estimateCaptions(lines: { start: number; end: number; say: string }[]): Caption[] {
  const out: Caption[] = [];
  for (const l of lines) {
    const words = l.say.trim().split(/\s+/);
    const weights = words.map((w) => w.length + 2);
    const total = weights.reduce((a, b) => a + b, 0);
    const span = (l.end - l.start) * 1000 * 0.92; // leave a breath at the end of the line
    let t = l.start * 1000;
    words.forEach((w, i) => {
      const d = (weights[i] / total) * span;
      out.push({ text: (out.length ? " " : "") + w, startMs: Math.round(t), endMs: Math.round(t + d), timestampMs: Math.round(t + d / 2), confidence: null });
      t += d;
    });
  }
  return out;
}
