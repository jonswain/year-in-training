import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DIGIT_WEIGHT, sparse, TITLE, titleLayout } from "../../components/layouts";
import { Layout, scattered, SessionDots } from "../../components/SessionDots";
import { BODY, BOTTOM, C, CW, data, DISPLAY, fitSize, fmt, H, prog, W } from "../../theme";
import { P, SIDES } from "./parts";

/** One person's sessions come in from the left, the other's from the right. */
export const bothSides: Layout = scattered.map((p, i) => ({ ...p, x: W / 2 + (data.dots[i].c === "p0" ? -1 : 1) * (W / 2 + 80 + Math.abs(p.x - W / 2) * 0.5), y: H / 2 + (p.y - H / 2) * 0.6 }));

export const DuelTitle: React.FC = () => {
  const f = useCurrentFrame();
  const size = fitSize(`${P[0].name} v ${P[1].name}`, 118, CW);
  return (
    <AbsoluteFill style={{ background: C.bg, color: C.ink }}>
      {sparse ? (
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} opacity={prog(f, 0, 30)}>
          {TITLE.map(([t, y]) => <text key={y} x={W / 2} y={y} textAnchor="middle" fontFamily={DISPLAY} fontWeight={DIGIT_WEIGHT} fontSize={800} fill={C.empty}>{t}</text>)}
        </svg>
      ) : null}
      <SessionDots from={bothSides} to={titleLayout()} at={0} dur={46} stagger={24} swirl={0.12} breathe={3} />
      <div style={{ position: "absolute", top: 300 - size, width: "100%", textAlign: "center", font: `800 ${size}px/1 ${DISPLAY}`, whiteSpace: "nowrap", opacity: prog(f, 12, 30) }}>
        <span style={{ color: P[0].color }}>{P[0].name}</span><span style={{ color: C.ink3 }}> v </span><span style={{ color: P[1].color }}>{P[1].name}</span>
      </div>
      <div style={{ position: "absolute", top: BOTTOM - 40, width: "100%", display: "flex", justifyContent: "center", gap: 48, font: `400 31px/1 ${BODY}`, color: C.ink2, opacity: prog(f, 58, 76) }}>
        {SIDES.map((s) => (
          <span key={s} style={{ display: "flex", alignItems: "center", gap: 12 }}><i style={{ width: 20, height: 20, borderRadius: 10, background: P[s].color }} />{fmt(P[s].sessions)} sessions</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};
