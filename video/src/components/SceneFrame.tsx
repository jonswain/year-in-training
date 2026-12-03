import React, { useContext } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BODY, BOTTOM, C, Cat, CATS, COL, CW, data, DISPLAY, fitSize, fmt, LABEL, M, profile, prog, rangeLabel, TOP } from "../theme";
import { SceneKey, useSceneLength } from "./sceneLength";

/** Text that rises out of a mask. */
export const Rise: React.FC<{ at: number; children: React.ReactNode; dur?: number }> = ({ at, children, dur = 22 }) => {
  const p = prog(useCurrentFrame(), at, at + dur);
  return (
    <span style={{ display: "block", overflow: "hidden", padding: "0.06em 0 0.14em", margin: "-0.06em 0 -0.14em" }}>
      <span style={{ display: "block", transform: `translateY(${(1 - p) * 125}%)` }}>{children}</span>
    </span>
  );
};

export const CountUp: React.FC<{ to: number; at: number; dur?: number; dp?: number }> = ({ to, at, dur = 45, dp = 0 }) => (
  <>{fmt(to * prog(useCurrentFrame(), at, at + dur), dp)}</>
);

export const Em: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.accent }) => (
  <span style={{ color }}>{children}</span>
);

/** 1 until the last half second, then 0: clears everything but the dots ahead of a morph cut. */
export const useExit = (on = true) => {
  const f = useCurrentFrame();
  const end = useSceneLength();
  return on ? 1 - prog(f, end - 14, end - 2) : 1;
};

export const Legend: React.FC<{ at: number; y: number; cats?: Cat[] }> = ({ at, y, cats = CATS }) => (
  <div style={{ position: "absolute", left: M, top: y, display: "flex", gap: 34, font: `400 27px/1 ${BODY}`, color: C.ink2, opacity: prog(useCurrentFrame(), at, at + 15) }}>
    {cats.map((c) => (
      <span key={c} style={{ display: "flex", alignItems: "center", gap: 11 }}>
        <i style={{ width: 19, height: 19, borderRadius: 5, background: COL[c] }} />{LABEL[c]}
      </span>
    ))}
  </div>
);

/** "*Peak* week" with the starred part coloured. */
const starred = (s: string) => s.split("*").map((t, i) => (i % 2 ? <Em key={i}>{t}</Em> : t));

/** The frame round every scene. Captions from config.toml replace the ones the scene gives. */
export const SceneFrame: React.FC<{
  eyebrow: string;
  lines: React.ReactNode[];
  sub?: React.ReactNode;
  foot?: React.ReactNode;
  size?: number;
  at?: number;
  exit?: boolean;
  children?: React.ReactNode;
}> = ({ at = 4, exit = false, children, ...own }) => {
  const key = useContext(SceneKey);
  const cap = profile.captions[key] ?? {};
  if (cap.headline && cap.headline.length > own.lines.length) throw new Error(`[captions.${key}] headline has room for ${own.lines.length} line(s)`);
  const { eyebrow, sub, foot } = { ...own, ...cap };
  const lines = cap.headline?.map(starred) ?? own.lines;
  const size = Math.min(own.size ?? 144, ...(cap.headline ?? []).map((l) => fitSize(l.replaceAll("*", "") || " ", own.size ?? 144)));
  const f = useCurrentFrame();
  const leave = useExit(exit);
  return (
    <AbsoluteFill style={{ background: C.bg, color: C.ink, fontFamily: BODY }}>
      {children}
      <div style={{ position: "absolute", left: M, top: TOP, width: CW, opacity: leave }}>
        <div style={{ font: `600 26px/1 ${BODY}`, letterSpacing: ".16em", textTransform: "uppercase", color: C.ink3, opacity: prog(f, at, at + 15) }}>
          {eyebrow}
        </div>
        <div style={{ font: `800 ${size}px/0.92 ${DISPLAY}`, marginTop: 24, whiteSpace: "nowrap" }}>
          {lines.map((l, i) => <Rise key={i} at={at + 4 + i * 5}>{l}</Rise>)}
        </div>
        {sub ? (
          <div style={{ font: `400 32px/1.35 ${BODY}`, color: C.ink2, marginTop: 24, maxWidth: 780, opacity: prog(f, at + 18, at + 36) }}>{sub}</div>
        ) : null}
      </div>
      <div style={{
        position: "absolute", left: M, width: CW, top: BOTTOM - 62, paddingTop: 20, borderTop: `1px solid ${C.line}`,
        display: "flex", justifyContent: "space-between", font: `400 24px/1.4 ${BODY}`, color: C.ink3, opacity: prog(f, at + 24, at + 42) * leave,
      }}>
        <span>{foot}</span>
        <span><b style={{ color: C.ink2, fontWeight: 600 }}>{data.range[0].slice(0, 4)}</b> · {rangeLabel}</span>
      </div>
    </AbsoluteFill>
  );
};
