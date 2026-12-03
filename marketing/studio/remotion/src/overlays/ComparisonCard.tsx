import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, Lang, dir, fontFamily, leading, tracking } from "../lib/brand";
import { EASE, SPRING, springAt, tween } from "../lib/motion";
import { MaskText } from "../lib/MaskText";
import { Sfx } from "../lib/Sfx";
import { useLayout } from "./common";

type Side = { label: string; items: string[] };
export type ComparisonCardProps = { title?: string; left: Side; right: Side; lang: Lang };

const Icon: React.FC<{ good: boolean; size: number }> = ({ good, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
    {good ? <path d="M20 6 9 17l-5-5" /> : <path d="M6 6l12 12M18 6 6 18" />}
  </svg>
);

/** "Old way vs new way": the left card is the loser (muted, ✕), the right card the winner (white, ✓, lifts at the end). Rows reveal in pairs. */
export const ComparisonCard: React.FC<ComparisonCardProps> = ({ title, left, right, lang }) => {
  const frame = useCurrentFrame();
  const { s, portrait, fps, dur } = useLayout();
  const rows = Math.max(left.items.length, right.items.length);
  const rowAt = (i: number, side: 0 | 1) => 0.75 + i * 0.42 + side * 0.18;
  const leave = tween(frame, fps, dur - 0.4, 0.35, 0, 1, EASE.in);
  const win = springAt(frame, fps, rowAt(rows - 1, 1) + 0.45, SPRING.bouncy);
  const card = (side: Side, good: boolean, i: 0 | 1) => {
    const p = springAt(frame, fps, 0.15 + i * 0.12, SPRING.gentle);
    return (
      <div
        style={{
          flex: 1,
          minWidth: 0,
          borderRadius: 34 * s,
          padding: `${40 * s}px ${44 * s}px`,
          background: good ? C.white : "rgba(28, 42, 64, 0.94)",
          border: good ? `${4 * s}px solid ${C.orange}` : `${2 * s}px solid rgba(255,255,255,.12)`,
          color: good ? C.ink : "rgba(255,255,255,.86)",
          // The winner lifts (moves up, deeper shadow) instead of growing, so it never leaves the safe zone.
          boxShadow: `0 ${(24 + (good ? 16 * win : 0)) * s}px ${(60 + (good ? 30 * win : 0)) * s}px rgba(0,0,0,${good ? 0.3 + 0.12 * win : 0.3})`,
          opacity: Math.min(1, p * 1.5),
          transform: `translateY(${((1 - p) * 80 - (good ? 14 * win : 0)) * s}px)`,
        }}
      >
        <div style={{ fontWeight: 800, fontSize: 46 * s, marginBottom: 26 * s, color: good ? C.steel : "rgba(255,255,255,.6)" }}>{side.label}</div>
        {side.items.map((it, r) => {
          const q = springAt(frame, fps, rowAt(r, i), SPRING.snappy);
          return (
            <div key={r} style={{ display: "flex", alignItems: "center", gap: 20 * s, padding: `${14 * s}px 0`, opacity: q, transform: `translateX(${(1 - q) * (lang === "ar" ? -40 : 40) * s}px)` }}>
              <div style={{ flex: "none", width: 48 * s, height: 48 * s, borderRadius: "50%", display: "grid", placeItems: "center", background: good ? C.green : "#64748b", transform: `scale(${q})` }}>
                <Icon good={good} size={28 * s} />
              </div>
              <div style={{ fontWeight: 600, fontSize: 38 * s, lineHeight: 1.25 }}>{it}</div>
            </div>
          );
        })}
      </div>
    );
  };
  return (
    <AbsoluteFill dir={dir(lang)} style={{ fontFamily: fontFamily(lang), opacity: 1 - leave, transform: `scale(${1 - leave * 0.04})` }}>
      <div style={{ position: "absolute", left: (portrait ? 110 : 140) * s, right: (portrait ? 150 : 140) * s, top: (portrait ? 250 : 54) * s, bottom: (portrait ? 450 : 54) * s, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {title ? (
          <MaskText text={title} lang={lang} start={0.05} style={{ fontWeight: 800, fontSize: (portrait ? 78 : 72) * s, lineHeight: leading(lang, 1.05), letterSpacing: tracking(lang, -1.5 * s), color: C.white, textAlign: "center", textShadow: "0 4px 24px rgba(0,0,0,.45)", marginBottom: 44 * s }} />
        ) : null}
        <div style={{ display: "flex", flexDirection: portrait ? "column" : "row", gap: (portrait ? 34 : 56) * s }}>
          {card(left, false, 0)}
          {card(right, true, 1)}
        </div>
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <React.Fragment key={r}>
          <Sfx at={rowAt(r, 0)} kind="tick" volume={0.5} />
          <Sfx at={rowAt(r, 1)} kind="pop" volume={0.6} />
        </React.Fragment>
      ))}
      <Sfx at={rowAt(rows - 1, 1) + 0.45} kind="chime" volume={0.5} />
    </AbsoluteFill>
  );
};
