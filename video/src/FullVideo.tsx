import React from "react";
import { Easing } from "remotion";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { SceneLength } from "./components/sceneLength";
import { sweep } from "./components/sweep";
import { SCENES } from "./scenes";
import { BAR, BEAT } from "./theme";

export const FULL_FRAMES = SCENES.reduce((n, s) => n + s.bars * BAR, 0);

// A transition overlaps two scenes, so the outgoing one runs a beat longer. Every scene then starts exactly on a bar.
export const FullVideo: React.FC = () => (
  <TransitionSeries>
    {SCENES.flatMap((s, i) => {
      const Scene = s.component;
      const tail = SCENES[i + 1]?.enter ? BEAT : 0;
      const seq = (
        <TransitionSeries.Sequence key={s.id} durationInFrames={s.bars * BAR + tail}><SceneLength.Provider value={s.bars * BAR}><Scene /></SceneLength.Provider></TransitionSeries.Sequence>
      );
      return s.enter
        ? [<TransitionSeries.Transition key={s.id + "-in"} presentation={sweep(s.enter)}
            timing={linearTiming({ durationInFrames: BEAT, easing: Easing.inOut(Easing.quad) })} />, seq]
        : [seq];
    })}
  </TransitionSeries>
);
