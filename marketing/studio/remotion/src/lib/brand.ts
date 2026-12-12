import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Same tokens as marketing/studio/kit/studio.css and the app (brand blue #2B5A8C; never #246BEE).
export const C = {
  steel: "#2b5a8c",
  steelL: "#4a78ab",
  steelC: "#e5edf6",
  orange: "#f25f4c",
  orangeD: "#d44432",
  orangeC: "#ffece9",
  navy: "#1c2a40",
  navy2: "#263752",
  ink: "#1f2a37",
  muted: "#5d6b7e",
  green: "#4caf72",
  greenC: "#e3f4ea",
  paper: "#f7f9fc",
  white: "#ffffff",
};

export type Lang = "en" | "ar";

const ARABIC = "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200E";
const faces: { family: string; url: string; weight: string; unicodeRange?: string }[] = [
  { family: "Inter", url: "fonts/inter-latin-600-normal.woff2", weight: "600" },
  { family: "Inter", url: "fonts/inter-latin-800-normal.woff2", weight: "800" },
  { family: "Cairo", url: "fonts/cairo-arabic-600-normal.woff2", weight: "600", unicodeRange: ARABIC },
  { family: "Cairo", url: "fonts/cairo-arabic-800-normal.woff2", weight: "800", unicodeRange: ARABIC },
  { family: "Cairo", url: "fonts/cairo-latin-800-normal.woff2", weight: "800", unicodeRange: "U+0000-00FF" },
];
// loadFont() blocks rendering until each face is loaded: no frame is ever drawn in a fallback font.
for (const f of faces) loadFont({ family: f.family, url: staticFile(f.url), weight: f.weight, unicodeRange: f.unicodeRange });

export const fontFamily = (lang: Lang) => (lang === "ar" ? '"Cairo", "Inter", sans-serif' : '"Inter", sans-serif');
export const dir = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");
// Arabic needs more line height and no negative tracking (letters join).
export const tracking = (lang: Lang, px: number) => (lang === "ar" ? 0 : px);
export const leading = (lang: Lang, lh: number) => (lang === "ar" ? Math.max(lh, 1.25) : lh);

// Safe zones (px at 1080 wide vertical / 1920 wide landscape): platform UI covers these edges.
export const SAFE = {
  vertical: { top: 250, bottom: 450, left: 70, right: 150 },
  landscape: { top: 54, bottom: 54, left: 96, right: 96 },
};
