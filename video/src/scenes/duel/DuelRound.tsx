import React from "react";
import { Easing, random, useCurrentFrame } from "remotion";
import { CountUp, SceneFrame } from "../../components/SceneFrame";
import type { Round, Side } from "../../types";
import { C, CW, DISPLAY, easeInOut, fitSize, fmt, H, M, mix, prog, W } from "../../theme";
import { balance, duel, Name, P, Quip, Score, SIDES } from "./parts";

const WIN = 88, JOKE = 98, POINT = 112; // frames: the winner shows, the joke lands, the score changes
const HALF = (CW - 40) / 2;
const sideX = (s: Side) => M + s * (HALF + 40);

/** 1 for the winner, or both in a draw. The loser fades a little once it's decided. */
const useLit = (r: Round) => {
  const t = prog(useCurrentFrame(), WIN, WIN + 14);
  return (s: Side) => (r.winner === null || r.winner === s ? 1 : 1 - t * 0.45);
};

const Bars: React.FC<{ r: Round }> = ({ r }) => {
  const f = useCurrentFrame(), lit = useLit(r), top = Math.max(...r.values, 1e-9);
  const size = Math.min(...r.values.map((v) => fitSize(`${fmt(v, r.dp)}${r.unit ? " " + r.unit : ""}`, 168, 440)));
  return (
    <>
      {SIDES.map((s) => (
        <div key={s} style={{ position: "absolute", left: M, width: CW, top: 640 + s * 300, opacity: prog(f, 12 + s * 6, 26 + s * 6) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", height: 176 }}>
            <Name s={s} size={60} label={r.labels[s]} width={400} />
            <span style={{ font: `800 ${size}px/0.95 ${DISPLAY}`, whiteSpace: "nowrap", opacity: lit(s) }}>
              <CountUp to={r.values[s]} at={24} dur={58} dp={r.dp} />{r.unit ? <span style={{ fontSize: size * 0.45, color: C.ink2, marginLeft: 12 }}>{r.unit}</span> : null}
            </span>
          </div>
          <div style={{ marginTop: 18, height: 34, borderRadius: 10, background: C.empty }}>
            <div style={{ height: "100%", borderRadius: 10, background: P[s].color, opacity: lit(s), width: `${(r.values[s] / top) * 100 * prog(f, 24, 82)}%` }} />
          </div>
        </div>
      ))}
    </>
  );
};

/** Names and numbers side by side, under a picture. */
const Pair: React.FC<{ r: Round; y: number }> = ({ r, y }) => {
  const f = useCurrentFrame(), lit = useLit(r);
  const size = Math.min(...r.values.map((v) => fitSize(fmt(v, r.dp), 130, HALF)));
  return (
    <>
      {SIDES.map((s) => (
        <div key={s} style={{ position: "absolute", left: sideX(s), width: HALF, top: y, opacity: prog(f, 14, 28) }}>
          <div style={{ font: `800 ${size}px/0.95 ${DISPLAY}`, opacity: lit(s) }}><CountUp to={r.values[s]} {...(r.picture === "capsize" ? { at: 52 + s * 16, dur: 16 } : { at: 24, dur: 58 })} dp={r.dp} /></div>
          <Name s={s} size={46} label={r.labels[s]} width={HALF - 60} />
        </div>
      ))}
    </>
  );
};

/** Two single sculls, which don't stay upright. */
const Capsize: React.FC<{ r: Round }> = ({ r }) => {
  const f = useCurrentFrame(), sea = 850;
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} opacity={prog(f, 8, 22)}>
        {SIDES.map((s) => {
          const x = sideX(s) + HALF / 2, t0 = 44 + s * 16, over = r.values[s] > 0 ? prog(f, t0, t0 + 20, easeInOut) : 0;
          const wobble = Math.sin(f / 4 + s) * 7 * prog(f, 18, t0) * (1 - over), bob = Math.sin(f / 10 + s * 2) * 5;
          const splash = prog(f, t0 + 10, t0 + 42, Easing.out(Easing.quad));
          return (
            <g key={s}>
              <clipPath id={`half${s}`}><rect x={sideX(s)} y={600} width={HALF} height={430} rx={22} /></clipPath>
              <g clipPath={`url(#half${s})`}>
                <rect x={sideX(s)} y={600} width={HALF} height={430} fill={C.panel} />
                <g transform={`translate(${x + mix(-60, 0, prog(f, 8, t0))} ${sea + bob}) rotate(${wobble + over * 180})`}>
                  <g stroke={C.ink2} strokeWidth={7} strokeLinecap="round"><line x1={-8} y1={-34} x2={-120} y2={-4} /><line x1={8} y1={-34} x2={120} y2={-4} /></g>
                  <path d="M-128 -10 L-150 2 L-120 10 Z M128 -10 L150 2 L120 10 Z" fill={C.ink2} />
                  <path d="M-34 -14 Q-30 -84 0 -84 Q30 -84 34 -14 Z" fill={P[s].color} />
                  <circle cx={0} cy={-112} r={27} fill={C.ink} />
                  <path d="M-190 -14 Q0 -2 190 -14 Q120 26 0 26 Q-120 26 -190 -14 Z" fill={C.ink} />
                </g>
                {over > 0 ? Array.from({ length: 16 }, (_, k) => {
                  const a = (-0.12 - 0.76 * random(`a${s}${k}`)) * Math.PI, d = 110 + 150 * random(`d${s}${k}`);
                  return <circle key={k} cx={x + Math.cos(a) * d * splash} cy={sea + Math.sin(a) * d * splash + 190 * splash * splash} r={6 + 8 * random(`r${s}${k}`)} fill="#9cc7f2" opacity={splash < 1 ? 0.9 : 0} />;
                }) : null}
                <path d={`M${sideX(s)} 1040 ${Array.from({ length: 23 }, (_, k) => `L${sideX(s) + k * 20} ${sea + 14 + Math.sin(k * 0.9 + f / 8) * 7}`).join(" ")} L${sideX(s) + HALF} 1040 Z`} fill="#2d6cae" fillOpacity={0.82} />
                {[0, 1, 2].map((k) => { // bubbles, once they're under
                  const b = ((f - t0 - 24 - k * 9) % 34) / 34;
                  return over >= 1 && b > 0 ? <circle key={k} cx={x + (k - 1) * 22} cy={sea + 120 - b * 90} r={5 + k * 2} fill="none" stroke="#cfe5fb" strokeWidth={3} opacity={1 - b} /> : null;
                })}
              </g>
            </g>
          );
        })}
      </svg>
      <Pair r={r} y={1054} />
    </>
  );
};

/** A block for every word, so the two piles are to scale. */
const PILE = { top: 610, bottom: 1030 };
const piles = (r: Round) => {
  const p = Math.min(30, Math.sqrt(((PILE.bottom - PILE.top) * HALF) / (3.7 * Math.max(...r.values, 1))));
  return SIDES.map((s) => {
    let x = 0, row = 0;
    return Array.from({ length: Math.round(r.values[s]) }, (_, i) => {
      const w = p * (1.4 + 3 * random(`w${s}${i}`));
      if (x + w > HALF) { x = 0; row++; }
      const b = { x: sideX(s) + x, y: PILE.bottom - (row + 1) * p, w, h: p * 0.68 };
      x += w + p * 0.5;
      return b;
    });
  });
};
const Words: React.FC<{ r: Round }> = ({ r }) => {
  const f = useCurrentFrame(), lit = useLit(r);
  const blocks = React.useMemo(() => piles(r), [r]);
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {SIDES.map((s) => {
          const n = blocks[s].length, drop = Math.max(4, n * 0.06), shown = (n + drop) * prog(f, 24, 84, Easing.inOut(Easing.quad));
          return (
            <g key={s} opacity={lit(s)}>
              <line x1={sideX(s)} x2={sideX(s) + HALF} y1={PILE.bottom + 2} y2={PILE.bottom + 2} stroke={C.ink3} strokeWidth={3} opacity={prog(f, 8, 22)} />
              <path fill={P[s].color} d={blocks[s].slice(0, Math.ceil(shown)).map((b, i) => {
                const fall = Math.max(0, 1 - (shown - i) / drop) ** 2 * 60;
                return `M${b.x.toFixed(1)} ${(b.y - fall).toFixed(1)}h${b.w.toFixed(1)}v${b.h.toFixed(1)}h${(-b.w).toFixed(1)}Z`;
              }).join("")} />
            </g>
          );
        })}
      </svg>
      <Pair r={r} y={1054} />
    </>
  );
};

const PICTURES = { bars: Bars, capsize: Capsize, words: Words };

export const duelRound = (i: number): React.FC => {
  const r = duel.rounds[i], Picture = PICTURES[r.picture];
  const lines = balance(r.title);
  const by = fmt(Math.abs(r.values[0] - r.values[1]), r.dp) + (r.unit ? ` ${r.unit}` : "");
  const Scene: React.FC = () => (
    <SceneFrame eyebrow={`Round ${i + 3}${r.wins === "least" ? " · Fewest wins" : ""}`} size={Math.min(...lines.map((l) => fitSize(l, lines.length > 1 ? 132 : 190)))} lines={lines} foot={r.foot}>
      <Picture r={r} />
      <Quip at={JOKE} y={1300}>{r.quip || (r.winner === null ? "A draw." : `${P[r.winner].name}, by ${by}.`)}</Quip>
      <Score n={i + 2} at={POINT} />
    </SceneFrame>
  );
  return Scene;
};
