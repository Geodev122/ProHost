import { Easing, interpolate, spring, SpringConfig } from "remotion";

// The same curves as kit/motion.js, so HTML and Remotion pieces move alike.
export const EASE = {
  out: Easing.bezier(0.16, 1, 0.3, 1), // entrances
  outSoft: Easing.bezier(0.33, 1, 0.68, 1), // big/heavy things
  in: Easing.bezier(0.7, 0, 0.84, 0), // exits
  inOut: Easing.bezier(0.65, 0, 0.35, 1), // moves on screen, camera
  whip: Easing.bezier(0.87, 0, 0.13, 1), // whip transitions
  back: Easing.bezier(0.34, 1.56, 0.64, 1), // small overshoot
};

export const SPRING: Record<"gentle" | "snappy" | "bouncy" | "heavy", Partial<SpringConfig>> = {
  gentle: { stiffness: 120, damping: 20, mass: 1 },
  snappy: { stiffness: 400, damping: 30, mass: 1 },
  bouncy: { stiffness: 220, damping: 12, mass: 1 },
  heavy: { stiffness: 90, damping: 20, mass: 1.6 },
};

/** 0→1 spring that starts at `startSec`. */
export const springAt = (frame: number, fps: number, startSec: number, cfg: Partial<SpringConfig> = SPRING.snappy) =>
  spring({ frame: frame - Math.round(startSec * fps), fps, config: cfg });

/** Eased tween between two values from `startSec` over `durSec`, clamped on both sides. */
export const tween = (frame: number, fps: number, startSec: number, durSec: number, from: number, to: number, ease = EASE.out) =>
  interpolate(frame, [startSec * fps, (startSec + durSec) * fps], [from, to], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** Exit progress 0→1 that ends exactly at `endSec` (exits are shorter than entrances). */
export const exitAt = (frame: number, fps: number, endSec: number, durSec = 0.35) => tween(frame, fps, endSec - durSec, durSec, 0, 1, EASE.in);
