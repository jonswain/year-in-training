import React from "react";
import { useCurrentFrame } from "remotion";
import { CountUp, Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, COL, CW, data, DISPLAY, fitSize, fmt, M, prog } from "../theme";

// Strava's way of ranking: by days done, not hours. Each sport shows distance if it has one, else time, and any gain on last year.
const rows = data.topSports;
const top = rows[0];
const most = top.days;
const last = data.before?.last;
const gains = rows.some((r) => r.change);
const rh = Math.min(170, 820 / rows.length), y0 = 700 + (5 - rows.length) * 40, valueW = 300;

export const TopSports: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <SceneFrame eyebrow="Top sports" size={fitSize(`${top.name},`, 170)} lines={[<><Em>{top.name}</Em>,</>, <><CountUp to={top.days} at={10} dur={40} /> days.</>]}
      sub={gains && last ? `Ranked by days, with gains on ${last.year}.` : "Ranked by the days I did each."}
      foot={`Active on ${fmt(data.activeDays)} days in all`}>
      <div style={{ position: "absolute", left: M, top: y0, width: CW }}>
        {rows.map((r, i) => {
          const at = 18 + i * 9, p = prog(f, at, at + 30);
          return (
            <div key={r.name} style={{ height: rh, display: "flex", alignItems: "center", gap: 30, opacity: prog(f, at, at + 12) }}>
              <div style={{ flex: 1 }}>
                <div style={{ font: `600 34px/1.2 ${BODY}`, color: i ? C.ink2 : C.ink, marginBottom: 14 }}>{r.name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ height: 30, borderRadius: 8, background: COL[r.cat], width: `${(r.days / most) * 72 * p}%`, minWidth: 6 }} />
                  <span style={{ font: `700 36px/1 ${DISPLAY}`, color: C.ink2, whiteSpace: "nowrap" }}><CountUp to={r.days} at={at} dur={30} /> days</span>
                </div>
              </div>
              <div style={{ width: valueW, textAlign: "right" }}>
                <div style={{ font: `800 56px/1 ${DISPLAY}`, whiteSpace: "nowrap" }}>
                  <CountUp to={r.value} at={at + 6} dur={34} dp={r.dp} /><span style={{ fontSize: 30, fontWeight: 600, color: C.ink2, marginLeft: 8 }}>{r.unit === "hours" ? "h" : r.unit}</span>
                </div>
                {r.change ? <div style={{ font: `600 25px/1.3 ${BODY}`, color: C.accent, marginTop: 8, opacity: prog(f, 70 + i * 6, 84 + i * 6) }}>{r.change}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
};
