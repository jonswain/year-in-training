import React from "react";
import { useCurrentFrame } from "remotion";
import { CountUp, Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, CATS, COL, CW, data, daysBetween, DISPLAY, fitSize, fmtDate, H, M, MON, prog, W } from "../theme";

// Weekly hours: the old sport grows up from the line, the new one grows down.
// The scene only runs when [switch] is set, but the file loads for everyone.
const sw = data.switch ?? { date: data.range[1], from: [], to: [], fromName: "", toName: "", lines: ["", ""], stats: [] };
const first = data.range[0];
const offset = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
const weekOf = (iso: string) => Math.floor((daysBetween(first, iso) + offset) / 7);
const sides = [sw.from, sw.to];
// hours per week, per side, per colour
const weeks = data.streak.flags.map(() => sides.map(() => Object.fromEntries(CATS.map((c) => [c, 0]))));
for (const d of data.dots) sides.forEach((s, k) => { if (s.includes(d.s)) weeks[weekOf(d.d)][k][d.c] += d.h; });
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const most = Math.max(0.1, ...weeks.flatMap((w) => w.map(sum)));
const newCol = COL[data.dots.find((d) => sw.to.includes(d.s))?.c ?? CATS[0]];
const axis = 985, px = 330 / most, cw = CW / weeks.length;
const x = (w: number) => M + w * cw;
const turn = x(weekOf(sw.date) + 1);

export const Switch: React.FC = () => {
  const f = useCurrentFrame();
  const grow = (w: number) => prog(f, 14 + w * 1.5, 34 + w * 1.5);
  const mark = prog(f, 92, 108);
  return (
    <SceneFrame eyebrow="The big switch" size={Math.min(...sw.lines.map((l) => fitSize(l || " ", 150)))} lines={[sw.lines[0], <Em color={newCol}>{sw.lines[1]}</Em>]} foot={`Hours each week: ${sw.fromName.toLowerCase()} above, ${sw.toName.toLowerCase()} below`}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} fontFamily={BODY}>
        <rect x={turn} y={axis - 350} width={W - M - turn} height={700} fill={newCol} opacity={0.1 * mark} />
        {weeks.map((w, i) => {
          const g = grow(i);
          return (
            <g key={i}>
              {w.map((cats, k) => {
                let y = 3;
                return CATS.filter((c) => cats[c]).map((c) => {
                  const h = cats[c] * px * g, top = k ? axis + y : axis - y - h;
                  y += h + 2;
                  return <rect key={k + c} x={x(i) + 2} y={top} width={cw - 4} height={h} rx={3} fill={COL[c]} />;
                });
              })}
            </g>
          );
        })}
        <line x1={M} x2={W - M} y1={axis} y2={axis} stroke={C.ink3} strokeWidth={2} opacity={prog(f, 6, 20)} />
        <g fontSize={28} fontWeight={600} fill={C.ink} paintOrder="stroke" stroke={C.bg} strokeWidth={8} strokeLinejoin="round" opacity={prog(f, 20, 36)}>
          <text x={M} y={axis - 318}>{sw.fromName}</text><text x={M} y={axis + 60}>{sw.toName}</text>
        </g>
        <g fontSize={22} fill={C.ink3} opacity={prog(f, 10, 26)}>
          {[0, 3, 6, 9].map((m) => <text key={m} x={x(weekOf(`${first.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`))} y={axis + 372}>{MON[m]}</text>)}
        </g>
      </svg>
      <div style={{ position: "absolute", left: M, top: 1385, width: CW, display: "flex", justifyContent: "space-between", alignItems: "baseline", opacity: mark }}>
        <span style={{ font: `400 28px/1.2 ${BODY}`, color: C.ink2 }}>Since {fmtDate(sw.date)}</span>
        {sw.stats.map(([v, u, k]) => (
          <span key={k} style={{ font: `700 72px/1 ${DISPLAY}` }}><CountUp to={v} at={94} dur={36} />{u ? <span style={{ fontSize: 36, color: C.ink2, marginLeft: 6 }}>{u}</span> : null}<span style={{ font: `400 28px/1 ${BODY}`, color: C.ink2, marginLeft: 12 }}>{k}</span></span>
        ))}
      </div>
    </SceneFrame>
  );
};
