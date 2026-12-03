import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, Lang, dir, fontFamily } from "../lib/brand";
import { EASE, SPRING, springAt, tween } from "../lib/motion";
import { Sfx } from "../lib/Sfx";
import { toDigits, useLayout } from "./common";

export type AnimatedCounterProps = {
  to: number;
  from?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: string;
  lang: Lang;
  digits?: "latn" | "arab";
};

/** Big number that counts up (fast, then settles), lands with a pop, label underneath. Numbers stay left-to-right in Arabic. */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({ to, from = 0, decimals = 0, prefix = "", suffix = "", label, lang, digits }) => {
  const frame = useCurrentFrame();
  const { s, aspect, safe, width, fps, dur } = useLayout();
  const inP = springAt(frame, fps, 0, SPRING.gentle);
  const count = tween(frame, fps, 0.3, 1.5, 0, 1, EASE.out);
  const land = springAt(frame, fps, 1.75, SPRING.bouncy);
  const bump = 1 + 0.07 * Math.sin(Math.min(1, land) * Math.PI);
  const lab = tween(frame, fps, 0.9, 0.5, 0, 1);
  const leave = tween(frame, fps, dur - 0.4, 0.35, 0, 1, EASE.in);
  const v = from + (to - from) * count;
  const num = toDigits(v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }), digits);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: aspect === "reel" ? 260 * s : 0, paddingLeft: safe.left, paddingRight: safe.right }}>
      <div
        dir={dir(lang)}
        style={{
          fontFamily: fontFamily(lang),
          textAlign: "center",
          padding: `${44 * s}px ${(aspect === "landscape" ? 80 : 56) * s}px ${50 * s}px`,
          maxWidth: width - safe.left - safe.right,
          boxSizing: "border-box",
          borderRadius: 40 * s,
          background: "rgba(28, 42, 64, 0.94)",
          boxShadow: `0 ${30 * s}px ${70 * s}px rgba(0,0,0,.35)`,
          opacity: Math.min(1, inP * 1.4) * (1 - leave),
          transform: `translateY(${(1 - inP) * 60 * s - leave * 40 * s}px) scale(${0.92 + 0.08 * inP})`,
        }}
      >
        <div dir="ltr" style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 230 * s, lineHeight: 1, letterSpacing: -6 * s, color: C.white, fontVariantNumeric: "tabular-nums", transform: `scale(${bump})` }}>
          {prefix}
          {num}
          <span style={{ color: C.orange }}>{suffix}</span>
        </div>
        <div style={{ fontWeight: 600, fontSize: 46 * s, lineHeight: 1.25, textWrap: "balance", color: "rgba(255,255,255,.8)", marginTop: 16 * s, opacity: lab, transform: `translateY(${(1 - lab) * 20 * s}px)` }}>{label}</div>
      </div>
      {[0.45, 0.65, 0.85, 1.05, 1.3, 1.55].map((t) => (
        <Sfx key={t} at={t} kind="tick" volume={0.45} />
      ))}
      <Sfx at={1.75} kind="pop" volume={0.7} />
    </AbsoluteFill>
  );
};
