import React from "react";
import { useCurrentFrame } from "remotion";
import { geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import land50 from "world-atlas/land-50m.json";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, data, easeInOut, fmt, H, mix, profile, prog, W, tone, shade } from "../theme";

const land = feature(land50 as any, (land50 as any).objects.land) as any;
const grat = geoGraticule10();
const { from, via } = profile.route;
const R_KM = 6371;
const circumference = 2 * Math.PI * R_KM;
const total = data.distance.km;
// the great circle from home through the second city, or due east if there isn't one, by distance from home
const east: [number, number] = [from.at[0] + 10, from.at[1]];
const toward = via?.at ?? east;
const unit = geoDistance(from.at, toward) * R_KM;
const along = geoInterpolate(from.at, toward);
const at = (km: number) => along(km / unit) as [number, number];
const viaKm = via ? unit : Infinity;
const arc = (a: number, b: number) => ({
  type: "LineString" as const,
  coordinates: Array.from({ length: 161 }, (_, i) => at(mix(a, b, i / 160))),
});
// finish the line sooner when the second city is near its end, so there is time to read the label
const drawn = via && viaKm > total * 0.8 ? 82 : 102;
// Close enough that the line fills the frame. Beyond about 9,000 km it can't all be seen at once, so the globe turns to follow it.
const long = total > 9000;
const zoom = long ? 400 : Math.min(2600, Math.max(400, total > 2000 ? 1060 : 0, 400 / Math.sin(Math.min(Math.PI / 2, total / 2 / R_KM))));
const near = Math.min(zoom, Math.max(1060, total < 2000 ? zoom : 0));
const laps = data.distance.laps;

export const Distance: React.FC = () => {
  const f = useCurrentFrame();
  const spin = prog(f, 0, 50);
  const draw = prog(f, 28, drawn, easeInOut);
  const out = prog(f, 112, 146, easeInOut);
  const km = total * draw;
  const R = mix(mix(400, near, prog(f, 8, 60, easeInOut)), 400, out);
  const cy = mix(1120, 1085, out);
  const mid = at(long ? Math.max(3500, km - 3500) : total / 2);
  const proj = geoOrthographic()
    .rotate([-mid[0] + (1 - spin) * 150, -mid[1] - out * 28, 0])
    .scale(R).translate([W / 2, cy]).clipAngle(90).precision(0.3);
  const path = geoPath(proj);
  // points on the far side of the globe project onto the near side, so check before drawing them
  const seen = (p: [number, number]) => geoDistance(p, [mid[0] - (1 - spin) * 150, mid[1] + out * 28]) < Math.PI / 2;
  const head = proj(at(km))!, a = proj(from.at)!, s = proj(toward)!;
  const passed = via ? prog(km, Math.min(viaKm, total * 0.97), Math.min(viaKm * 1.08, total)) : 0;
  const lab = 1 - prog(f, 108, 118);
  const inView = prog(f, 26, 36);
  return (
    <SceneFrame
      eyebrow="Total distance"
      lines={[<><Em>{fmt(km)}</Em> km</>]}
      size={190}
      sub={profile.distanceSub}
      foot={profile.distanceFoot}
    >
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="sea" cx="42%" cy="35%"><stop offset="0%" stopColor={tone("#16324b")} /><stop offset="100%" stopColor={tone("#0c1d2c")} /></radialGradient>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.bg} /><stop offset=".28" stopColor={C.bg} stopOpacity=".92" /><stop offset=".4" stopColor={C.bg} stopOpacity="0" />
            <stop offset=".72" stopColor={C.bg} stopOpacity="0" /><stop offset=".8" stopColor={C.bg} stopOpacity=".94" /><stop offset="1" stopColor={C.bg} />
          </linearGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        </defs>
        <circle cx={W / 2} cy={cy} r={R + 10} fill="none" stroke={C.accent} strokeOpacity={0.18} strokeWidth={20} filter="url(#glow)" />
        <circle cx={W / 2} cy={cy} r={R} fill="url(#sea)" />
        <path d={path(grat) ?? ""} fill="none" stroke={shade("#7fb2e0")} strokeOpacity={0.09} strokeWidth={1.5} />
        <path d={path(land) ?? ""} fill={tone("#2b4a63")} stroke={tone("#4a6e8a")} strokeWidth={1.2} />
        {laps < 1 ? <path d={path(arc(total, circumference / 2 + total / 2)) ?? ""} fill="none" stroke={C.ink2} strokeWidth={3} strokeDasharray="4 12" strokeLinecap="round" opacity={out} /> : null}
        {laps < 1 ? <path d={path(arc(-circumference / 2 + total / 2, 0)) ?? ""} fill="none" stroke={C.ink2} strokeWidth={3} strokeDasharray="4 12" strokeLinecap="round" opacity={out} /> : null}
        {km > 1 ? <>
          <path d={path(arc(Math.max(0, km - circumference), km)) ?? ""} fill="none" stroke={C.accent} strokeWidth={22} strokeLinecap="round" opacity={0.55} filter="url(#glow)" />
          <path d={path(arc(Math.max(0, km - circumference), km)) ?? ""} fill="none" stroke={shade("#d6e9ff")} strokeWidth={8} strokeLinecap="round" />
        </> : null}
        <rect width={W} height={H} fill="url(#fade)" />
        <g fontFamily={BODY} fontSize={30} fontWeight={600} fill={C.ink} opacity={lab * inView} paintOrder="stroke" stroke={C.bg} strokeWidth={8} strokeLinejoin="round">
          {seen(from.at) ? <><circle cx={a[0]} cy={a[1]} r={10} /><text x={a[0]} y={a[1] + 54} textAnchor="middle">{from.name}</text></> : null}
          <g opacity={seen(toward) ? passed : 0}>
            <circle cx={s[0]} cy={s[1]} r={10} />
            <text x={s[0]} y={s[1] + 54} textAnchor="middle">{via?.name}</text>
            <text x={s[0]} y={s[1] + 90} textAnchor="middle" fontSize={25} fontWeight={500} fill={C.ink2}>{fmt(viaKm)} km</text>
          </g>
        </g>
        {km > 1 && seen(at(km)) ? <circle cx={head[0]} cy={head[1]} r={13 + Math.sin(f / 4) * 2} fill="#fff" opacity={1 - out * 0.4} /> : null}
      </svg>
      <div style={{ position: "absolute", top: 590, width: "100%", textAlign: "center", font: `600 38px/1.2 ${BODY}`, color: C.ink, opacity: prog(f, 138, 152) }}>
        {laps >= 1 ? `${fmt(laps, 2)} times round the Earth` : `${fmt(laps * 100, 1)}% of the way round the Earth`}
      </div>
    </SceneFrame>
  );
};
