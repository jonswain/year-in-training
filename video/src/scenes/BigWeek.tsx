import React from "react";
import { useCurrentFrame } from "remotion";
import { Em, Legend, SceneFrame } from "../components/SceneFrame";
import { BODY, C, CATS, COL, CW, data, DISPLAY, fmt, fmtDate, H, M, prog, W } from "../theme";

const wk = data.bigWeek;
const tot = wk.days.map((d) => CATS.reduce((s, c) => s + d[c], 0));
const max = Math.max(...tot);
const bw = CW / 7, base = 1430, full = 640;

export const BigWeek: React.FC = () => {
  const f = useCurrentFrame();
  const sofar = tot.reduce((s, h, i) => s + h * prog(f, 16 + i * 9, 48 + i * 9), 0);
  return (
    <SceneFrame eyebrow="Biggest week" size={190} lines={[<><Em>{fmt(sofar, 1)}</Em> hours</>]}
      sub={`${fmtDate(wk.start)} to ${fmtDate(wk.end)}.`} foot={`A normal week: ${fmt(data.hours / (data.days / 7), 1)} hours`}>
      <Legend at={16} y={625} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <line x1={M} x2={W - M} y1={base + 2} y2={base + 2} stroke={C.line} strokeWidth={3} opacity={prog(f, 8, 20)} />
        {wk.days.map((d, i) => {
          const at = 16 + i * 9, p = prog(f, at, at + 32), x = M + i * bw + 10, w = bw - 20, h = (tot[i] / max) * full;
          let y = base;
          return (
            <g key={i}>
              <clipPath id={`d${i}`}><rect x={x} y={base - h * p} width={w} height={h * p + 14} rx={12} /></clipPath>
              <g clipPath={`url(#d${i})`}>
                {CATS.map((c) => { const s = (d[c] / max) * full; y -= s; return <rect key={c} x={x} y={y + 3} width={w} height={Math.max(0, s - 3)} fill={COL[c]} />; })}
              </g>
              <rect x={x} y={base + 4} width={w} height={14} fill={C.bg} />
              <text x={x + w / 2} y={base - h * p - 18} textAnchor="middle" fontFamily={DISPLAY} fontWeight={700} fontSize={44} fill={C.ink} opacity={p}>{tot[i] > 0 ? fmt(tot[i] * p, 1) : "rest"}</text>
              <text x={x + w / 2} y={base + 46} textAnchor="middle" fontFamily={BODY} fontSize={28} fill={C.ink2} opacity={prog(f, 10, 24)}>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}</text>
            </g>
          );
        })}
      </svg>
    </SceneFrame>
  );
};
