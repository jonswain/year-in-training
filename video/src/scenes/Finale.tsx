import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DIGIT_WEIGHT, finaleLayout, sparse } from "../components/layouts";
import { CountUp } from "../components/SceneFrame";
import { scattered, SessionDots } from "../components/SessionDots";
import { BODY, BOTTOM, C, CW, DISPLAY, fitSize, H, M, profile, prog, rangeLabel, TOP, W, YEAR } from "../theme";

const stats = profile.finale;

export const Finale: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg, color: C.ink }}>
      {sparse ? (
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} opacity={prog(f, 0, 30)}>
          <text x={W / 2} y={616} textAnchor="middle" fontFamily={DISPLAY} fontWeight={DIGIT_WEIGHT} fontSize={430} fill={C.empty}>{YEAR}</text>
        </svg>
      ) : null}
      <SessionDots from={scattered} to={finaleLayout()} at={0} dur={44} stagger={22} swirl={0.35} breathe={2} />
      <div style={{ position: "absolute", top: TOP, width: "100%", textAlign: "center", font: `600 28px/1 ${BODY}`, letterSpacing: ".18em", textTransform: "uppercase", color: C.ink2, opacity: prog(f, 30, 50) }}>{profile.title}</div>
      <div style={{ position: "absolute", left: M, top: 680, width: CW, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2, background: C.line, borderRadius: 22, overflow: "hidden", opacity: prog(f, 36, 50) }}>
        {stats.map(([v, dp, u, k, gain], i) => (
          <div key={i} style={{ background: C.panel, padding: "26px 34px 24px" }}>
            <div style={{ font: `800 92px/1 ${DISPLAY}`, whiteSpace: "nowrap" }}>
              <CountUp to={v} at={40 + i * 6} dur={40} dp={dp} /><span style={{ fontSize: 42, fontWeight: 600, color: C.ink2, marginLeft: 10 }}>{u}</span>
            </div>
            <div style={{ font: `400 28px/1.3 ${BODY}`, color: C.ink2, marginTop: 6 }}>{k}</div>
            {gain ? <div style={{ font: `600 24px/1.3 ${BODY}`, color: C.accent, marginTop: 4, opacity: prog(f, 70 + i * 6, 84 + i * 6) }}>{gain}</div> : null}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", top: BOTTOM - 40, width: "100%", textAlign: "center", font: `400 26px/1 ${BODY}`, color: C.ink3, opacity: prog(f, 80, 100) }}>{rangeLabel}</div>
    </AbsoluteFill>
  );
};
