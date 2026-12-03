import { createContext, useContext } from "react";
import { useVideoConfig } from "remotion";

/** Which scene this is, so SceneFrame can find its captions. Set in scenes.ts. */
export const SceneKey = createContext("");

/** Scene length in frames. Set by FullVideo, because useVideoConfig() is wrong there for scenes that enter through a transition. */
export const SceneLength = createContext<number | null>(null);
export const useSceneLength = () => {
  const own = useVideoConfig().durationInFrames;
  return useContext(SceneLength) ?? own;
};
