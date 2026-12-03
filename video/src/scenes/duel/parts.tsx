import React from "react";
import { useCurrentFrame } from "remotion";
import type { Duel, Side } from "../../types";
import { BODY, BOTTOM, C, CW, data, DISPLAY, fitSize, M, prog } from "../../theme";

/** Every scene file is loaded for every video, so there is an empty duel when it's about one person. */
export const duel: Duel = data.duel ?? {
  people: [{ name: "", color: C.accent, sessions: 0, hours: 0 }, { name: "", color: C.accent, sessions: 0, hours: 0 }],
  race: { diff: [0], changes: 0, by: 0, winner: null }, weeks: { won: [], tally: [0, 0], winner: null }, rounds: [], score: [[0, 0]],
  total: { hours: 0, sessions: 0, km: 0, everests: 0 },
};
export const P = duel.people;
export const SIDES: Side[] = [0, 1];

/** Splits a title over two lines of similar length, if it needs them. */
export const balance = (text: string): string[] => {
  const w = text.split(" ");
  if (w.length < 2 || fitSize(text, 144) >= 130) return [text];
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(" "), w.slice(i + 1).join(" ")]);
  return cuts.reduce((a, b) => (Math.max(...b.map((l) => l.length)) < Math.max(...a.map((l) => l.length)) ? b : a));
};

/** The running score. `n` counts the points decided so far, and this one lands at frame `at`. */
export const Score: React.FC<{ n: number; at: number }> = ({ n, at }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, at + 12), hop = Math.sin(prog(f, at, at + 22) * Math.PI);
  const size = Math.min(...P.map((p) => fitSize(p.name || " ", 50, 280, 700)));
  return (
    <div style={{ position: "absolute", left: M, width: CW, top: BOTTOM - 184, height: 96, borderRadius: 20, background: C.panel, display: "flex", alignItems: "center", overflow: "hidden", opacity: prog(f, 8, 22) }}>
      <i style={{ position: "absolute", left: "50%", top: "50%", width: 22, height: 6, margin: "-3px 0 0 -11px", borderRadius: 3, background: C.ink3 }} />
      {SIDES.map((s) => {
        const was = duel.score[n]?.[s] ?? 0, now = duel.score[n + 1]?.[s] ?? was, won = now > was;
        return (
          <div key={s} style={{ flex: 1, height: "100%", display: "flex", flexDirection: s ? "row-reverse" : "row", alignItems: "center", gap: 24, background: won ? `color-mix(in oklab, ${P[s].color} ${hop * 45}%, transparent)` : undefined }}>
            <i style={{ width: 14, height: "100%", background: P[s].color }} />
            <span style={{ font: `700 ${size}px/1 ${DISPLAY}`, color: C.ink2, flex: 1, textAlign: s ? "right" : "left", whiteSpace: "nowrap" }}>{P[s].name}</span>
            <span style={{ font: `800 74px/1 ${DISPLAY}`, width: 84, margin: s ? "0 0 0 16px" : "0 16px 0 0", textAlign: "center", transform: `scale(${won ? 1 + hop * 0.35 : 1})` }}>{won && t > 0.3 ? now : was}</span>
          </div>
        );
      })}
    </div>
  );
};

/** The joke, or who won: the last thing to arrive. */
export const Quip: React.FC<{ at: number; y: number; children: string }> = ({ at, y, children }) => {
  const p = prog(useCurrentFrame(), at, at + 14);
  return (
    <div style={{ position: "absolute", left: M, width: CW, top: y, font: `700 ${fitSize(children || " ", 62, CW, 700)}px/1.1 ${DISPLAY}`, whiteSpace: "nowrap", opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>{children}</div>
  );
};

export const Name: React.FC<{ s: Side; size?: number; label?: string; width?: number }> = ({ s, size = 52, label, width = 520 }) => (
  <div>
    <div style={{ display: "flex", alignItems: "center", gap: 16, font: `700 ${fitSize(P[s].name || " ", size, width, 700)}px/1.1 ${DISPLAY}`, whiteSpace: "nowrap" }}>
      <i style={{ width: 24, height: 24, borderRadius: 12, background: P[s].color, flexShrink: 0 }} />{P[s].name}
    </div>
    {label ? <div style={{ font: `400 29px/1.3 ${BODY}`, color: C.ink2, marginTop: 6, maxWidth: width + 60, textWrap: "balance" }}>{label}</div> : null}
  </div>
);
