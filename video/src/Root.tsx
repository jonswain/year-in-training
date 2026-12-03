import React from "react";
import { Composition } from "remotion";
import { FULL_FRAMES, FullVideo } from "./FullVideo";
import { SCENES } from "./scenes";
import { BAR, FPS, H, W } from "./theme";

export const Root: React.FC = () => (
  <>
    <Composition id="full" component={FullVideo} durationInFrames={FULL_FRAMES} fps={FPS} width={W} height={H} />
    {SCENES.map((s) => (
      <Composition key={s.id} id={s.id} component={s.component} durationInFrames={s.bars * BAR} fps={FPS} width={W} height={H} />
    ))}
  </>
);
