import React from "react";
import { random, useCurrentFrame } from "remotion";
import { C, CW, DISPLAY, prog, tone } from "../theme";

/** Split-flap board: digits flick through random values, then lock from left to right. */
export const Flap: React.FC<{ text: string; at: number; seed: string }> = ({ text, at, seed }) => {
  const f = useCurrentFrame();
  const width = [...text].reduce((w, ch) => w + 8 + (/\d/.test(ch) ? 104 : ch === " " ? 4 : /[a-z]/i.test(ch) ? 78 : 40), 0);
  return (
    <div style={{ display: "flex", gap: 8, transform: `scale(${Math.min(1, CW / width)})`, transformOrigin: "0 50%" }}>
      {[...text].map((ch, i) => {
        const digit = /\d/.test(ch), lock = at + 26 + i * 6;
        if (ch === " ") return <span key={i} style={{ width: 4 }} />;
        const tick = Math.floor(f / 2);
        const show = !digit || f >= lock ? ch : String(Math.floor(random(`${seed}${i}${tick}`) * 10));
        const flip = digit && f < lock ? (f % 2 ? 0.82 : 1) : 1 + 0.07 * (digit ? 1 - prog(f, lock, lock + 10) : 0);
        if (!digit) return <span key={i} style={{ font: `700 130px/156px ${DISPLAY}`, color: /[a-z]/i.test(ch) ? C.ink2 : C.ink, opacity: prog(f, at, at + 12) }}>{ch}</span>;
        return (
          <span key={i} style={{ position: "relative", width: 104, height: 156, borderRadius: 14, background: `linear-gradient(${tone("#1a3146")} 50%, ${tone("#14283a")} 50%)`, font: `700 136px/152px ${DISPLAY}`, textAlign: "center", color: f >= lock ? "#fff" : C.ink3, transform: `scaleY(${flip})`, opacity: prog(f, at + i * 2, at + i * 2 + 12) }}>
            {show}
            <i style={{ position: "absolute", left: 0, right: 0, top: 76, height: 3, background: C.bg }} />
          </span>
        );
      })}
    </div>
  );
};
