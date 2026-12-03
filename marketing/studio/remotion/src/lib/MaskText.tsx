import React from "react";
import { interpolateColors, useCurrentFrame, useVideoConfig } from "remotion";
import { Lang, dir } from "./brand";
import { EASE, SPRING, springAt, exitAt, tween } from "./motion";

/**
 * Kinetic headline: each word rises out of its own mask on a spring, staggered.
 * Words in `accent` get the accent colour. Arabic is split by WORD only (letters join; splitting breaks shaping).
 * `out` (seconds) plays the exit: words leave upwards, faster than they came.
 * `pulseAt` (seconds): accent words start white and land in the accent colour with a scale pulse at that time. Use it with
 * a negative `start` on a video's first beat, so frame 0 already reads (muted autoplay, often the cover) and the key word still lands.
 */
export const MaskText: React.FC<{
  text: string;
  lang: Lang;
  start: number;
  out?: number;
  stagger?: number;
  accent?: string[];
  accentColor?: string;
  pulseAt?: number;
  style?: React.CSSProperties;
}> = ({ text, lang, start, out, stagger = 0.07, accent = [], accentColor = "#f25f4c", pulseAt, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = text.split("\n");
  let i = 0;
  const leave = out != null ? exitAt(frame, fps, out) : 0;
  const land = pulseAt != null ? tween(frame, fps, pulseAt, 0.16, 0, 1) : 1;
  const pulse = pulseAt != null ? 1 + 0.12 * Math.sin(tween(frame, fps, pulseAt, 0.55, 0, 1, EASE.out) * Math.PI) : 1;
  return (
    <div dir={dir(lang)} style={{ textWrap: "balance", ...style } as React.CSSProperties}>
      {lines.map((line, li) => (
        <div key={li}>
          {line.split(/\s+/).filter(Boolean).map((w, wi) => {
            const k = i++;
            const p = springAt(frame, fps, start + k * stagger, SPRING.snappy);
            const y = (1 - p) * 140 - leave * 140;
            const isAccent = accent.some((a) => w.replace(/[.,!?،؟]/g, "") === a);
            return (
              <React.Fragment key={wi}>
                {wi > 0 ? " " : null}
                <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", padding: "0.2em 0.06em 0.24em", margin: "-0.2em -0.06em -0.24em" }}>
                  <span
                    style={{
                      display: "inline-block",
                      transform: `translateY(${y}%)${isAccent && pulse !== 1 ? ` scale(${pulse})` : ""}`,
                      color: isAccent ? interpolateColors(land, [0, 1], ["#ffffff", accentColor]) : undefined,
                    }}
                  >
                    {w}
                  </span>
                </span>
              </React.Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
};
