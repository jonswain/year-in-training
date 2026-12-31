import React from "react";
import { useCurrentFrame } from "remotion";
import { donutLayout, WEEKS, weekLayout, weekXY } from "../components/layouts";
import { Em, SceneFrame, useExit } from "../components/SceneFrame";
import { from, SessionDots } from "../components/SessionDots";
import { addDays, C, data, follows, H, interpolateCount, MON, prog, utc, W, tone } from "../theme";

// `carried` weeks came before 1 January, so the run on screen is that much shorter than the count
const { weeks, start, flags, days, carried, since } = data.streak;
const trained = flags.filter(Boolean).length;
const month = (iso: string) => `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const lastWeek = start + weeks - carried - 1;
const ended = addDays(addDays(data.range[0], -((new Date(utc(data.range[0])).getUTCDay() + 6) % 7)), 7 * lastWeek + 6);
const sub = since && carried ? (lastWeek < flags.length - 1 ? `From ${month(since)} to ${month(ended)}.` : `Every week since ${month(since)}.`)
  : trained === flags.length ? "I trained every single week of the year." : `I trained in ${trained} of ${flags.length} weeks.`;
export const Streak: React.FC = () => {
  const f = useCurrentFrame();
  const go = follows("streak", "favourite-time") || follows("streak", "athlete-type");
  const leave = useExit(go);
  const upto = interpolateCount(f, 50, 100, flags.length);
  return (
    <SceneFrame exit={go} at={10} eyebrow="Streak" lines={[<><Em>{Math.min(weeks, carried + Math.max(0, upto - start))}</Em> weeks</>, "in a row."]}
      sub={sub} foot={`Longest daily streak: ${days} day${days === 1 ? "" : "s"}`}>
      <SessionDots from={from("sport", "streak", donutLayout)} to={weekLayout} at={2} dur={34} stagger={20} swirl={0.1} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: leave }}>
        {flags.map((on, w) => {
          const { x, y } = weekXY(w);
          const inRun = w >= start && w < start + weeks - carried;
          // bright for the streak, dim for other weeks with training, empty for weeks off
          const fill = !on || w >= upto ? C.empty : inRun ? C.accent : tone("#3b5a78");
          return <rect key={w} x={x - WEEKS.cw / 2 + 3} y={y + 8} width={WEEKS.cw - 6} height={9} rx={4.5} fill={fill} opacity={prog(f, 10, 30)} />;
        })}
      </svg>
    </SceneFrame>
  );
};
