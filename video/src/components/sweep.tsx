import React from "react";
import { AbsoluteFill } from "remotion";
import type { TransitionPresentation, TransitionPresentationComponentProps } from "@remotion/transitions";

export type Enter = { color: string; kind: "right" | "left" | "up" | "circle" };

// Each clip takes 0 (hidden) to 1 (full screen).
const CLIP: Record<Enter["kind"], (t: number) => string> = {
  right: (t) => { const x = -30 + t * 130; return `polygon(-60% 0, ${x + 30}% 0, ${x}% 100%, -60% 100%)`; },
  left: (t) => { const x = 130 - t * 130; return `polygon(160% 0, ${x - 30}% 0, ${x}% 100%, 160% 100%)`; },
  up: (t) => { const y = 112 - t * 112; return `polygon(0 ${y}%, 100% ${y - 12}%, 100% 130%, 0 130%)`; },
  circle: (t) => `circle(${t * 62}% at 50% 50%)`,
};

/** A shape in the next scene's colour crosses the screen and leaves that scene behind it. */
const Sweep: React.FC<TransitionPresentationComponentProps<Enter>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  if (presentationDirection === "exiting") return <AbsoluteFill>{children}</AbsoluteFill>;
  const clip = CLIP[passedProps.kind];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: passedProps.color, clipPath: clip(Math.min(1, p * 1.35)) }} />
      {/* once finished, drop the clip so nothing can be cut off at the edges */}
      <AbsoluteFill style={{ clipPath: p >= 1 ? undefined : clip(Math.max(0, (p - 0.26) / 0.74)) }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
export const sweep = (props: Enter): TransitionPresentation<Enter> => ({ component: Sweep, props });
