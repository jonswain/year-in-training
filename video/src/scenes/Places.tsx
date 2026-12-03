import React from "react";
import { useCurrentFrame } from "remotion";
import { geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import countries from "world-atlas/countries-50m.json";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, CW, data, DISPLAY, easeInOut, fmt, fmtDate, H, M, prog, W, tone, shade, SPOT } from "../theme";

const world = (feature(countries as any, (countries as any).objects.countries) as any).features as any[];
const grat = geoGraticule10();
// room for eight: the ones with most hours, still in date order
const keep = [...data.places].sort((a, b) => b.h - a.h).slice(0, 8);
const stops = data.places.filter((s) => keep.includes(s));
const total = data.places.length;
// a few small territories are not on the map
const shapes = stops.map((s) => world.find((f) => f.id === s.iso) ?? { type: "GeometryCollection", geometries: [] });
const rest = { type: "FeatureCollection", features: world.filter((f) => !shapes.includes(f)) } as any;
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const cx = W / 2, first = 26, hop = Math.min(42, 150 / Math.max(1, stops.length - 1));
const land = (i: number) => first + i * hop; // frame the globe settles on stop i
const row = 92, listTop = 1500 - ((stops.length + 1) >> 1) * row;
const R = Math.min(375, (listTop - 590) / 2), cy = listTop - R - 8;

export const Places: React.FC = () => {
  const f = useCurrentFrame();
  // turn from stop to stop along the great circle
  let at = stops[0]?.at ?? [0, 0];
  for (let i = 1; i < stops.length; i++) {
    const t = prog(f, land(i) - hop * 0.67, land(i), easeInOut);
    if (t > 0) at = geoInterpolate(stops[i - 1].at, stops[i].at)(t) as [number, number];
  }
  const proj = geoOrthographic().rotate([-at[0] + (1 - prog(f, 0, first)) * 70, -at[1] * 0.8, 0]).scale(R).translate([cx, cy]).clipAngle(90).precision(0.3);
  const path = geoPath(proj);
  const passed = stops.filter((_, i) => f >= land(i) - 4).length;
  const n = passed === stops.length ? total : passed;
  return (
    <SceneFrame eyebrow="Where it happened" size={136} lines={[<><Em>{WORDS[Math.max(1, n)] ?? n}</Em> {n > 1 ? "countries." : "country."}</>]} foot={total > stops.length ? "Training hours, top eight countries" : "Training hours in each country"}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs><radialGradient id="psea" cx="42%" cy="35%"><stop offset="0%" stopColor={tone("#16324b")} /><stop offset="100%" stopColor={tone("#0c1d2c")} /></radialGradient></defs>
        <circle cx={cx} cy={cy} r={R} fill="url(#psea)" stroke={C.accent} strokeOpacity={0.3} strokeWidth={3} />
        <path d={path(grat) ?? ""} fill="none" stroke={shade("#7fb2e0")} strokeOpacity={0.09} strokeWidth={1.5} />
        <path d={path(rest) ?? ""} fill={tone("#2b4a63")} stroke={tone("#1b3348")} strokeWidth={1} />
        {shapes.map((s, i) => {
          const on = prog(f, land(i) - 6, land(i) + 8);
          return (
            <g key={i}>
              <path d={path(s) ?? ""} fill={tone("#2b4a63")} stroke={tone("#1b3348")} strokeWidth={1} />
              <path d={path(s) ?? ""} fill={SPOT.fill} stroke={SPOT.edge} strokeWidth={1.5} opacity={on} />
            </g>
          );
        })}
        {stops.map((s, i) => {
          const ping = prog(f, land(i), land(i) + 26), p = proj(s.at);
          return p && ping > 0 && ping < 1 ? <circle key={i} cx={p[0]} cy={p[1]} r={20 + ping * 110} fill="none" stroke="#fff" strokeWidth={5 * (1 - ping)} /> : null;
        })}
      </svg>
      <div style={{ position: "absolute", left: M, top: listTop, width: CW, display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 60 }}>
        {stops.map((s, i) => {
          const p = prog(f, land(i), land(i) + 16);
          return (
            <div key={s.name} style={{ height: row, display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `1px solid ${C.line}`, opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
              <span><span style={{ font: `600 32px/1.2 ${BODY}`, display: "block" }}>{s.name}</span><span style={{ font: `400 24px/1.2 ${BODY}`, color: C.ink2 }}>from {fmtDate(s.first)}</span></span>
              <span style={{ font: `700 58px/1 ${DISPLAY}` }}>{fmt(s.h * prog(f, land(i), land(i) + 30))}<span style={{ fontSize: 32, color: C.ink2, marginLeft: 6 }}>h</span></span>
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
};
