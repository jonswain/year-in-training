import { addDays, CATS, CW, data, daysBetween, DISPLAY, H, M, MON, profile, W, YEAR } from "../theme";
import type { Layout } from "./SessionDots";

const N = data.dots.length;

export const TITLE: [string, number][] = [[YEAR.slice(0, 2), 910], [YEAR.slice(2), 1510]];
/** With few sessions the dots alone can't spell the year, so the digits are drawn faintly behind them. */
export const sparse = N < 200;

/** Fill text with one dot per session, in date order from top to bottom. */
const glyphs = (lines: [string, number][], size: number): Layout => {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.font = `800 ${size}px ${DISPLAY}`;
  g.textAlign = "center";
  for (const [t, y] of lines) g.fillText(t, W / 2, y);
  const px = g.getImageData(0, 0, W, H).data;
  const inside = (x: number, y: number) => px[(Math.round(y) * W + Math.round(x)) * 4 + 3] > 128;
  // rows are spaced to land exactly on the top and bottom of the digits, so no curve ends in a stray dot or two
  const cap = g.measureText("2").actualBoundingBoxAscent;
  const grid = (p: number) => {
    const out: [number, number][] = [];
    const rows = Math.max(2, Math.round((cap - p * 0.9) / (p * 0.87)) + 1);
    for (const [, base] of lines)
      for (let row = 0; row < rows; row++) {
        const y = base - cap + p * 0.45 + (row * (cap - p * 0.9)) / (rows - 1);
        for (let x = (row % 2) * (p / 2) + 10; x < W - 1; x += p) if (inside(x, y)) out.push([x, y]);
      }
    return out;
  };
  // tightest grid that needs no more dots than there are sessions; leftovers double up
  let pitch = 10;
  while (grid(pitch).length > N) pitch *= 1.01;
  const pts = grid(pitch);
  const s = Math.min(pitch * 0.84, 40);
  return data.dots.map((_, i) => {
    const [x, y] = pts[Math.floor((i / N) * pts.length)];
    return { x, y, s, r: 0.5, o: 1 };
  });
};
// built on first use, because the fonts have to be loaded
const once = (make: () => Layout) => { let c: Layout | null = null; return () => (c ??= make()); };
export const titleLayout = once(() => glyphs(TITLE, 800));
export const finaleLayout = once(() => glyphs([[YEAR, 616]], 430));

/** The 1_year.png calendar, split into two bands of 27 weeks so the squares are readable on a phone. */
export const CAL = { top: 704, left: M + 40, cell: (CW - 40) / 27, band: 27, gap: 14, label: 34 };
const first = data.range[0];
const offset = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
const bandH = CAL.label + 7 * CAL.cell;
export const calXY = (iso: string) => {
  const i = daysBetween(first, iso) + offset;
  const col = Math.floor(i / 7), row = i % 7, band = Math.floor(col / CAL.band);
  return {
    x: CAL.left + ((col % CAL.band) + 0.5) * CAL.cell,
    y: CAL.top + band * (bandH + CAL.gap) + CAL.label + (row + 0.5) * CAL.cell,
    row, band,
  };
};
export const calDays = Array.from({ length: data.days }, (_, i) => addDays(first, i));
export const calMonths = MON.map((name, i) => ({ name, iso: `${YEAR}-${String(i + 1).padStart(2, "0")}-01` }))
  .filter((m) => m.iso <= data.range[1])
  .map((m) => {
    // label the first full week of the month, as the card does, so labels never sit over the previous month
    const p = calXY(m.iso);
    const q = p.row <= 1 ? p : calXY(addDays(m.iso, 7 - p.row));
    return { name: m.name, x: q.x - CAL.cell / 2, y: CAL.top + q.band * (bandH + CAL.gap) + 18 };
  });
export const calRows = [0, 1].flatMap((b) =>
  [[0, "M"], [2, "W"], [4, "F"], [6, "S"]].map(([r, t]) => ({
    t: t as string, y: CAL.top + b * (bandH + CAL.gap) + CAL.label + (+r + 0.5) * CAL.cell + 8,
  })));

/** One square per day: the sport with most time that day shows, brighter for longer days. */
export const calendarLayout: Layout = (() => {
  const days = new Map<string, number[]>();
  data.dots.forEach((d, i) => days.set(d.d, [...(days.get(d.d) ?? []), i]));
  const out: Layout = [];
  for (const [iso, idx] of days) {
    const total = idx.reduce((s, i) => s + data.dots[i].h, 0);
    const hrs = CATS.map((c) => idx.reduce((s, i) => s + (data.dots[i].c === c ? data.dots[i].h : 0), 0));
    const main = CATS[hrs.indexOf(Math.max(...hrs))];
    const shown = idx.find((i) => data.dots[i].c === main)!;
    const { x, y } = calXY(iso);
    for (const i of idx)
      out[i] = { x, y, s: CAL.cell - 4, r: 0.16, o: i === shown ? 0.35 + 0.65 * Math.min(total / 2.5, 1) : 0 };
  }
  return out;
})();

/** Donut: sector angle = share of hours, one dot per session inside it. */
export const DONUT = { x: W / 2, y: 1055, r0: 190, r1: 296 };
let acc = 0;
export const sectors = profile.sectors.map((g) => {
  const idx = data.dots.flatMap((d, i) => (d.c === g.c && g.s.includes(d.s) ? [i] : []));
  const share = idx.reduce((s, i) => s + data.dots[i].h, 0) / data.hours;
  const a0 = acc;
  acc += share;
  return { name: g.name, idx, share, a0, a1: acc };
});
export const polar = (cx: number, cy: number, r: number, turn: number) => {
  const a = (turn - 0.25) * Math.PI * 2;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
};
export const donutLayout: Layout = (() => {
  const out: Layout = [];
  const rings = 5, pad = 0.004;
  for (const s of sectors) s.idx.forEach((i, k) => {
    const turn = s.a0 + pad + ((k + 0.5) / s.idx.length) * (s.a1 - s.a0 - 2 * pad);
    const r = DONUT.r0 + ((k * 2) % rings) * ((DONUT.r1 - DONUT.r0) / (rings - 1));
    const [x, y] = polar(DONUT.x, DONUT.y, r, turn);
    out[i] = { x, y, s: 22, r: 0.5, o: 1 };
  });
  return out;
})();

/** One column per week, sessions stacked by sport, in two bands like the calendar. */
const weekOf = (iso: string) => Math.floor((daysBetween(first, iso) + offset) / 7);
const perWeek = Array.from({ length: data.streak.flags.length }, (_, w) =>
  data.dots.flatMap((d, i) => (weekOf(d.d) === w ? [i] : [])).sort((a, b) => CATS.indexOf(data.dots[a].c) - CATS.indexOf(data.dots[b].c)));
const tallest = Math.max(...perWeek.map((w) => w.length));
export const WEEKS = { band: 27, cw: CW / 27, step: Math.min(31, 385 / tallest), base: [1035, 1465] };
export const weekXY = (w: number) => ({ x: M + ((w % WEEKS.band) + 0.5) * WEEKS.cw, y: WEEKS.base[Math.floor(w / WEEKS.band)] });
export const weekLayout: Layout = (() => {
  const out: Layout = [];
  perWeek.forEach((idx, w) => idx.forEach((i, k) => {
    const { x, y } = weekXY(w);
    out[i] = { x, y: y - (k + 0.5) * WEEKS.step, s: WEEKS.step - 3, r: 0.5, o: 1 };
  }));
  return out;
})();

/** Day by hour of start, dots packed inside each cell. */
const hours = data.dots.map((d) => Math.floor(d.hr));
const h0 = Math.min(...hours), h1 = Math.max(...hours);
export const PUNCH = { h0, h1, left: M + 74, top: 660, cw: (CW - 74) / (h1 - h0 + 1), ch: 112 };
export const punchLayout: Layout = (() => {
  const cells = new Map<string, number[]>();
  data.dots.forEach((d, i) => { const k = `${d.dow}-${hours[i]}`; cells.set(k, [...(cells.get(k) ?? []), i]); });
  const out: Layout = [];
  const most = Math.max(...[...cells.values()].map((c) => c.length));
  const cols = 3, rows = Math.max(6, Math.ceil(most / cols));
  const step = Math.min((PUNCH.cw - 4) / cols, (PUNCH.ch - 8) / rows);
  for (const idx of cells.values()) idx.forEach((i, k) => {
    const inRow = Math.min(cols, idx.length - Math.floor(k / cols) * cols);
    out[i] = {
      x: PUNCH.left + (hours[i] - h0 + 0.5) * PUNCH.cw + ((k % cols) - (inRow - 1) / 2) * step,
      y: PUNCH.top + (data.dots[i].dow + 0.5) * PUNCH.ch + (Math.floor(k / cols) - (Math.ceil(idx.length / cols) - 1) / 2) * step,
      s: step - 1.5, r: 0.5, o: 1,
    };
  });
  return out;
})();
