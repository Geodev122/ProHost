import { useVideoConfig } from "remotion";

/** reel = 9:16 (Reels, Stories), feed = 4:5 or other portrait (Instagram feed), landscape = 16:9 and square. */
export type Aspect = "reel" | "feed" | "landscape";

/** Safe zones in design pixels (1080 wide for portrait, 1920 wide for landscape); same values as the HTML kit. */
const SAFE: Record<Aspect, { top: number; bottom: number; left: number; right: number }> = {
  reel: { top: 250, bottom: 450, left: 70, right: 150 }, // Instagram's buttons on the right, caption and audio line at the bottom
  feed: { top: 60, bottom: 60, left: 70, right: 70 },
  landscape: { top: 54, bottom: 54, left: 96, right: 96 },
};

/** Layout scale (1 at 1080 wide portrait or 1920 wide landscape), the aspect, and its safe zone in output pixels. */
export const useLayout = () => {
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const portrait = height > width;
  const aspect: Aspect = !portrait ? "landscape" : height / width > 1.6 ? "reel" : "feed";
  const s = portrait ? width / 1080 : width / 1920;
  const z = SAFE[aspect];
  const safe = { top: z.top * s, bottom: z.bottom * s, left: z.left * s, right: z.right * s };
  return { s, portrait, aspect, safe, width, height, fps, dur: durationInFrames / fps };
};

/** Clip-path that opens (p: 0→1) from the reading-start side (left in English, right in Arabic). */
export const wipeOpen = (p: number, rtl: boolean) => {
  const hide = `${((1 - p) * 100).toFixed(2)}%`;
  return rtl ? `inset(0 0 0 ${hide})` : `inset(0 ${hide} 0 0)`;
};

/** Clip-path that closes (p: 0→1) towards the reading-end side. */
export const wipeClose = (p: number, rtl: boolean) => {
  const hide = `${(p * 100).toFixed(2)}%`;
  return rtl ? `inset(0 ${hide} 0 0)` : `inset(0 0 0 ${hide})`;
};

export const toDigits = (s: string, digits?: "latn" | "arab") =>
  digits === "arab" ? s.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]).replace(/,/g, "٬").replace(/\./g, "٫") : s;
