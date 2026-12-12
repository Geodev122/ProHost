import React from "react";
import { Composition } from "remotion";
import { DEMO, Explainer, ExplainerProps, explainerDuration } from "./Explainer";
import { SectionTitle, SectionTitleProps } from "./overlays/SectionTitle";
import { ComparisonCard, ComparisonCardProps } from "./overlays/ComparisonCard";
import { AnimatedCounter, AnimatedCounterProps } from "./overlays/AnimatedCounter";
import { LowerThird, LowerThirdProps } from "./overlays/LowerThird";

const FPS = 30;

// Overlays render with a transparent background (see the transparent render recipe in remotion-motion-graphics).
// Defaults are Instagram Reels (1080x1920). Override any prop from the CLI: --props='{"title":"..."}'; any size with
// --width/--height: 1080x1350 for 4:5 feed posts, 1920x1080 for landscape (layouts and safe zones follow the aspect).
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
      id="SectionTitle"
      component={SectionTitle}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={4 * FPS}
      defaultProps={{ number: "01", kicker: "Part", title: "Why good spaces sit empty", lang: "en" } satisfies SectionTitleProps}
    />
    <Composition
      id="ComparisonCard"
      component={ComparisonCard}
      width={1080}
      height={1920}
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
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={4 * FPS}
      defaultProps={{ to: 57, suffix: "%", label: "of the week your space sits empty", lang: "en" } satisfies AnimatedCounterProps}
    />
    <Composition
      id="LowerThird"
      component={LowerThird}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={5 * FPS}
      defaultProps={{ name: "Name Surname", role: "Role · Company", lang: "en" } satisfies LowerThirdProps}
    />
  </>
);
