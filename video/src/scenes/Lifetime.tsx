import React from "react";
import { useCurrentFrame } from "remotion";
import { CountUp, Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, CW, data, DISPLAY, fmt, fmtDate, H, M, prog, tone, W, YEAR } from "../theme";

// Everything on Strava, this year included: one bar a year, this year's in the main colour and the only one labelled, so a drop isn't pointed at.
const life = data.before?.lifetime ?? { since: +YEAR, first: data.range[0], sessions: data.sessions, hours: data.hours, km: data.distance.km, up: data.vert.m, everests: data.vert.everests, years: [{ y: +YEAR, h: data.hours }] };
const years = life.years;
const tallest = Math.max(...years.map((y) => y.h));
const biggest = years.find((y) => y.h === tallest)!;
const now = years[years.length - 1];
const x0 = M, x1 = W - M, base = 1240, top = 820;
const step = (x1 - x0) / years.length, bw = Math.min(90, step * 0.7);
const tiles: [number, number, string, string][] = [
  [life.sessions, 0, "", "sessions"],
  ...(life.km !== null ? [[life.km, 0, "km", "covered"] as [number, number, string, string]] : []), // left out when earlier distances are missing
  ...(life.everests >= 0.5 ? [[life.everests, 1, "", "Everests climbed"] as [number, number, string, string]] : []),
];

export const Lifetime: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <SceneFrame eyebrow="All time" lines={[<><Em><CountUp to={life.hours} at={10} dur={50} /></Em> hours</>, `since ${life.since}.`]}
      sub={`${years.length} years on Strava, ${YEAR} included.`}
      foot={biggest === now ? "My biggest year yet" : `First session: ${fmtDate(life.first)} ${life.first.slice(0, 4)}`}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {years.map((y, i) => {
          const at = 14 + i * (40 / years.length), p = prog(f, at, at + 30);
          const h = (y.h / tallest) * (base - top) * p, x = x0 + step * (i + 0.5), on = y === now;
          const label = years.length > 9 ? `’${String(y.y).slice(2)}` : String(y.y);
          return (
            <g key={y.y}>
              <rect x={x - bw / 2} y={base - h} width={bw} height={Math.max(0, h)} rx={8} fill={on ? C.accent : tone("#2c4a66")} />
              <text x={x} y={base + 44} textAnchor="middle" fontFamily={BODY} fontSize={years.length > 12 ? 20 : 25} fontWeight={on ? 600 : 400} fill={on ? C.ink : C.ink3} opacity={prog(f, at, at + 12)}>{label}</text>
              {on ? <text x={x} y={base - h - 18} textAnchor="middle" fontFamily={DISPLAY} fontWeight={700} fontSize={34} fill={C.ink} opacity={prog(f, at + 24, at + 36)}>{fmt(y.h)} h</text> : null}
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", left: M, top: 1335, width: CW, display: "grid", gridTemplateColumns: `repeat(${tiles.length}, 1fr)`, gap: 2, background: C.line, borderRadius: 18, overflow: "hidden", opacity: prog(f, 56, 70) }}>
        {tiles.map(([v, dp, u, k], i) => (
          <div key={k} style={{ background: C.panel, padding: "16px 24px 14px" }}>
            <div style={{ font: `700 56px/1.05 ${DISPLAY}`, whiteSpace: "nowrap" }}>
              <CountUp to={v} at={60 + i * 5} dur={36} dp={dp} />{u ? <span style={{ fontSize: 30, fontWeight: 600, color: C.ink2, marginLeft: 8 }}>{u}</span> : null}
            </div>
            <div style={{ font: `400 24px/1.3 ${BODY}`, color: C.ink2 }}>{k}</div>
          </div>
        ))}
      </div>
    </SceneFrame>
  );
};
