import React from "react";
import { useCurrentFrame } from "remotion";
import { Em, SceneFrame } from "../components/SceneFrame";
import { BODY, C, clip, CW, data, DISPLAY, fitSize, fmtDate, M, MON, prog, tone } from "../theme";
import type { Race } from "../types";

// The most recent events, if there are too many to fit. The headline still counts them all.
const all = data.events.flatMap((e) => e.races);
const wins = all.filter((r) => r.place === 1).length, podiums = all.filter((r) => r.place && r.place <= 3).length;
const ROOM = 990, HEAD = 84, CHIPS = 196;
// One line per race if that fits, closer together if need be, else a row of chips per event.
const LINE = Math.min(82, Math.floor((ROOM - data.events.length * HEAD) / Math.max(1, all.length))), tight = LINE < 70;
const single = data.events.every((e) => e.races.length === 1);
const linesFit = LINE >= 54;
const mode = single ? "single" : linesFit ? "lines" : "chips";
const shown = data.events.slice(-(mode === "single" ? 9 : mode === "chips" ? 6 : 99));
const step = Math.min(mode === "single" ? 210 : CHIPS + 22, ROOM / Math.max(1, shown.length));

const MEDAL: Record<number, [string, string]> = { 1: ["#e3b341", "#1a1300"], 2: ["#b9c4cc", "#111"], 3: ["#b9774a", "#1a0d03"] };
const ord = (n: number) => n.toLocaleString("en") + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");
const span = (a: string, b: string) => (a === b ? fmtDate(a) : a.slice(5, 7) === b.slice(5, 7) ? `${+a.slice(8)}–${+b.slice(8)} ${MON[+b.slice(5, 7) - 1]}` : `${fmtDate(a)} – ${fmtDate(b)}`);
const n = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;

const headline = (count: number): [string, React.ReactNode] =>
  wins ? [`${n(wins, "win")}, ${n(podiums, "podium")}`, <><Em>{wins}</Em> {wins === 1 ? "win" : "wins"}, <Em>{podiums}</Em> {podiums === 1 ? "podium" : "podiums"}</>]
    : podiums ? [n(podiums, "podium"), <><Em>{podiums}</Em> {podiums === 1 ? "podium" : "podiums"}</>]
      : [n(all.length, "race"), <><Em>{count}</Em> {all.length === 1 ? "race" : "races"}</>];

const Medal: React.FC<{ r: Race; p: number; small?: boolean }> = ({ r, p, small = false }) => {
  if (!r.place) return null;
  const h = small ? 44 : 56;
  const [bg, ink] = MEDAL[r.place] ?? [tone("#1c3a54"), C.ink];
  return <span style={{ minWidth: 92, height: h, padding: "0 14px", boxSizing: "border-box", borderRadius: small ? 11 : 14, background: bg, color: ink, font: `700 ${small ? 34 : 40}px/${h}px ${DISPLAY}`, textAlign: "center", transform: `perspective(400px) rotateY(${(1 - p) * 180}deg)` }}>{ord(r.place)}</span>;
};

export const Races: React.FC = () => {
  const f = useCurrentFrame();
  const pace = Math.min(8, 110 / Math.max(1, shown.flatMap((e) => e.races).length));
  let k = 0;
  const [text, node] = headline(Math.min(all.length, Math.max(1, Math.ceil((f - 20) / pace))));
  return (
    <SceneFrame eyebrow="Race season" size={fitSize(text, 170)} lines={[node]}
      foot={`${n(all.length, "race")} at ${n(data.events.length, "event")}${shown.length < data.events.length ? `, last ${shown.length} shown` : ""}`}>
      <div style={{ position: "absolute", left: M, top: 510, width: CW }}>
        {shown.map((e) => {
          const t0 = 14 + k * pace, head = prog(f, t0, t0 + 14);
          if (mode === "single") {
            const r = e.races[0], p = prog(f, 20 + k++ * pace, 44 + k * pace);
            return (
              <div key={e.name + e.from} style={{ height: step, borderTop: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 24, opacity: p }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", font: `700 ${step > 120 ? 50 : 42}px/1.1 ${DISPLAY}`, whiteSpace: "nowrap" }}>{clip(e.name, 24)}</span>
                  <span style={{ display: "block", font: `400 27px/1.4 ${BODY}`, color: C.ink2, whiteSpace: "nowrap" }}>{clip(r.label, 26)} · {fmtDate(e.from)}</span>
                </span>
                <Medal r={r} p={p} />
                {r.time ? <span style={{ font: `700 ${step > 120 ? 64 : 52}px/1 ${DISPLAY}` }}>{r.time}</span> : null}
              </div>
            );
          }
          return (
            <div key={e.name + e.from} style={{ height: mode === "chips" ? step : undefined, borderTop: `1px solid ${C.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: HEAD, opacity: head }}>
                <span style={{ font: `700 50px/1 ${DISPLAY}`, whiteSpace: "nowrap" }}>{clip(e.name, 30)}</span><span style={{ font: `400 27px/1 ${BODY}`, color: C.ink2 }}>{span(e.from, e.to)}</span>
              </div>
              {mode === "lines" ? e.races.map((r, i) => {
                const at = 20 + k++ * pace, p = prog(f, at, at + 24);
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 24, height: LINE, borderTop: `1px solid ${C.line}`, opacity: p }}>
                    {r.place || !podiums ? <Medal r={r} p={p} small={tight} /> : <span style={{ width: 92 }} />}
                    <span style={{ flex: 1, font: `500 ${tight ? 28 : 30}px/1.2 ${BODY}` }}>{clip(r.label, tight ? 44 : 34)}</span>
                    <span style={{ font: `600 ${tight ? 36 : 40}px/1 ${DISPLAY}`, color: r.place === 1 ? C.ink : C.ink2 }}>{r.time}</span>
                  </div>
                );
              }) : (
                <div style={{ display: "flex", gap: 14 }}>
                  {e.races.map((r, i) => {
                    const at = 20 + k++ * pace, p = prog(f, at, at + 22);
                    const [bg, ink] = (r.place && MEDAL[r.place]) || [tone("#1c3a54"), C.ink];
                    const w = (CW - 14 * (e.races.length - 1)) / e.races.length;
                    return (
                      <span key={i} style={{ flex: "1 1 0", maxWidth: 260, height: step - HEAD - 22, borderRadius: 16, background: bg, color: ink, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", transform: `perspective(500px) rotateY(${(1 - p) * 180}deg)`, opacity: p, overflow: "hidden", whiteSpace: "nowrap" }}>
                        <span style={{ font: `700 ${r.place ? 40 : Math.min(40, w / 6)}px/1.05 ${DISPLAY}` }}>{r.place ? ord(r.place) : r.label}</span>
                        {r.place && step > 150 ? <span style={{ font: `500 ${Math.min(22, (w / Math.max(6, r.label.length)) * 1.6)}px/1.2 ${BODY}` }}>{r.label}</span> : null}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </SceneFrame>
  );
};
