import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { Caption } from "@remotion/captions";
import { C, Lang, dir, fontFamily } from "./brand";

type Page = { startMs: number; durationMs: number; tokens: { text: string; fromMs: number; toMs: number }[] };

/**
 * Caption pages. A page never crosses a sentence end or a pause, so no word shows before it is spoken in the next
 * sentence and no page survives a scene cut. Within a sentence the words are spread evenly over the fewest pages that
 * fit `maxWords` and `maxChars` (9 words → 3 + 3 + 3, never 4 + 4 + 1: no lonely last word). Each page holds until
 * the next one starts when the gap is short, so captions don't flicker between words.
 */
export function paginate(captions: Caption[], maxWords = 4, maxChars = 22, pauseMs = 350): Page[] {
  const phrases: Caption[][] = [];
  captions.forEach((c, i) => {
    const prev = captions[i - 1];
    if (!prev || /[.!?؟:]\s*$/.test(prev.text) || c.startMs - prev.endMs > pauseMs) phrases.push([]);
    phrases[phrases.length - 1].push(c);
  });
  const chars = (cs: Caption[]) => cs.map((c) => c.text.trim()).join(" ").length;
  const pages: Page[] = [];
  for (const ph of phrases) {
    let chunks: Caption[][] = [];
    for (let k = Math.ceil(ph.length / maxWords); k <= ph.length; k++) {
      chunks = [];
      for (let j = 0, i = 0; j < k; j++) {
        const n = Math.round((ph.length - i) / (k - j));
        chunks.push(ph.slice(i, i + n));
        i += n;
      }
      if (chunks.every((c) => c.length <= maxWords && (c.length === 1 || chars(c) <= maxChars))) break;
    }
    for (const ch of chunks) {
      pages.push({
        startMs: ch[0].startMs,
        durationMs: ch[ch.length - 1].endMs - ch[0].startMs,
        tokens: ch.map((c, i) => ({ text: i ? c.text : c.text.trimStart(), fromMs: c.startMs, toMs: c.endMs })),
      });
    }
  }
  pages.forEach((p, i) => {
    const next = pages[i + 1];
    const end = p.startMs + p.durationMs;
    if (next && next.startMs - end < 400) p.durationMs = next.startMs - p.startMs;
    else p.durationMs += 250;
  });
  return pages;
}

/**
 * Voice-synced captions: a few words per page, the word being spoken pops and turns orange.
 * Sits in the lower part of the vertical safe zone (above the platform's caption/buttons area).
 */
export const Captions: React.FC<{ captions: Caption[]; lang: Lang; bottom?: number; size?: number }> = ({ captions, lang, bottom = 470, size = 66 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const pages = useMemo(() => paginate(captions), [captions]);
  const page = pages.find((p) => ms >= p.startMs && ms < p.startMs + p.durationMs);
  if (!page) return null;
  const inP = Math.min(1, (ms - page.startMs) / 120);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: bottom, pointerEvents: "none" }}>
      <div
        dir={dir(lang)}
        data-caption
        style={{
          fontFamily: fontFamily(lang),
          fontWeight: 800,
          fontSize: size,
          lineHeight: lang === "ar" ? 1.35 : 1.15,
          color: C.white,
          textAlign: "center",
          maxWidth: 820,
          marginRight: 80, // keep clear of the right-hand button column
          textWrap: "balance", // a page that needs two lines splits evenly, never one orphan word
          textShadow: "0 4px 18px rgba(0,0,0,.55), 0 0 2px rgba(0,0,0,.6)",
          opacity: inP,
          transform: `translateY(${(1 - inP) * 16}px)`,
        } as React.CSSProperties}
      >
        {page.tokens.map((t, i) => {
          const active = ms >= t.fromMs && ms < t.toMs;
          const pop = active ? 1 + 0.08 * Math.max(0, 1 - (ms - t.fromMs) / 140) : 1;
          return (
            <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: active ? C.orange : undefined, transform: `scale(${pop})` }}>
              {t.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
