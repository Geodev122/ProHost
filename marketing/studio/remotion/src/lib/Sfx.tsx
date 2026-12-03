import React from "react";
import { Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import hits from "../../public/sfx/hits.json";

export type SfxKind = keyof typeof hits;

/** A sound effect whose hit (the loud moment) lands exactly on `at` seconds. Files come from kit/sfx.js (npm install). */
export const Sfx: React.FC<{ at: number; kind: SfxKind; volume?: number }> = ({ at, kind, volume = 0.8 }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence from={Math.round((at - hits[kind]) * fps)} layout="none" name={`sfx ${kind} @${at}s`}>
      <Audio src={staticFile(`sfx/${kind}.wav`)} volume={volume} />
    </Sequence>
  );
};
