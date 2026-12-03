import React from "react";
import { useCurrentFrame } from "remotion";
import { Em, SceneFrame } from "../components/SceneFrame";
import { C, data, easeInOut, fitSize, fmt, H, interpolateCount, prog, W, shade } from "../theme";

// the scene only runs when there is a home stretch, but the file loads for everyone
const v = data.homeTurf ?? { w: 1, h: 1, d: "M0 0", sessions: 1, km: 0, on: "", eyebrow: "", sub: "", foot: "" };
const tracks = v.d.split("M").filter(Boolean).map((t) => "M" + t);
const boxH = 800, top = 700, s = Math.min(820 / v.w, (boxH - 60) / v.h);
const pad = 22; // room for tracks that reach the edge of the box
const tx = (W - v.w * s) / 2;

export const HomeTurf: React.FC = () => {
  const f = useCurrentFrame();
  const step = 78 / tracks.length;
  const n = interpolateCount(f, 16, 16 + 78 + 20, v.sessions);
  return (
    <SceneFrame eyebrow={v.eyebrow} size={Math.min(144, fitSize(v.on, 144))} lines={[<><Em>{fmt((v.km * n) / v.sessions)}</Em> km</>, v.on]}
      sub={`${n} ${v.sub}.`} foot={v.foot}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="wc"><rect x={-40} y={-pad} width={v.w + 80} height={v.h + 2 * pad} /></clipPath>
          <linearGradient id="wf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".07" stopColor="#fff" /><stop offset=".93" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id="wm" maskUnits="userSpaceOnUse" x={-40} y={-pad} width={v.w + 80} height={v.h + 2 * pad}><rect x={-40} y={-pad} width={v.w + 80} height={v.h + 2 * pad} fill="url(#wf)" /></mask>
        </defs>
        <g transform={`translate(${tx} ${top}) scale(${s})`} clipPath="url(#wc)" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <g mask="url(#wm)">
            {tracks.map((d, i) => {
              const p = prog(f, 12 + i * step, 46 + i * step, easeInOut);
              if (p <= 0) return null;
              const fresh = 1 - prog(f, 46 + i * step, 70 + i * step);
              const dash = { pathLength: 1, strokeDasharray: `${p} 2` };
              return (
                <g key={i}>
                  <path d={d} {...dash} stroke={shade("#3987e5")} strokeWidth={10 / s} strokeOpacity={0.05 + 0.1 * fresh} />
                  <path d={d} {...dash} stroke={fresh > 0.5 ? shade("#e6f2ff") : shade("#8cc0f7")} strokeWidth={(2 + 1.5 * fresh) / s} strokeOpacity={0.28 + 0.6 * fresh} />
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
};
