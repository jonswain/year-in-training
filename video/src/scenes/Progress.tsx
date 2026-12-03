import React from "react";
import { useCurrentFrame } from "remotion";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, COL, CATS, CW, data, daysBetween, DISPLAY, easeInOut, fitSize, H, M, MON, prog, W, YEAR } from "../theme";
import type { YearData } from "../types";

type Chart = NonNullable<YearData["progress"]>["charts"][number];
// the scene only runs when there is an improvement to show, but the file loads for everyone
const p = data.progress ?? { big: "", rest: "", sub: "", foot: "", charts: [] };
const first = `${YEAR}-01-01`, span = Math.max(1, daysBetween(first, data.range[1]));
const x = (iso: string) => M + 20 + (daysBetween(first, iso) / span) * (CW - 40);
const mid = (m: number) => Math.min(W - M - 20, x(`${YEAR}-${String(m).padStart(2, "0")}-15`));
const solo = p.charts.length === 1;
const HEAD = 96; // a small chart's title

const layout = (c: Chart, top: number, bottom: number) => {
  // the scale fits the monthly averages with room for most single sessions; odd ones sit on the edge
  const vs = c.points.map((q) => q.v).sort((a, b) => a - b), at = (f: number) => vs[Math.floor(f * (vs.length - 1))];
  const lo = Math.min(at(0.03), ...c.months.map((m) => m.v)), hi = Math.max(at(0.97), ...c.months.map((m) => m.v));
  const y = (v: number) => bottom - Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1))) * (bottom - top);
  const line = c.months.map((m) => [mid(m.m), y(m.v)] as const);
  // the labels clear the stretch of line they sit beside: the first goes below it, the last above
  const near = (i: number) => line.filter((q) => Math.abs(q[0] - line[i][0]) < 190).map((q) => q[1]);
  const labelY = (i: number) => (i ? Math.min(...near(i)) - 34 : Math.max(...near(i)) + 70);
  return { c, top, y, line, labelY, col: COL[data.dots.find((d) => d.s === c.sport)?.c ?? CATS[0]] };
};
const step = (1455 - 690) / Math.max(1, p.charts.length);
const charts = p.charts.map((c, i) => (solo ? layout(c, 760, 1400) : layout(c, 690 + i * step + HEAD, 690 + (i + 1) * step - 34)));

export const Progress: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <SceneFrame eyebrow="Getting faster" size={Math.min(fitSize(p.big || " ", 150), fitSize(p.rest || " ", 150))} lines={[<Em>{p.big}</Em>, p.rest]} sub={p.sub} foot={p.foot}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {charts.map(({ c, top, y, line, labelY, col }, k) => {
          const g = f - k * 8, draw = prog(g, 50, solo ? 112 : 96, easeInOut), done = solo ? 106 : 90;
          return (
            <g key={c.sport}>
              {c.points.map((q, i) => {
                const t = prog(g, 12 + (i / c.points.length) * 40, 30 + (i / c.points.length) * 40);
                return <circle key={i} cx={x(q.d)} cy={y(q.v) + (1 - t) * (solo ? 60 : 25)} r={solo ? 9 : 6} fill={col} opacity={t * (0.75 - 0.35 * draw)} />;
              })}
              <path d={"M" + line.map((q) => q.join(" ")).join("L")} pathLength={1} strokeDasharray={`${draw} 2`} fill="none" stroke={C.ink} strokeWidth={solo ? 8 : 6} strokeLinecap="round" strokeLinejoin="round" opacity={draw > 0 ? 1 : 0} />
              {[0, line.length - 1].map((i) => {
                const [cx, cy] = line[i];
                return (
                  <g key={i} opacity={i ? prog(g, done, done + 16) : prog(g, 48, 60)}>
                    <circle cx={cx} cy={cy} r={solo ? 15 : 10} fill={C.bg} stroke={C.ink} strokeWidth={solo ? 7 : 5} />
                    {solo ? <text x={i ? cx + 15 : cx - 15} y={labelY(i)} textAnchor={i ? "end" : "start"} fontFamily={DISPLAY} fontWeight={700} fontSize={52} fill={C.ink} paintOrder="stroke" stroke={C.bg} strokeWidth={12} strokeLinejoin="round">{MON[c.months[i].m - 1]} {c.months[i].t}</text> : null}
                  </g>
                );
              })}
              {solo ? null : (
                <g opacity={prog(g, 10, 26)}>
                  {k ? <line x1={M} x2={W - M} y1={top - HEAD} y2={top - HEAD} stroke={C.line} strokeWidth={2} /> : null}
                  <text x={M} y={top - 40} fontFamily={DISPLAY} fontWeight={700} fontSize={46} fill={C.ink}>{c.name}</text>
                  <text x={W - M} y={top - 52} textAnchor="end" fontFamily={BODY} fontWeight={600} fontSize={28} fill={C.ink}>{c.change}</text>
                  <text x={W - M} y={top - 20} textAnchor="end" fontFamily={BODY} fontSize={24} fill={C.ink3}>{c.values}</text>
                </g>
              )}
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
