import React from "react";
import { useCurrentFrame } from "remotion";
import { Flap } from "../components/Flap";
import { Em, SceneFrame } from "../components/SceneFrame";
import type { Board } from "../types";
import { BODY, C, CW, data, fitSize, fmtDate, M, prog, YEAR } from "../theme";

const Boards: React.FC<{ eyebrow: string; title: React.ReactNode; size?: number; foot: string; rows: Board[] }> = ({ eyebrow, title, size = 170, foot, rows }) => {
  const f = useCurrentFrame();
  return (
    <SceneFrame eyebrow={eyebrow} lines={[title]} size={size} foot={foot}>
      <div style={{ position: "absolute", left: M, top: 590 + (3 - rows.length) * 130, width: CW, display: "grid", gap: 76 }}>
        {rows.map((b, i) => {
          const at = 18 + i * 22;
          return (
            <div key={i}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 16, opacity: prog(f, at, at + 14) }}>
                <span style={{ font: `600 34px/1.2 ${BODY}` }}>{b.name}</span>
                <span style={{ font: `400 27px/1.2 ${BODY}`, color: C.ink2 }}>{b.detail ? `${b.detail} · ` : ""}{fmtDate(b.date)}</span>
              </div>
              <Flap text={b.value} at={at} seed={b.name} />
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
};

export const BestTimes: React.FC = () => <Boards eyebrow="Best times" title={<>Best of <Em>{YEAR}</Em></>} foot="Fastest of the year" rows={data.bests} />;
export const Longest: React.FC = () => <Boards eyebrow="Longest sessions" title={<>The <Em>long</Em> ones</>} size={fitSize("The long ones", 170)} foot="Furthest in one go, by sport" rows={data.longest} />;
