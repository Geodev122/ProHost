import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, Lang, dir, fontFamily } from "../lib/brand";
import { EASE, tween } from "../lib/motion";
import { Sfx } from "../lib/Sfx";
import { useLayout, wipeClose, wipeOpen } from "./common";

export type LowerThirdProps = { name: string; role: string; lang: Lang };

/** Name + role in the lower third: accent block grows, name plate wipes open, role follows; reverses out at the end. */
export const LowerThird: React.FC<LowerThirdProps> = ({ name, role, lang }) => {
  const frame = useCurrentFrame();
  const { s, aspect, safe, fps, dur } = useLayout();
  const rtl = lang === "ar";
  const block = tween(frame, fps, 0, 0.35, 0, 1, EASE.out);
  const plate = tween(frame, fps, 0.12, 0.55, 0, 1, EASE.inOut);
  const sub = tween(frame, fps, 0.4, 0.5, 0, 1, EASE.inOut);
  const out = tween(frame, fps, dur - 0.55, 0.45, 0, 1, EASE.in);
  const outBlock = tween(frame, fps, dur - 0.2, 0.2, 0, 1, EASE.in);
  const pos: React.CSSProperties =
    aspect === "reel" ? { left: safe.left + 40 * s, bottom: safe.bottom + 70 * s }
    : aspect === "feed" ? { [rtl ? "right" : "left"]: safe.left + 40 * s, bottom: safe.bottom + 60 * s }
    : { [rtl ? "right" : "left"]: safe.left, bottom: 96 * s };
  return (
    <AbsoluteFill dir={dir(lang)} style={{ fontFamily: fontFamily(lang) }}>
      <div style={{ position: "absolute", ...pos, display: "flex", alignItems: "stretch", gap: 14 * s }}>
        <div style={{ width: 14 * s, borderRadius: 7 * s, background: C.orange, transform: `scaleY(${block * (1 - outBlock)})`, transformOrigin: "bottom" }} />
        <div>
          <div style={{ display: "inline-block", background: "rgba(28, 42, 64, 0.95)", color: C.white, fontWeight: 800, fontSize: 58 * s, padding: `${16 * s}px ${34 * s}px`, borderRadius: 16 * s, clipPath: out > 0 ? wipeClose(out, rtl) : wipeOpen(plate, rtl) }}>
            {name}
          </div>
          <div />
          <div style={{ display: "inline-block", marginTop: 10 * s, background: C.white, color: C.steel, fontWeight: 600, fontSize: 36 * s, padding: `${10 * s}px ${26 * s}px`, borderRadius: 12 * s, clipPath: out > 0 ? wipeClose(out, rtl) : wipeOpen(sub, rtl) }}>
            {role}
          </div>
        </div>
      </div>
      <Sfx at={0.3} kind="swish" volume={0.5} />
    </AbsoluteFill>
  );
};
