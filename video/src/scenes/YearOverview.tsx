import React from "react";
import { useCurrentFrame } from "remotion";
import { CAL, calDays, calendarLayout, calMonths, calRows, calXY, titleLayout } from "../components/layouts";
import { CountUp, Em, SceneFrame } from "../components/SceneFrame";
import { from, SessionDots } from "../components/SessionDots";
import { BODY, C, COL, CW, data, DISPLAY, H, M, profile, prog, W } from "../theme";

const raceDays = [...new Set(data.dots.filter((d) => d.race).map((d) => d.d))];
const tiles = profile.tiles;
const races = data.dots.some((d) => d.race);
const cols = tiles.length > 4 ? 3 : 2;

export const YearOverview: React.FC = () => {
  const f = useCurrentFrame();
  const s = CAL.cell - 4;
  return (
    <SceneFrame
      eyebrow="The whole year"
      at={14}
      lines={[<><Em><CountUp to={data.hours} at={20} /></Em> hours.</>, <><CountUp to={data.sessions} at={25} /> sessions.</>]}
      sub={`Trained on ${data.activeDays} of ${data.days} days. Every square is a day${races ? "; ringed ones are race days" : ""}.`}
      foot={profile.yearFoot}
    >
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {calDays.map((d, i) => {
          const { x, y } = calXY(d);
          return <rect key={d} x={x - s / 2} y={y - s / 2} width={s} height={s} rx={s * 0.16} fill={C.empty} opacity={prog(f, 8 + i * 0.08, 22 + i * 0.08)} />;
        })}
        <g fontFamily={BODY} fontSize={22} fill={C.ink3} opacity={prog(f, 26, 44)}>
          {calMonths.map((m) => <text key={m.name} x={m.x} y={m.y}>{m.name}</text>)}
          {calRows.map((r, i) => <text key={i} x={M} y={r.y}>{r.t}</text>)}
        </g>
      </svg>
      <SessionDots from={from("title", "year", titleLayout())} to={calendarLayout} at={2} dur={34} stagger={26} swirl={0.12} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {raceDays.map((d, i) => {
          const { x, y } = calXY(d);
          const p = prog(f, 74 + i * 5, 92 + i * 5);
          const z = s + 6 + (1 - p) * 70;
          return <rect key={d} x={x - z / 2} y={y - z / 2} width={z} height={z} rx={7} fill="none" stroke={C.ink} strokeWidth={3.5} opacity={p} />;
        })}
      </svg>
      <div style={{ position: "absolute", left: M, top: 1262, width: CW, display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 2, background: C.line, borderRadius: 18, overflow: "hidden", opacity: prog(f, 52, 66) }}>
        {tiles.map((t, i) => (
          <div key={t.k} style={{ background: C.panel, padding: cols > 2 ? "13px 20px 11px" : "13px 26px 11px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, font: `400 23px/1.3 ${BODY}`, color: C.ink2, whiteSpace: "nowrap" }}>
              <i style={{ width: 16, height: 16, borderRadius: 4, display: t.c || t.ring ? undefined : "none", ...(t.c ? { background: COL[t.c] } : { border: `3px solid ${C.ink}`, boxSizing: "border-box" }) }} />{t.k}
            </div>
            <div style={{ font: `700 60px/1.05 ${DISPLAY}` }}>
              <CountUp to={t.v} at={56 + i * 4} dur={36} dp={t.dp} /><span style={{ fontSize: 32, fontWeight: 600, color: C.ink2, marginLeft: 8 }}>{t.u}</span>
            </div>
          </div>
        ))}
      </div>
    </SceneFrame>
  );
};
