import React from "react";
import { useCurrentFrame } from "remotion";
import { donutLayout, WEEKS, weekLayout, weekXY } from "../components/layouts";
import { Em, SceneFrame, useExit } from "../components/SceneFrame";
import { from, SessionDots } from "../components/SessionDots";
import { C, data, follows, H, interpolateCount, prog, W, tone } from "../theme";

const { weeks, start, flags, days } = data.streak;
const trained = flags.filter(Boolean).length;
export const Streak: React.FC = () => {
  const f = useCurrentFrame();
  const go = follows("streak", "favourite-time") || follows("streak", "athlete-type");
  const leave = useExit(go);
  const upto = interpolateCount(f, 50, 100, flags.length);
  return (
    <SceneFrame exit={go} at={10} eyebrow="Streak" lines={[<><Em>{Math.min(weeks, Math.max(0, upto - start))}</Em> weeks</>, "in a row."]}
      sub={trained === flags.length ? "I trained every single week of the year." : `I trained in ${trained} of ${flags.length} weeks.`} foot={`Longest daily streak: ${days} day${days === 1 ? "" : "s"}`}>
      <SessionDots from={from("sport", "streak", donutLayout)} to={weekLayout} at={2} dur={34} stagger={20} swirl={0.1} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: leave }}>
        {flags.map((on, w) => {
          const { x, y } = weekXY(w);
          const inRun = w >= start && w < start + weeks;
          // bright for the streak, dim for other weeks with training, empty for weeks off
          const fill = !on || w >= upto ? C.empty : inRun ? C.accent : tone("#3b5a78");
          return <rect key={w} x={x - WEEKS.cw / 2 + 3} y={y + 8} width={WEEKS.cw - 6} height={9} rx={4.5} fill={fill} opacity={prog(f, 10, 30)} />;
        })}
      </svg>
    </SceneFrame>
  );
};
