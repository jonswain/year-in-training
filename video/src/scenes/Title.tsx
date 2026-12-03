import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DIGIT_WEIGHT, sparse, TITLE, titleLayout } from "../components/layouts";
import { useSceneLength } from "../components/sceneLength";
import { scattered, SessionDots } from "../components/SessionDots";
import { BODY, BOTTOM, C, data, DISPLAY, fmt, follows, H, profile, prog, TOP, W } from "../theme";

export const Title: React.FC = () => {
  const f = useCurrentFrame();
  // captions leave and the dots come to rest before the cut, so scene 2 picks them up exactly where they are
  const end = useSceneLength();
  const rest = follows("title", "year") ? 1 - prog(f, end - 16, end - 2) : 1;
  const t: React.CSSProperties = { position: "absolute", width: "100%", textAlign: "center", fontFamily: BODY };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {sparse ? (
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} opacity={prog(f, 0, 30) * rest}>
          {TITLE.map(([t, y]) => <text key={y} x={W / 2} y={y} textAnchor="middle" fontFamily={DISPLAY} fontWeight={DIGIT_WEIGHT} fontSize={800} fill={C.empty}>{t}</text>)}
        </svg>
      ) : null}
      <SessionDots from={scattered} to={titleLayout()} at={0} dur={42} stagger={22} swirl={0.35} breathe={3 * rest} />
      <div style={{ ...t, top: TOP, font: `600 30px/1 ${BODY}`, letterSpacing: profile.title.length > 34 ? ".08em" : ".18em", textTransform: "uppercase", color: C.ink2, opacity: prog(f, 30, 50) * rest }}>
        {profile.title}
      </div>
      <div style={{ ...t, top: BOTTOM - 36, font: `400 32px/1 ${BODY}`, color: C.ink2, opacity: prog(f, 58, 76) * rest }}>
        {fmt(data.sessions)} sessions. One dot for each.
      </div>
    </AbsoluteFill>
  );
};
