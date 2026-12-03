import React from "react";
import { Composition } from "remotion";
import { DEMO, Explainer, ExplainerProps, explainerDuration } from "./Explainer";
import { ChapterTitle, ChapterTitleProps } from "./overlays/ChapterTitle";
import { ComparisonCard, ComparisonCardProps } from "./overlays/ComparisonCard";
import { AnimatedCounter, AnimatedCounterProps } from "./overlays/AnimatedCounter";
import { LowerThird, LowerThirdProps } from "./overlays/LowerThird";

const FPS = 30;

// Overlays render with a transparent background (see the transparent render recipe in remotion-motion-graphics).
// Override any prop from the CLI: --props='{"title":"..."}'; any size with --width/--height (layouts scale).
export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Explainer"
      component={Explainer}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={explainerDuration(DEMO.en, FPS)}
      defaultProps={{ lang: "en", beats: DEMO.en } satisfies ExplainerProps}
      calculateMetadata={({ props }) => ({ durationInFrames: explainerDuration(props.beats, FPS) })}
    />
    <Composition
      id="ExplainerAr"
      component={Explainer}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={explainerDuration(DEMO.ar, FPS)}
      defaultProps={{ lang: "ar", beats: DEMO.ar } satisfies ExplainerProps}
      calculateMetadata={({ props }) => ({ durationInFrames: explainerDuration(props.beats, FPS) })}
    />
    <Composition
      id="ChapterTitle"
      component={ChapterTitle}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={4 * FPS}
      defaultProps={{ number: "01", kicker: "Chapter", title: "Why good spaces sit empty", lang: "en" } satisfies ChapterTitleProps}
    />
    <Composition
      id="ComparisonCard"
      component={ComparisonCard}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={6 * FPS}
      defaultProps={{
        title: "Monthly lease vs ProHost",
        left: { label: "Monthly lease", items: ["Empty 4 days a week", "One tenant, one price", "Calls and WhatsApp"] },
        right: { label: "ProHost", items: ["Rent by the hour or shift", "Your prices per slot", "Requests in one place"] },
        lang: "en",
      } satisfies ComparisonCardProps}
    />
    <Composition
      id="AnimatedCounter"
      component={AnimatedCounter}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={4 * FPS}
      defaultProps={{ to: 57, suffix: "%", label: "of the week your space sits empty", lang: "en" } satisfies AnimatedCounterProps}
    />
    <Composition
      id="LowerThird"
      component={LowerThird}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={5 * FPS}
      defaultProps={{ name: "Name Surname", role: "Role · Company", lang: "en" } satisfies LowerThirdProps}
    />
  </>
);
