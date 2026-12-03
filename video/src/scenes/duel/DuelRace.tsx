import React from "react";
import { Easing, useCurrentFrame } from "remotion";
import { SceneFrame } from "../../components/SceneFrame";
import { BODY, C, data, daysBetween, DISPLAY, fitSize, fmt, H, M, MON, prog, W, YEAR } from "../../theme";
import { duel, P, Quip, Score, SIDES } from "./parts";

const { diff, changes, by, winner } = duel.race;
const TOP_Y = 690, BOT_Y = 1200, RIGHT = W - M - 20;
// the scale fits the biggest lead on each side, with room for the label
const up = Math.max(1, ...diff), down = Math.max(1, ...diff.map((v) => -v)), unit = (BOT_Y - TOP_Y - 190) / (up + down);
const MID = TOP_Y + 90 + up * unit;
const x = (i: number) => M + (i / Math.max(1, diff.length - 1)) * (RIGHT - M);
const y = (v: number) => MID - v * unit;
const pts = diff.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);

/** How far ahead one person is on hours, day by day. Above the line is the first person, below it the second. */
export const DuelRace: React.FC = () => {
  const f = useCurrentFrame();
  const t = prog(f, 22, 150, Easing.inOut(Easing.sin)) * (diff.length - 1), i = Math.floor(t);
  const v = diff[i] + ((diff[i + 1] ?? diff[i]) - diff[i]) * (t - i), hx = x(t), hy = y(v), ahead = v >= 0 ? 0 : 1;
  const area = `M${M} ${MID} L${pts.join(" L")} L${RIGHT} ${MID} Z`;
  const result = winner === null ? "Dead level" : `${P[winner].name}, by ${by < 10 ? fmt(by, 1) : fmt(Math.round(by))} hours`;
  const tag = `+${fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0)} h`, tagX = Math.min(Math.max(hx, M + 70), RIGHT - 60);
  return (
    <SceneFrame eyebrow="Round 1 · Total hours" lines={["Who trained", "more?"]} sub={changes > 1 ? `The lead changed hands ${changes} times.` : undefined} foot="Gap in total hours, day by day">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="up"><rect x={0} y={0} width={hx} height={MID} /></clipPath>
          <clipPath id="down"><rect x={0} y={MID} width={hx} height={H - MID} /></clipPath>
        </defs>
        {SIDES.map((s) => (
          <g key={s} clipPath={`url(#${s ? "down" : "up"})`}>
            <path d={area} fill={P[s].color} fillOpacity={0.3} />
            <path d={`M${pts.join(" L")}`} fill="none" stroke={P[s].color} strokeWidth={6} strokeLinejoin="round" />
          </g>
        ))}
        <line x1={M} x2={RIGHT} y1={MID} y2={MID} stroke={C.ink3} strokeWidth={2} opacity={prog(f, 10, 26)} />
        <g fontFamily={BODY} fontSize={24} fill={C.ink3} opacity={prog(f, 14, 30)}>
          {MON.map((m, k) => {
            const n = daysBetween(data.range[0], `${YEAR}-${String(k + 1).padStart(2, "0")}-15`);
            return k % 2 === 0 && n < diff.length ? <text key={m} x={x(n)} y={BOT_Y + 34} textAnchor="middle">{m}</text> : null;
          })}
        </g>
        <g fontFamily={BODY} fontSize={28} fill={C.ink2} opacity={prog(f, 14, 30)}>
          {SIDES.map((s) => (
            <g key={s}><circle cx={M + 10} cy={s ? BOT_Y - 8 : TOP_Y - 8} r={10} fill={P[s].color} /><text x={M + 32} y={s ? BOT_Y + 2 : TOP_Y + 2}>{P[s].name} ahead</text></g>
          ))}
        </g>
        <g opacity={prog(f, 20, 30)}>
          <circle cx={hx} cy={hy} r={15} fill={P[ahead].color} stroke={C.bg} strokeWidth={5} />
          <text x={tagX} y={ahead ? hy + 62 : hy - 30} textAnchor="middle" fontFamily={DISPLAY} fontWeight={800} fontSize={fitSize(tag, 48, 200)} fill={C.ink} stroke={C.bg} strokeWidth={10} paintOrder="stroke">{tag}</text>
        </g>
      </svg>
      <Quip at={156} y={1278}>{result}</Quip>
      <Score n={0} at={172} />
    </SceneFrame>
  );
};
