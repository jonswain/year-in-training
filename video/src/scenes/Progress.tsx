import React from "react";
import { useCurrentFrame } from "remotion";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, COL, CATS, CW, data, daysBetween, DISPLAY, easeInOut, fitSize, H, M, MON, prog, W, YEAR } from "../theme";

// the scene only runs when there is an improvement to show, but the file loads for everyone
const p = data.progress ?? { sport: "", big: "", rest: "", sub: "", foot: "", points: [{ d: data.range[0], v: 1 }], months: [{ m: 1, v: 1, t: "" }] };
const col = COL[data.dots.find((d) => d.s === p.sport)?.c ?? CATS[0]];
const first = `${YEAR}-01-01`, span = Math.max(1, daysBetween(first, data.range[1]));
const x = (iso: string) => M + 20 + (daysBetween(first, iso) / span) * (CW - 40);
const mid = (m: number) => Math.min(W - M - 20, x(`${YEAR}-${String(m).padStart(2, "0")}-15`));
// the scale fits the monthly averages with room for most single sessions; odd ones sit on the edge
const vs = p.points.map((q) => q.v).sort((a, b) => a - b), at = (f: number) => vs[Math.floor(f * (vs.length - 1))];
const lo = Math.min(at(0.03), ...p.months.map((m) => m.v)), hi = Math.max(at(0.97), ...p.months.map((m) => m.v));
const top = 760, bottom = 1400;
const y = (v: number) => bottom - Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1))) * (bottom - top);
const line = p.months.map((m) => [mid(m.m), y(m.v)] as const);
// the labels clear the stretch of line they sit beside: the first goes below it, the last above
const last = line.length - 1, ends = [0, last];
const near = (i: number) => line.filter((q) => Math.abs(q[0] - line[i][0]) < 190).map((q) => q[1]);
const labelY = (i: number) => (i ? Math.min(...near(i)) - 34 : Math.max(...near(i)) + 70);

export const Progress: React.FC = () => {
  const f = useCurrentFrame();
  const draw = prog(f, 50, 112, easeInOut);
  return (
    <SceneFrame eyebrow="Getting faster" size={Math.min(fitSize(p.big || " ", 150), fitSize(p.rest || " ", 150))} lines={[<Em>{p.big}</Em>, p.rest]} sub={p.sub} foot={p.foot}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {p.points.map((q, i) => {
          const t = prog(f, 12 + (i / p.points.length) * 40, 30 + (i / p.points.length) * 40);
          return <circle key={i} cx={x(q.d)} cy={y(q.v) + (1 - t) * 60} r={9} fill={col} opacity={t * (0.75 - 0.35 * draw)} />;
        })}
        <path d={"M" + line.map((q) => q.join(" ")).join("L")} pathLength={1} strokeDasharray={`${draw} 2`} fill="none" stroke={C.ink} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={draw > 0 ? 1 : 0} />
        {ends.map((i) => {
          const t = i ? prog(f, 106, 122) : prog(f, 48, 60);
          const [cx, cy] = line[i];
          return (
            <g key={i} opacity={t}>
              <circle cx={cx} cy={cy} r={15} fill={C.bg} stroke={C.ink} strokeWidth={7} />
              <text x={i ? cx + 15 : cx - 15} y={labelY(i)} textAnchor={i ? "end" : "start"} fontFamily={DISPLAY} fontWeight={700} fontSize={52} fill={C.ink} paintOrder="stroke" stroke={C.bg} strokeWidth={12} strokeLinejoin="round">{MON[p.months[i].m - 1]} {p.months[i].t}</text>
            </g>
          );
        })}
        <g fontFamily={BODY} fontSize={24} fill={C.ink3} textAnchor="middle" opacity={prog(f, 10, 26)}>
          {MON.map((m, i) => (mid(i + 1) < W - M - 20 || i + 1 === +data.range[1].slice(5, 7)) && `${YEAR}-${String(i + 1).padStart(2, "0")}-01` <= data.range[1] && i % 2 === 0 ? <text key={m} x={mid(i + 1)} y={1490}>{m}</text> : null)}
        </g>
      </svg>
    </SceneFrame>
  );
};
