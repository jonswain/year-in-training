import React from "react";
import { random, useCurrentFrame } from "remotion";
import { COL, data, easeInOut, follows, H, mix, prog, W } from "../theme";

/** Where one session sits: centre, size, corner radius as a fraction of size (0.5 = circle), opacity. */
export type Place = { x: number; y: number; s: number; r: number; o: number };
export type Layout = Place[];

/** Dots waiting in a wide ring off screen. */
export const scattered: Layout = data.dots.map((_, i) => {
  const a = random(`a${i}`) * Math.PI * 2;
  const d = 1150 + random(`d${i}`) * 500;
  return { x: W / 2 + Math.cos(a) * d, y: H / 2 + Math.sin(a) * d, s: 26, r: 0.5, o: 1 };
});

/** Where the dots start: the previous scene's layout if it runs straight into this one, else off screen. */
export const from = (prev: string, here: string, layout: Layout) => (follows(prev, here) ? layout : scattered);

/** Moves every session from one layout to another, with a curved path and a per-dot delay. */
export const SessionDots: React.FC<{
  from: Layout; to: Layout; at?: number; dur?: number; stagger?: number; swirl?: number; breathe?: number; dim?: (i: number) => number;
}> = ({ from, to, at = 0, dur = 32, stagger = 18, swirl = 0.2, breathe = 0, dim }) => {
  const f = useCurrentFrame();
  const n = data.dots.length;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      {data.dots.map((dot, i) => {
        const a = from[i], b = to[i];
        const t0 = at + (i / n) * stagger;
        const t = prog(f, t0, t0 + dur, easeInOut);
        const bend = Math.sin(t * Math.PI) * swirl;
        const settle = prog(f, t0 + dur, t0 + dur + 20);
        const x = mix(a.x, b.x, t) - (b.y - a.y) * bend;
        const y = mix(a.y, b.y, t) + (b.x - a.x) * bend + Math.sin(f / 9 + b.x / 120) * breathe * settle;
        const s = mix(a.s, b.s, t), o = mix(a.o, b.o, t) * (dim ? dim(i) : 1);
        if (o < 0.01) return null;
        return <rect key={i} x={x - s / 2} y={y - s / 2} width={s} height={s} rx={s * mix(a.r, b.r, t)} fill={COL[dot.c]} fillOpacity={o} />;
      })}
    </svg>
  );
};
