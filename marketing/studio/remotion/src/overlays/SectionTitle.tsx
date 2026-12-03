import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, Lang, dir, fontFamily, leading, tracking } from "../lib/brand";
import { EASE, SPRING, springAt, tween } from "../lib/motion";
import { MaskText } from "../lib/MaskText";
import { Sfx } from "../lib/Sfx";
import { useLayout, wipeClose, wipeOpen } from "./common";

export type SectionTitleProps = { number: string; title: string; kicker?: string; lang: Lang };

/** Section card (part 1, 2, 3 of a Reel or a longer video): wipes open from the reading-start side, number pops,
 * title rises, wipes away at the end. Sits in the upper middle of a Reel, the upper third of a 4:5 post, bottom-start in 16:9. */
export const SectionTitle: React.FC<SectionTitleProps> = ({ number, title, kicker, lang }) => {
  const frame = useCurrentFrame();
  const { s, aspect, safe, fps, dur } = useLayout();
  const rtl = lang === "ar";
  const open = tween(frame, fps, 0, 0.55, 0, 1, EASE.inOut);
  const close = tween(frame, fps, dur - 0.5, 0.45, 0, 1, EASE.in);
  const bar = tween(frame, fps, 0.3, 0.5, 0, 1, EASE.out);
  const n = springAt(frame, fps, 0.28, SPRING.bouncy);
  const k = tween(frame, fps, 0.45, 0.4, 0, 1);
  const pos: React.CSSProperties =
    aspect === "reel" ? { left: safe.left + 40 * s, right: safe.right, top: 560 * s }
    : aspect === "feed" ? { left: safe.left + 40 * s, right: safe.right + 40 * s, top: 300 * s }
    : { [rtl ? "right" : "left"]: safe.left, bottom: 110 * s };
  return (
    <AbsoluteFill dir={dir(lang)}>
      <div
        style={{
          position: "absolute",
          ...pos,
          display: "flex",
          alignItems: "center",
          gap: 40 * s,
          padding: `${38 * s}px ${56 * s}px`,
          borderRadius: 30 * s,
          background: "rgba(28, 42, 64, 0.94)",
          boxShadow: `0 ${24 * s}px ${60 * s}px rgba(0,0,0,.35)`,
          clipPath: close > 0 ? wipeClose(close, rtl) : wipeOpen(open, rtl),
          fontFamily: fontFamily(lang),
        }}
      >
        <div style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 132 * s, lineHeight: 1, color: C.orange, transform: `scale(${n})`, letterSpacing: -4 * s }}>
          {number}
        </div>
        <div style={{ width: 6 * s, alignSelf: "stretch", background: "rgba(255,255,255,.25)", transform: `scaleY(${bar})`, borderRadius: 3 * s }} />
        <div style={{ minWidth: 0 }}>
          {kicker ? (
            <div style={{ fontWeight: 800, fontSize: 30 * s, letterSpacing: rtl ? 0 : 4 * s, textTransform: "uppercase", color: "#a9c2de", opacity: k, marginBottom: 10 * s }}>
              {kicker}
            </div>
          ) : null}
          <MaskText text={title} lang={lang} start={0.42} stagger={0.06} style={{ fontWeight: 800, fontSize: 76 * s, lineHeight: leading(lang, 1.05), letterSpacing: tracking(lang, -1.5 * s), color: C.white, maxWidth: (aspect === "landscape" ? 1100 : 620) * s }} />
        </div>
      </div>
      <Sfx at={0.3} kind="whoosh" volume={0.5} />
      <Sfx at={0.3} kind="pop" volume={0.6} />
      <Sfx at={dur - 0.3} kind="swish" volume={0.4} />
    </AbsoluteFill>
  );
};
