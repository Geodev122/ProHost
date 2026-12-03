import { useVideoConfig } from "remotion";

/** Layout scale: 1 at 1920 wide (landscape) or 1080 wide (portrait), so one overlay renders at any size. */
export const useLayout = () => {
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const portrait = height > width;
  return { s: portrait ? width / 1080 : width / 1920, portrait, width, height, fps, dur: durationInFrames / fps };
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
