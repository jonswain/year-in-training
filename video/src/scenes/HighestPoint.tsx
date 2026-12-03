import React from "react";
import { random, useCurrentFrame } from "remotion";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, clip, data, easeInOut, fmt, fmtDate, H, M, prog, W, tone } from "../theme";

const peaks = data.peaks;
// the scene only runs when there is a peak, but the file loads for everyone
const high = peaks[0] ?? { name: "", date: data.range[0], m: 1 };
const top = clip(high.name, 34);
const mid = 1040, pxm = 0.62;
// mountain skyline that sinks past the camera as the altimeter climbs
const range = (seed: string, steps: number, amp: number) =>
  "M0 900L" + Array.from({ length: steps + 1 }, (_, i) => `${(i / steps) * W} ${(i % 2 ? 0 : amp) + random(seed + i) * amp}`).join("L") + `L${W} 900Z`;
const layers = [{ d: range("far", 9, 110), c: tone("#12293c"), k: 0.16, y: 800 }, { d: range("mid", 7, 150), c: tone("#0f2232"), k: 0.27, y: 900 }, { d: range("near", 5, 190), c: tone("#0c1b29"), k: 0.42, y: 960 }];

export const HighestPoint: React.FC = () => {
  const f = useCurrentFrame();
  const alt = high.m * prog(f, 10, 104, easeInOut);
  const y = (m: number) => mid + (alt - m) * pxm;
  const ticks = Array.from({ length: Math.ceil((high.m + 800) / 100) }, (_, i) => i * 100);
  return (
    <SceneFrame eyebrow="Highest point" size={190} lines={[<><Em>{fmt(alt)}</Em> m</>]}
      sub={`${top}, ${fmtDate(high.date)}.`} foot="Highest altitude recorded on any session">
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="veil" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.bg} /><stop offset=".315" stopColor={C.bg} /><stop offset=".38" stopColor={C.bg} stopOpacity="0" />
            <stop offset=".73" stopColor={C.bg} stopOpacity="0" /><stop offset=".79" stopColor={C.bg} /><stop offset="1" stopColor={C.bg} />
          </linearGradient>
        </defs>
        {Array.from({ length: 70 }, (_, i) => (
          <circle key={i} cx={random(`sx${i}`) * W} cy={620 + random(`sy${i}`) * 850} r={1 + random(`sr${i}`) * 2} fill="#fff" opacity={0.6 * (alt / high.m) * (0.6 + 0.4 * Math.sin(f / 12 + i))} />
        ))}
        {layers.map((l, i) => <path key={i} d={l.d} fill={l.c} transform={`translate(0 ${l.y + alt * l.k * 0.5})`} />)}
        {ticks.map((m) => {
          const big = m % 500 === 0;
          return (
            <g key={m} opacity={big ? 1 : 0.6}>
              <line x1={M + 100} x2={M + 100 + (big ? 56 : 28)} y1={y(m)} y2={y(m)} stroke={C.ink3} strokeWidth={big ? 4 : 2.5} />
              {big ? <text x={M + 84} y={y(m) + 9} textAnchor="end" fontFamily={BODY} fontSize={26} fill={C.ink3}>{fmt(m)}</text> : null}
            </g>
          );
        })}
        {peaks.map((p, i) => {
          const near = prog(alt, p.m - 260, p.m);
          const hero = i === 0;
          return (
            <g key={p.date} opacity={near * (1 - prog(y(p.m), 1370, 1420))}>
              <line x1={M + 180} x2={M + 400} y1={y(p.m)} y2={y(p.m)} stroke={hero ? C.accent : C.ink2} strokeWidth={hero ? 6 : 3} />
              <circle cx={M + 400} cy={y(p.m)} r={hero ? 13 : 8} fill={hero ? C.accent : C.ink2} />
              <text x={M + 430} y={y(p.m) + 4} fontFamily={BODY} fontWeight={600} fontSize={hero ? 42 : 32} fill={C.ink}>{clip(p.name, hero ? 22 : 30)}</text>
              <text x={M + 430} y={y(p.m) + (hero ? 46 : 40)} fontFamily={BODY} fontSize={28} fill={C.ink2}>{fmt(p.m)} m · {fmtDate(p.date)}</text>
            </g>
          );
        })}
        <path d={`M${M + 168} ${mid}l26 -16v32z`} fill="#fff" />
        <rect width={W} height={H} fill="url(#veil)" />
      </svg>
    </SceneFrame>
  );
};
