import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Caption } from "@remotion/captions";
import { C, Lang, dir, fontFamily, leading, tracking } from "./lib/brand";
import { EASE, SPRING, springAt, tween, exitAt } from "./lib/motion";
import { MaskText } from "./lib/MaskText";
import { Captions } from "./lib/Captions";
import { Sfx } from "./lib/Sfx";
import { estimateCaptions } from "./lib/captions";

export type Beat = {
  start: number;
  end: number;
  say: string; // the spoken line (drives captions)
  kind: "title" | "point" | "end";
  head: string; // on-screen headline (\n = line break)
  accent?: string[];
  sub?: string;
  n?: number;
};
export type ExplainerProps = {
  lang: Lang;
  beats: Beat[];
  voice?: string; // file in public/, e.g. "voice/explainer_en.wav"
  voiceAt?: number;
  captions?: Caption[]; // real word timings; estimated from beats when missing
  showCaptions?: boolean;
};

const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1300px 1000px at ${70 + Math.sin(t * 0.3) * 12}% ${Math.cos(t * 0.25) * 8}%, #33608f 0%, ${C.navy2} 45%, ${C.navy} 100%)` }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.10) 1.6px, transparent 1.6px)", backgroundSize: "28px 28px", transform: `translateY(${-(t * 6) % 28}px)` }} />
    </AbsoluteFill>
  );
};

// Retention device: shows where we are in the list ("2 of 3"), so viewers stay for the rest.
const Progress: React.FC<{ beats: Beat[]; lang: Lang }> = ({ beats, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const points = beats.filter((b) => b.kind === "point");
  if (!points.length) return null;
  const vis = tween(frame, fps, points[0].start, 0.4, 0, 1) * (1 - tween(frame, fps, points[points.length - 1].end - 0.3, 0.3, 0, 1));
  return (
    <div dir={dir(lang)} style={{ position: "absolute", top: 270, left: 110, width: 800, display: "flex", gap: 14, opacity: vis }}>
      {points.map((b, i) => {
        const fill = interpolate(t, [b.start, b.end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={i} style={{ flex: 1, height: 10, borderRadius: 5, background: "rgba(255,255,255,.18)", overflow: "hidden" }}>
            <div style={{ width: `${fill * 100}%`, height: "100%", background: C.orange, marginInlineStart: 0 }} />
          </div>
        );
      })}
    </div>
  );
};

const BeatView: React.FC<{ beat: Beat; lang: Lang }> = ({ beat, lang }) => {
  const frame = useCurrentFrame(); // relative to the beat's Sequence
  const { fps } = useVideoConfig();
  const len = beat.end - beat.start;
  const leave = beat.kind === "end" ? 0 : exitAt(frame, fps, len, 0.3);
  const font = fontFamily(lang);
  const headStyle: React.CSSProperties = {
    fontFamily: font,
    fontWeight: 800,
    fontSize: beat.kind === "title" ? 112 : 96,
    lineHeight: leading(lang, 1.02),
    letterSpacing: tracking(lang, -2.5),
    color: C.white,
  };
  const num = beat.n != null ? springAt(frame, fps, 0.05, SPRING.bouncy) : 0;
  const sub = tween(frame, fps, 0.55, 0.5, 0, 1);
  const logo = springAt(frame, fps, 0.1, SPRING.bouncy);
  // The opening beat is already on screen at frame 0 (muted autoplay, often the cover); its key words land at 0.3 s instead.
  const opening = beat.kind === "title" && beat.start === 0;
  const push = 1 + 0.03 * Math.min(1, frame / (len * fps)); // slow push-in: life without visible movement
  return (
    <AbsoluteFill dir={dir(lang)} style={{ transform: `translateY(${-leave * 90}px)`, opacity: 1 - leave }}>
      {/* Centred between the progress bar and the captions, so the frame isn't top-heavy. */}
      <div style={{ position: "absolute", left: 110, width: 800, top: 330, height: 1000, display: "flex", flexDirection: "column", justifyContent: "center", transform: `scale(${push})` }}>
        {beat.kind === "end" ? (
          <Img src={staticFile("mark.png")} style={{ width: 220, alignSelf: "flex-start", transform: `scale(${logo}) rotate(${(1 - logo) * -12}deg)`, marginBottom: 40 }} />
        ) : null}
        {beat.n != null ? (
          <div
            style={{
              fontFamily: '"Inter", sans-serif',
              fontWeight: 800,
              fontSize: 300,
              lineHeight: 0.9,
              color: "transparent",
              WebkitTextStroke: `5px ${C.orange}`,
              transform: `scale(${0.6 + 0.4 * num}) rotate(${(1 - num) * -10}deg)`,
              transformOrigin: lang === "ar" ? "right bottom" : "left bottom",
              opacity: Math.min(1, num * 2),
              marginBottom: 20,
            }}
          >
            {String(beat.n).padStart(2, "0")}
          </div>
        ) : null}
        <MaskText text={beat.head} lang={lang} start={opening ? -1 : beat.n != null ? 0.2 : 0.05} pulseAt={opening ? 0.3 : undefined} accent={beat.accent} style={headStyle} />
        {beat.sub ? (
          <div style={{ fontFamily: font, fontWeight: 600, fontSize: lang === "ar" ? 48 : 44, lineHeight: 1.3, color: "rgba(255,255,255,.8)", marginTop: 34, opacity: sub, transform: `translateY(${(1 - sub) * 30}px)`, textWrap: "balance" } as React.CSSProperties}>
            {beat.sub}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

export const Explainer: React.FC<ExplainerProps> = ({ lang, beats, voice, voiceAt = 0, captions, showCaptions = true }) => {
  const { fps } = useVideoConfig();
  const caps = useMemo(() => captions ?? estimateCaptions(beats), [captions, beats]);
  return (
    <AbsoluteFill style={{ backgroundColor: C.navy }}>
      <Background />
      <Progress beats={beats} lang={lang} />
      {beats.map((b, i) => (
        <Sequence key={i} from={Math.round(b.start * fps)} durationInFrames={Math.round((b.end - b.start) * fps)} name={`${b.kind} ${b.n ?? ""}`}>
          <BeatView beat={b} lang={lang} />
        </Sequence>
      ))}
      {showCaptions ? <Captions captions={caps} lang={lang} /> : null}
      {voice ? (
        <Sequence from={Math.round(voiceAt * fps)} layout="none">
          <Audio src={staticFile(voice)} />
        </Sequence>
      ) : null}
      {/* Sound on every beat change: a whoosh whose peak lands on the cut, a pop for each number, a sparkle on the logo. */}
      {beats.map((b, i) => (i > 0 ? <Sfx key={"w" + i} at={b.start} kind="whoosh" volume={0.55} /> : null))}
      {beats.map((b, i) => (b.n != null ? <Sfx key={"p" + i} at={b.start + 0.12} kind="pop" volume={0.7} /> : null))}
      {beats.map((b, i) => (b.kind === "end" ? <Sfx key={"s" + i} at={b.start + 0.15} kind="sparkle" volume={0.6} /> : null))}
      <Sfx at={0.3} kind="impact" volume={0.6} />
    </AbsoluteFill>
  );
};

// Demo content (ProHost voice; Arabic is Lebanese). Replace with a script from instagram-script-writer.
export const DEMO: Record<Lang, Beat[]> = {
  en: [
    { start: 0, end: 3, kind: "title", say: "Three mistakes that keep your office empty.", head: "3 mistakes that keep\nyour office empty", accent: ["3", "empty"] },
    { start: 3, end: 6.6, kind: "point", n: 1, say: "One: you only rent by the month. Most people need a few hours, not a lease.", head: "Renting by the\nmonth only", accent: ["month"], sub: "Most people need a few hours, not a lease." },
    { start: 6.6, end: 10, kind: "point", n: 2, say: "Two: nobody can see when it's free.", head: "Nobody can see\nwhen it's free", accent: ["free"], sub: "No calendar, no requests." },
    { start: 10, end: 13.4, kind: "point", n: 3, say: "Three: slow replies. A request that waits is a request that leaves.", head: "Slow replies", accent: ["Slow"], sub: "A request that waits is a request that leaves." },
    { start: 13.4, end: 16, kind: "end", say: "Fix all three with ProHost.", head: "Fix all three\nwith ProHost", accent: ["ProHost"] },
  ],
  ar: [
    { start: 0, end: 3, kind: "title", say: "تلات أخطاء بتخلّي مكتبك فاضي.", head: "3 أخطاء بتخلّي\nمكتبك فاضي", accent: ["3", "فاضي"] },
    { start: 3, end: 6.6, kind: "point", n: 1, say: "واحد: بتأجّر بس بالشهر. أغلب الناس بدّن كم ساعة، مش عقد.", head: "بتأجّر بس\nبالشهر", accent: ["بالشهر"], sub: "أغلب الناس بدّن كم ساعة، مش عقد." },
    { start: 6.6, end: 10, kind: "point", n: 2, say: "تنين: ما حدا شايف إيمتى فاضي.", head: "ما حدا شايف\nإيمتى فاضي", accent: ["فاضي"], sub: "بلا calendar، ما في requests." },
    { start: 10, end: 13.4, kind: "point", n: 3, say: "تلاتة: الرد البطيء. الطلب يلّي بيستنّى، بيروح.", head: "الرد البطيء", accent: ["البطيء"], sub: "الطلب يلّي بيستنّى، بيروح." },
    { start: 13.4, end: 16, kind: "end", say: "صلّح التلاتة مع ProHost.", head: "صلّح التلاتة\nمع ProHost", accent: ["ProHost"] },
  ],
};

export const explainerDuration = (beats: Beat[], fps: number) => Math.ceil(Math.max(...beats.map((b) => b.end)) * fps);
export { EASE };
