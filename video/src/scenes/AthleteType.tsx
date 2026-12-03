import React from "react";
import { useCurrentFrame } from "remotion";
import { CLOCK, clockLayout, clockX, clockY, weekLayout } from "../components/layouts";
import { Em, SceneFrame } from "../components/SceneFrame";
import { from, SessionDots } from "../components/SessionDots";
import { BODY, C, data, daysBetween, fitSize, H, M, mix, MON, prog, W, YEAR } from "../theme";

const t = data.athlete ?? { lines: ["", ""], sub: "", on: [], band: null };
const hourLabel = (h: number) => (h % 24 === 0 ? "12 am" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`);

export const AthleteType: React.FC = () => {
  const f = useCurrentFrame();
  const hi = prog(f, 64, 84), grow = (1 - hi) * 40;
  return (
    <SceneFrame at={10} eyebrow="What kind of athlete?" size={Math.min(...t.lines.map((l) => fitSize(l || " ", 170)))} lines={[<Em>{t.lines[0]}</Em>, t.lines[1]]} sub={t.sub} foot="Each dot is a session, at the time it started">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <g fontFamily={BODY} fontSize={24} fill={C.ink3} opacity={prog(f, 14, 32)}>
          {CLOCK.hours.map((h) => (
            <g key={h}>
              <text x={CLOCK.left - 22} y={clockY(h) + 8} textAnchor="end">{hourLabel(h)}</text>
              <line x1={CLOCK.left} x2={W - M} y1={clockY(h)} y2={clockY(h)} stroke={C.line} strokeWidth={2} />
            </g>
          ))}
          {MON.map((m, i) => {
            const n = daysBetween(data.range[0], `${YEAR}-${String(i + 1).padStart(2, "0")}-15`);
            return i % 2 === 0 && n >= 0 && n < data.days ? <text key={m} x={clockX(n)} y={CLOCK.bottom + 40} textAnchor="middle">{m}</text> : null;
          })}
        </g>
        {t.band ? <rect x={CLOCK.left - 8 - grow} y={clockY(t.band[0]) - 12 - grow} width={W - M - CLOCK.left + 16 + 2 * grow} height={clockY(t.band[1]) - clockY(t.band[0]) + 24 + 2 * grow} rx={16} fill={C.accent} fillOpacity={0.13} stroke={C.accent} strokeWidth={4} opacity={hi} /> : null}
      </svg>
      <SessionDots from={from("streak", "athlete-type", weekLayout)} to={clockLayout} at={2} dur={34} stagger={20} swirl={0.1} dim={(i) => (t.on[i] ? 1 : mix(1, 0.3, hi))} />
    </SceneFrame>
  );
};
