import React from "react";
import { useCurrentFrame } from "remotion";
import { CountUp, Em, Legend, SceneFrame } from "../components/SceneFrame";
import { BODY, C, CATS, COL, data, DISPLAY, fitSize, fmt, H, M, MON, prog, W } from "../theme";

const FULL = "January February March April May June July August September October November December".split(" ");
const months = data.months;
const best = months.reduce((a, b) => (b.h > a.h ? b : a));
const y0 = 690, rh = Math.min(74, 820 / months.length), x0 = M + 78, full = W - M - 96 - x0;

export const Months: React.FC = () => {
  const f = useCurrentFrame();
  const hi = prog(f, 112, 128);
  return (
    <SceneFrame eyebrow="Month by month" size={fitSize(FULL[best.m - 1], 170)} lines={[<Em>{FULL[best.m - 1]}</Em>]}
      sub={`My biggest month, with ${fmt(best.h, best.h < 10 ? 1 : 0)} hours.`} foot={`Average: ${fmt(data.hours / (data.days / 7), 1)} hours a week`}>
      <Legend at={16} y={608} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {months.map((m, i) => {
          const at = 16 + i * 7, p = prog(f, at, at + 34), y = y0 + i * rh;
          const len = (m.h / best.h) * full;
          const on = m === best;
          let x = x0;
          return (
            <g key={m.m} opacity={on ? 1 : 1 - 0.45 * hi}>
              <text x={M} y={y + rh / 2 + 9} fontFamily={BODY} fontSize={28} fontWeight={on ? 600 : 400} fill={on ? C.ink : C.ink2} opacity={p}>{MON[m.m - 1]}</text>
              <clipPath id={`m${m.m}`}><rect x={x0} y={y + 8} width={Math.max(0.1, len * p)} height={rh - 16} rx={8} /></clipPath>
              <g clipPath={`url(#m${m.m})`}>
                {CATS.map((c) => { const w = (m.cats[c] / best.h) * full; const r = <rect key={c} x={x} y={y + 8} width={Math.max(0, w - 3)} height={rh - 16} fill={COL[c]} />; x += w; return r; })}
              </g>
              <text x={x0 + len * p + 14} y={y + rh / 2 + 13} fontFamily={DISPLAY} fontWeight={700} fontSize={38} fill={on ? C.ink : C.ink2} opacity={p}><CountUp to={m.h} at={at} dur={34} dp={best.h < 10 ? 1 : 0} /> h</text>
            </g>
          );
        })}
      </svg>
    </SceneFrame>
  );
};
