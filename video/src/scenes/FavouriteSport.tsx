import React from "react";
import { useCurrentFrame } from "remotion";
import { DONUT, donutLayout, polar, sectors } from "../components/layouts";
import { CountUp, Em, SceneFrame, useExit } from "../components/SceneFrame";
import { scattered, SessionDots } from "../components/SessionDots";
import { BODY, C, data, DISPLAY, fitSize, fmt, follows, H, profile, prog, W } from "../theme";

const top = data.sports[0];
const others = data.sports.slice(1);
// Labels sit outside the ring. Neighbours that would overlap are pushed further out.
const labels: [number, number][] = [];
for (const s of sectors) {
  let r = DONUT.r1 + 88, p = polar(DONUT.x, DONUT.y, r, (s.a0 + s.a1) / 2);
  while (r < DONUT.r1 + 200 && labels.some(([x, y]) => Math.abs(x - p[0]) < 135 && Math.abs(y - p[1]) < 68)) p = polar(DONUT.x, DONUT.y, (r += 8), (s.a0 + s.a1) / 2);
  labels.push([Math.min(W - 80, Math.max(80, p[0])), p[1]]);
}
export const FavouriteSport: React.FC = () => {
  const f = useCurrentFrame();
  const go = follows("sport", "streak");
  const leave = useExit(go);
  return (
    <SceneFrame exit={go} eyebrow="Favourite sport" size={fitSize(top.name, 190)} lines={[<Em>{top.name}</Em>]}
      sub={profile.sportSub}
      foot={`Next: ${others[0].name.toLowerCase()}, ${fmt(others[0].h)} hours`}>
      <SessionDots from={scattered} to={donutLayout} at={2} dur={42} stagger={24} swirl={0.4} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: leave }}>
        <text x={DONUT.x} y={DONUT.y + 34} textAnchor="middle" fill={C.ink} fontFamily={DISPLAY} fontWeight={800} fontSize={130} opacity={prog(f, 40, 56)}>
          <CountUp to={top.pct} at={42} />%
        </text>
        {sectors.map((s, i) => {
          const [x, y] = labels[i];
          return (
            <g key={s.name} textAnchor="middle" fontFamily={BODY} opacity={prog(f, 66 + i * 5, 82 + i * 5)}>
              <text x={x} y={y - 4} fontSize={28} fontWeight={600} fill={C.ink}>{s.name}</text>
              <text x={x} y={y + 30} fontSize={27} fill={C.ink2}>{fmt(s.share * 100)}%</text>
            </g>
          );
        })}
      </svg>
    </SceneFrame>
  );
};
