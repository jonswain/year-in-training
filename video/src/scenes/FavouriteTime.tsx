import React from "react";
import { useCurrentFrame } from "remotion";
import { PUNCH, punchLayout, weekLayout } from "../components/layouts";
import { Em, SceneFrame } from "../components/SceneFrame";
import { from, SessionDots } from "../components/SessionDots";
import { BODY, C, data, fmt, H, M, mix, prog, W } from "../theme";

const fav = data.favourite;
const span: Record<string, [number, number]> = { morning: [0, 12], afternoon: [12, 17], evening: [17, 24] };
const [a, b] = span[fav.part];
const x0 = PUNCH.left + (Math.max(a, PUNCH.h0) - PUNCH.h0) * PUNCH.cw;
const x1 = PUNCH.left + (Math.min(b, PUNCH.h1 + 1) - PUNCH.h0) * PUNCH.cw;
const y0 = PUNCH.top + fav.dowIdx * PUNCH.ch;
const inFav = data.dots.map((d) => d.dow === fav.dowIdx && d.hr >= a && d.hr < b);
const hourLabel = (h: number) => (h === 0 ? "12am" : h === 12 ? "noon" : h < 12 ? `${h}am` : `${h - 12}pm`);

export const FavouriteTime: React.FC = () => {
  const f = useCurrentFrame();
  const hi = prog(f, 64, 84);
  const grow = (1 - hi) * 40;
  return (
    <SceneFrame at={10} eyebrow="Favourite time to train" lines={[<Em>{fav.dow}</Em>, `${fav.part}s.`]}
      sub={`${fmt(fav.h)} hours, more than any other part of the week.`} foot="Each dot sits at the hour the session started">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <g fontFamily={BODY} fontSize={25} fill={C.ink3} opacity={prog(f, 14, 32)}>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
            <g key={d}>
              <text x={M} y={PUNCH.top + (i + 0.5) * PUNCH.ch + 9} fill={i === fav.dowIdx ? C.ink : C.ink3}>{d}</text>
              <line x1={M} x2={W - M} y1={PUNCH.top + (i + 1) * PUNCH.ch} y2={PUNCH.top + (i + 1) * PUNCH.ch} stroke={C.line} opacity={i < 6 ? 1 : 0} />
            </g>
          ))}
          {[0, 3, 6, 9, 12, 15, 18, 21].filter((h) => h >= PUNCH.h0 && h <= PUNCH.h1 + 1).map((h) => <text key={h} x={PUNCH.left + (h - PUNCH.h0) * PUNCH.cw} y={PUNCH.top + 7 * PUNCH.ch + 28} textAnchor={h === PUNCH.h1 + 1 ? "end" : "middle"}>{hourLabel(h)}</text>)}
        </g>
        <rect x={x0 - grow} y={y0 + 3 - grow} width={x1 - x0 + 2 * grow} height={PUNCH.ch - 6 + 2 * grow} rx={16} fill={C.accent} fillOpacity={0.13 * hi} stroke={C.accent} strokeWidth={4} opacity={hi} />
      </svg>
      <SessionDots from={from("streak", "favourite-time", weekLayout)} to={punchLayout} at={2} dur={34} stagger={20} swirl={0.1} dim={(i) => (inFav[i] ? 1 : mix(1, 0.38, hi))} />
    </SceneFrame>
  );
};
