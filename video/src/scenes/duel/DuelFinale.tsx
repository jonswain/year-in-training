import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DIGIT_WEIGHT, finaleLayout, sparse } from "../../components/layouts";
import { CountUp, Rise } from "../../components/SceneFrame";
import { SessionDots } from "../../components/SessionDots";
import type { Stat } from "../../types";
import { BODY, BOTTOM, C, CW, DISPLAY, fitSize, H, M, prog, rangeLabel, W, YEAR } from "../../theme";
import { bothSides } from "./DuelTitle";
import { duel, P, SIDES } from "./parts";

const end = duel.score[duel.score.length - 1], win = end[0] === end[1] ? null : end[0] > end[1] ? 0 : 1;
const t = duel.total;
const stats: Stat[] = [
  [t.hours, 0, "h", "trained"], [t.sessions, 0, "", "sessions"], [t.km, 0, "km", "covered"],
  ...(t.everests >= 0.1 ? [[t.everests, 1, "", "Everests climbed"] as Stat] : [[t.hours / 24, 1, "", "full days"] as Stat]),
];
const CHANGE = 132;

/** The result, then everything the two of them did put together. */
export const DuelFinale: React.FC = () => {
  const f = useCurrentFrame();
  const out = prog(f, CHANGE - 14, CHANGE), wins = win === null ? "It's a draw" : `${P[win].name} wins`;
  const both = `${P[0].name} + ${P[1].name}`;
  const small: React.CSSProperties = { font: `600 28px/1 ${BODY}`, letterSpacing: ".18em", textTransform: "uppercase", color: C.ink2 };
  return (
    <AbsoluteFill style={{ background: C.bg, color: C.ink, textAlign: "center" }}>
      {f < CHANGE ? (
        <AbsoluteFill style={{ opacity: 1 - out }}>
          <div style={{ position: "absolute", top: 470, width: "100%", ...small, opacity: prog(f, 8, 22) }}>Final score</div>
          {SIDES.map((s) => {
            const p = prog(f, 14, 38), up = win === s ? 1 + 0.12 * prog(f, 56, 72) : 1;
            return (
              <div key={s} style={{ position: "absolute", top: 590, left: M + s * (CW / 2), width: CW / 2, opacity: p * (win === null || win === s ? 1 : 1 - 0.45 * prog(f, 56, 72)), transform: `translateX(${(1 - p) * (s ? 300 : -300)}px)` }}>
                <div style={{ font: `800 400px/0.95 ${DISPLAY}`, color: P[s].color, transform: `scale(${up})` }}>{end[s]}</div>
                <div style={{ font: `700 ${fitSize(P[s].name || " ", 70, CW / 2 - 40, 700)}px/1.2 ${DISPLAY}`, marginTop: 30 }}>{P[s].name}</div>
              </div>
            );
          })}
          <div style={{ position: "absolute", top: 1170, left: M, width: CW, font: `800 ${fitSize(wins, 150)}px/1 ${DISPLAY}`, whiteSpace: "nowrap" }}><Rise at={58}>{wins}</Rise></div>
        </AbsoluteFill>
      ) : (
        <>
          {sparse ? (
            <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} opacity={prog(f, CHANGE, CHANGE + 30)}>
              <text x={W / 2} y={616} textAnchor="middle" fontFamily={DISPLAY} fontWeight={DIGIT_WEIGHT} fontSize={430} fill={C.empty}>{YEAR}</text>
            </svg>
          ) : null}
          <SessionDots from={bothSides} to={finaleLayout()} at={CHANGE} dur={40} stagger={18} swirl={0.2} breathe={2} />
          <div style={{ position: "absolute", top: 200, width: "100%", font: `800 ${fitSize(both, 84)}px/1 ${DISPLAY}`, whiteSpace: "nowrap", opacity: prog(f, CHANGE + 6, CHANGE + 22) }}>{both}</div>
          <div style={{ position: "absolute", left: M, top: 680, width: CW, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2, background: C.line, borderRadius: 22, overflow: "hidden", textAlign: "left", opacity: prog(f, CHANGE + 22, CHANGE + 36) }}>
            {stats.map(([v, dp, u, k], i) => (
              <div key={k} style={{ background: C.panel, padding: "44px 34px 40px" }}>
                <div style={{ font: `800 118px/1 ${DISPLAY}`, whiteSpace: "nowrap" }}>
                  <CountUp to={v} at={CHANGE + 26 + i * 6} dur={40} dp={dp} /><span style={{ fontSize: 50, fontWeight: 600, color: C.ink2, marginLeft: 10 }}>{u}</span>
                </div>
                <div style={{ font: `400 30px/1.3 ${BODY}`, color: C.ink2, marginTop: 10 }}>{k}</div>
              </div>
            ))}
          </div>
          <div style={{ position: "absolute", top: 1270, width: "100%", font: `700 76px/1 ${DISPLAY}`, opacity: prog(f, CHANGE + 66, CHANGE + 84) }}>Better together.</div>
          <div style={{ position: "absolute", top: BOTTOM - 40, width: "100%", font: `400 26px/1 ${BODY}`, color: C.ink3, opacity: prog(f, CHANGE + 60, CHANGE + 80) }}>{rangeLabel}</div>
        </>
      )}
    </AbsoluteFill>
  );
};
