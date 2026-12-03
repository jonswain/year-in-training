import React from "react";
import { useCurrentFrame } from "remotion";
import { polar } from "../components/layouts";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, COL, data, easeInOut, fmt, H, prog, W } from "../theme";

// One long spiral: every turn is 24 hours, every session is a segment in date order.
const cx = W / 2, cy = 1070, r1 = 385;
const turns = Math.ceil(data.timeDays);
const pitch = Math.min(48, (r1 - 70) / turns), r0 = r1 - pitch * turns;
const pt = (t: number) => polar(cx, cy, r0 + t * pitch, t);
const seg = (a: number, b: number) => {
  const n = Math.max(2, Math.ceil((b - a) * 90));
  return "M" + Array.from({ length: n + 1 }, (_, i) => pt(a + ((b - a) * i) / n).map((v) => v.toFixed(1)).join(" ")).join("L");
};
let acc = 0;
const segs = data.dots.map((d) => { const a = acc; acc += d.h / 24; return { a, b: acc, c: COL[d.c] }; });

export const TotalTime: React.FC = () => {
  const f = useCurrentFrame();
  const t = data.timeDays * prog(f, 14, 112, easeInOut);
  const head = pt(t);
  return (
    <SceneFrame eyebrow="Total time" size={190} lines={[<><Em>{fmt(t, 1)}</Em> days</>]}
      sub="of non-stop training. Each turn is 24 hours." foot={`${fmt(data.hours)} hours of moving time`}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <g fontFamily={BODY} fontSize={24} fill={C.ink3} textAnchor="middle" opacity={prog(f, 8, 24)}>
          {Array.from({ length: 24 }, (_, i) => {
            const a = polar(cx, cy, r1 + 8, i / 24), b = polar(cx, cy, r1 + (i % 6 ? 16 : 26), i / 24);
            return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.ink3} strokeWidth={i % 6 ? 2 : 4} />;
          })}
          <text x={cx + r1 + 54} y={cy + 8}>6 h</text><text x={cx} y={cy + r1 + 54}>12 h</text><text x={cx - r1 - 56} y={cy + 8}>18 h</text>
        </g>
        {segs.filter((s) => s.a < t).map((s, i) => <path key={i} d={seg(s.a, Math.min(s.b, t))} fill="none" stroke={s.c} strokeWidth={pitch - Math.min(5, pitch * 0.3)} />)}
        <circle cx={head[0]} cy={head[1]} r={13} fill="#fff" />
      </svg>
    </SceneFrame>
  );
};
