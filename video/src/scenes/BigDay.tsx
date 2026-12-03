import React from "react";
import { useCurrentFrame } from "remotion";
import { polar } from "../components/layouts";
import { CountUp, Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, clip, COL, CW, data, DISPLAY, easeInOut, fmt, fmtDate, H, M, prog, W } from "../theme";

const day = data.bigDay;
const col = COL[day.cat];
const cx = W / 2, cy = 985, r = 285, circ = 2 * Math.PI * r;
const share = day.h / 24;
const also = day.n > 1 ? `, plus ${day.n - 1} more session${day.n > 2 ? "s" : ""}` : "";
// whichever of these the day has
const stats = ([["km", day.km, day.km < 100 ? 1 : 0, "covered"], ["m", day.up, 0, "climbed"], ["", day.n, 0, day.n === 1 ? "session" : "sessions"]] as [string, number, number, string][])
  .filter(([u, v]) => (u === "km" ? v >= 1 : u === "m" ? v >= 50 : day.km < 1 || day.up < 50));

export const BigDay: React.FC = () => {
  const f = useCurrentFrame();
  const p = prog(f, 14, 84, easeInOut);
  const tip = polar(cx, cy, r, share * p);
  return (
    <SceneFrame eyebrow="Biggest day" size={190} lines={[<><Em color={col}>{fmt(day.h * p, 1)}</Em> hours</>]}
      sub={`${clip(day.where, 40)}${also}, ${fmtDate(day.date)}.`} foot="Longest day of the year">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="dayglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16" /></filter></defs>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.empty} strokeWidth={56} opacity={prog(f, 4, 20)} />
        {[0.45, 1].map((o, i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={col} strokeWidth={56} strokeLinecap="round" opacity={p > 0 ? o : 0}
            strokeDasharray={`${circ * share * p} ${circ}`} transform={`rotate(-90 ${cx} ${cy})`} filter={i ? undefined : "url(#dayglow)"} />
        ))}
        <circle cx={tip[0]} cy={tip[1]} r={14} fill="#fff" opacity={prog(f, 12, 18)} />
        <text x={cx} y={cy + 30} textAnchor="middle" fontFamily={DISPLAY} fontWeight={800} fontSize={150} fill={C.ink} opacity={prog(f, 14, 30)}>{fmt(share * 100 * p)}%</text>
        <text x={cx} y={cy + 84} textAnchor="middle" fontFamily={BODY} fontSize={32} fill={C.ink2} opacity={prog(f, 14, 30)}>of the whole day</text>
      </svg>
      <div style={{ position: "absolute", left: M, top: 1348, width: CW, display: "flex", justifyContent: "space-around", textAlign: "center", opacity: prog(f, 64, 80) }}>
        {stats.map(([u, v, dp, k]) => (
          <div key={k}>
            <div style={{ font: `700 84px/1 ${DISPLAY}` }}><CountUp to={v} at={64} dur={40} dp={dp} /><span style={{ fontSize: 44, color: C.ink2, marginLeft: 8 }}>{u}</span></div>
            <div style={{ font: `400 28px/1.4 ${BODY}`, color: C.ink2 }}>{k}</div>
          </div>
        ))}
      </div>
    </SceneFrame>
  );
};
