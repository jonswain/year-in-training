import React from "react";
import { useCurrentFrame } from "remotion";
import { CLOCK, clockLayout, clockX, clockY, weekLayout } from "../components/layouts";
import { Em, SceneFrame } from "../components/SceneFrame";
import { from, SessionDots } from "../components/SessionDots";
import { BODY, C, data, DISPLAY, easeInOut, fitSize, H, HUE, M, mix, MON, prog, tone, W, YEAR } from "../theme";

const t = data.athlete ?? { lines: ["", ""], sub: "", on: [], sun: [] };
const edge = (k: 0 | 1) => t.sun.map((s, i) => `${clockX(i)} ${clockY(s[k])}`);
const day = t.sun.length ? `M${edge(0).join("L")}L${edge(1).reverse().join("L")}Z` : "";
// labels sit in the dark, where the line leaves most room
const label = (k: 0 | 1) => {
  const from = Math.floor(t.sun.length * 0.04);
  return { y: k ? Math.min(CLOCK.bottom - 10, Math.max(...t.sun.slice(from, from + 70).map((s) => clockY(s[1])), CLOCK.top) + 34) : Math.max(CLOCK.top + 24, Math.min(...t.sun.slice(from, from + 70).map((s) => clockY(s[0])), CLOCK.bottom) - 14), x: clockX(from) };
};
const hourLabel = (h: number) => (h % 24 === 0 ? "12 am" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`);

export const AthleteType: React.FC = () => {
  const f = useCurrentFrame();
  const rise = prog(f, 14, 70, easeInOut), hi = prog(f, 84, 104);
  return (
    <SceneFrame at={10} eyebrow="What kind of athlete?" size={Math.min(...t.lines.map((l) => fitSize(l || " ", 170)))} lines={[<Em>{t.lines[0]}</Em>, t.lines[1]]} sub={t.sub} foot="Each dot is a session, at the time it started">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <clipPath id="sunwipe"><rect x={0} y={CLOCK.top} width={mix(CLOCK.left, W - M, rise)} height={CLOCK.bottom - CLOCK.top} /></clipPath>
        <g clipPath="url(#sunwipe)">
          <path d={day} fill={tone("#1a3146")} />
          {([0, 1] as const).map((k) => <path key={k} d={`M${edge(k).join("L")}`} fill="none" stroke={HUE.gold} strokeWidth={4} strokeLinejoin="round" opacity={0.85} />)}
        </g>
        <g fontFamily={BODY} fontSize={24} fill={C.ink3}>
          {CLOCK.hours.map((h) => (
            <g key={h} opacity={prog(f, 14, 32)}>
              <text x={CLOCK.left - 16} y={clockY(h) + 8} textAnchor="end">{hourLabel(h)}</text>
              <line x1={CLOCK.left} x2={W - M} y1={clockY(h)} y2={clockY(h)} stroke={C.ink3} opacity={0.18} />
            </g>
          ))}
          {MON.map((m, i) => {
            const n = Math.round((Date.UTC(+YEAR, i, 15) - Date.parse(data.range[0] + "T00:00:00Z")) / 86400000);
            return i % 2 === 0 && n >= 0 && n < t.sun.length ? <text key={m} x={clockX(n)} y={CLOCK.bottom + 36} textAnchor="middle" opacity={prog(f, 14, 32)}>{m}</text> : null;
          })}
        </g>
      </svg>
      <SessionDots from={from("streak", "athlete-type", weekLayout)} to={clockLayout} at={2} dur={40} stagger={24} swirl={0.1} dim={(i) => (t.on[i] ? 1 : mix(1, 0.25, hi))} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {([0, 1] as const).map((k) => (
          <text key={k} {...label(k)} fontFamily={DISPLAY} fontWeight={700} fontSize={30} fill={HUE.gold} paintOrder="stroke" stroke={C.bg} strokeWidth={10} strokeLinejoin="round" opacity={prog(f, 60, 76)}>{k ? "Sunset" : "Sunrise"}</text>
        ))}
      </svg>
    </SceneFrame>
  );
};
