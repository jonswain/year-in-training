import React from "react";
import { useCurrentFrame } from "remotion";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, CW, data, DISPLAY, easeInOut, fmt, H, M, prog, W, tone, shade } from "../theme";

const { m: total, everests, everestM } = data.vert;
const n = Math.ceil(everests);
// Mountains stacked from the bottom up, climbed in order. Big climbers get more columns.
const cols = n <= 3 ? 1 : n <= 8 ? 2 : n <= 21 ? 3 : Math.ceil(Math.sqrt(n / 1.6)), rows = Math.ceil(n / cols);
const top = 640, bottom = 1490, gap = cols > 2 ? 26 : 44, gapX = 36;
const mw = (CW - gapX * (cols - 1)) / cols, mh = Math.min(mw * 0.62, (bottom - top - gap * (rows - 1)) / rows);
const base = bottom - (bottom - top - rows * mh - (rows - 1) * gap) / 2; // centred if they don't fill the space
const small = cols > 1;
const ridge: [number, number][] = [[0, 0], [0.08, 0.16], [0.14, 0.2], [0.23, 0.46], [0.28, 0.5], [0.35, 0.74], [0.4, 0.78], [0.49, 1], [0.55, 0.88], [0.6, 0.9], [0.69, 0.6], [0.75, 0.56], [0.84, 0.28], [0.9, 0.22], [1, 0]];
const shape = "M" + ridge.map(([x, y]) => `${x * mw} ${-y * mh}`).join("L") + "Z";
const short = Math.ceil(everests) * everestM - total;

export const Vertical: React.FC = () => {
  const f = useCurrentFrame();
  const up = total * prog(f, 18, 138, easeInOut);
  return (
    <SceneFrame eyebrow="Vertical gain" size={190} lines={[<><Em>{fmt(up)}</Em> m</>]}
      sub={everests >= 1 ? `That's ${fmt(everests, 2)} Everests from sea level.` : `That's ${fmt(everests * 100)}% of the way up Everest from sea level.`}
      foot={short < 600 ? `${fmt(short)} m short of ${n} full Everest${n === 1 ? "" : "s"}` : `One Everest is ${fmt(everestM)} m`}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="rock" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={shade("#1c5fae")} /><stop offset=".7" stopColor={shade("#6aa9f0")} /><stop offset="1" stopColor="#f4f9ff" /></linearGradient>
          <clipPath id="mtn"><path d={shape} /></clipPath>
        </defs>
        {Array.from({ length: n }, (_, i) => {
          const part = Math.min(1, Math.max(0, up / everestM - i));
          const inn = prog(f, 4 + i * Math.min(6, 40 / n), 26 + i * Math.min(6, 40 / n));
          const y = -part * mh;
          const active = part > 0 && part < 1;
          const half = Math.max(0.07, 0.53 * (1 - part)) * mw;
          return (
            <g key={i} transform={`translate(${M + (i % cols) * (mw + gapX)} ${base - Math.floor(i / cols) * (mh + gap) + (1 - inn) * 80})`} opacity={inn}>
              <path d={shape} fill={C.panel} stroke={tone("#2a4358")} strokeWidth={3} strokeLinejoin="round" />
              <g clipPath="url(#mtn)">
                <rect x={0} y={-mh} width={mw} height={mh} fill="url(#rock)" clipPath={`inset(${(1 - part) * 100}% 0 0 0)`} />
                <path d={`M${mw * 0.49} ${-mh}L${mw * 0.56} ${-mh * 0.62}L${mw * 0.52} ${-mh * 0.4}L${mw * 0.62} 0H${mw}V${-mh}Z`} fill={tone("#04101c")} opacity={0.22} />
              </g>
              {active ? <line x1={Math.max(0, 0.5 * mw - half)} x2={Math.min(mw, 0.5 * mw + half)} y1={y} y2={y} stroke="#fff" strokeWidth={4} strokeDasharray="3 11" strokeLinecap="round" /> : null}
              {small ? <text x={mw / 2} y={-mh * 0.16} textAnchor="middle" fontFamily={DISPLAY} fontWeight={700} fontSize={Math.min(64, mh * 0.3)} fill="#fff" opacity={part > 0 ? 1 : 0.25}>{active ? `${fmt(part * 100)}%` : i + 1}</text> : <>
                <text x={0} y={-mh + 56} fontFamily={DISPLAY} fontWeight={700} fontSize={72} fill={part > 0 ? C.ink : C.ink3}>{fmt(part * 100)}%</text>
                <text x={mw} y={-mh + 46} textAnchor="end" fontFamily={BODY} fontSize={27} fill={C.ink2}>Everest {n > 1 ? i + 1 : ""}</text>
                <text x={mw} y={-mh + 82} textAnchor="end" fontFamily={BODY} fontSize={27} fill={C.ink3}>{fmt(everestM)} m</text>
              </>}
            </g>
          );
        })}
      </svg>
    </SceneFrame>
  );
};
