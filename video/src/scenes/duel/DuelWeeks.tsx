import React from "react";
import { Easing, useCurrentFrame } from "remotion";
import { SceneFrame } from "../../components/SceneFrame";
import { C, CW, DISPLAY, H, M, prog, W } from "../../theme";
import { duel, Name, P, Score, SIDES } from "./parts";

const { won } = duel.weeks;
const COLS = 9, CELL = CW / COLS, TOP_Y = 610;

/** One square per week, in the colour of whoever trained longer. */
export const DuelWeeks: React.FC = () => {
  const f = useCurrentFrame();
  const shown = prog(f, 22, 92, Easing.linear) * (won.length + 5);
  return (
    <SceneFrame eyebrow="Round 2 · Weeks won" lines={["Week by", "week"]} foot="Who trained longer, Monday to Sunday">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {won.map((w, i) => {
          const p = prog(shown, i, i + 5), s = (CELL - 10) * (0.5 + 0.5 * p), cx = M + ((i % COLS) + 0.5) * CELL, cy = TOP_Y + (Math.floor(i / COLS) + 0.5) * CELL;
          return (
            <g key={i}>
              <rect x={cx - (CELL - 10) / 2} y={cy - (CELL - 10) / 2} width={CELL - 10} height={CELL - 10} rx={14} fill={C.empty} opacity={prog(f, 8, 22)} />
              {w === null ? null : <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} rx={14} fill={P[w].color} opacity={p} />}
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", left: M, width: CW, top: 1238, display: "flex", justifyContent: "space-between", alignItems: "center", opacity: prog(f, 16, 30) }}>
        {SIDES.map((s) => (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: 28, flexDirection: s ? "row-reverse" : "row" }}>
            <Name s={s} width={230} /><span style={{ font: `800 130px/1 ${DISPLAY}` }}>{won.filter((w, i) => w === s && i < shown).length}</span>
          </div>
        ))}
      </div>
      <Score n={1} at={112} />
    </SceneFrame>
  );
};
