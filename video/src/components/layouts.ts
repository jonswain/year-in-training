import { addDays, CATS, CW, data, daysBetween, DISPLAY, H, M, MON, profile, W, YEAR } from "../theme";
import type { Layout } from "./SessionDots";

const N = data.dots.length;

export const TITLE: [string, number][] = [[YEAR.slice(0, 2), 910], [YEAR.slice(2), 1510]];
/** With few sessions the dots alone can't spell the year, so the digits are drawn faintly behind them. */
export const sparse = N < 200;
export const DIGIT_WEIGHT = 700;

/**
 * Fill text with one dot per session, in date order from top to bottom.
 * Dots push each other apart but must stay wholly inside the digits, so they settle along the edges and keep the gaps open.
 */
const glyphs = (lines: [string, number][], size: number): Layout => {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.font = `${DIGIT_WEIGHT} ${size}px ${DISPLAY}`;
  g.textAlign = "center";
  for (const [t, y] of lines) g.fillText(t, W / 2, y);
  const px = g.getImageData(0, 0, W, H).data;

  // distance from each pixel to the nearest edge of its digit (0 outside), by a two-pass sweep
  const depth = new Float32Array(W * H);
  let area = 0;
  for (let i = 0; i < W * H; i++) if (px[i * 4 + 3] > 128) { depth[i] = 1e6; area++; }
  const D = Math.SQRT2;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (depth[i]) depth[i] = Math.min(depth[i], depth[i - 1] + 1, depth[i - W] + 1, depth[i - W - 1] + D, depth[i - W + 1] + D);
  }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) {
    const i = y * W + x;
    if (depth[i]) depth[i] = Math.min(depth[i], depth[i + 1] + 1, depth[i + W] + 1, depth[i + W + 1] + D, depth[i + W - 1] + D);
  }

  const pitch = Math.sqrt((2 * area) / (Math.sqrt(3) * N)); // spacing if the dots tiled the digits perfectly
  const s = Math.min(pitch * 0.84, 40), edge = s / 2;
  const ok = (x: number, y: number) => depth[Math.round(y) * W + Math.round(x)] >= edge;
  // start from the widest even grid with enough places, skipping a few at regular intervals to leave one per session
  const grid = (p: number) => {
    const out: [number, number][] = [];
    for (let row = 0; row * p * 0.866 < H - 2; row++)
      for (let x = (row % 2) * (p / 2) + 1; x < W - 1; x += p) if (ok(x, row * p * 0.866 + 1)) out.push([x, row * p * 0.866 + 1]);
    return out;
  };
  let p = pitch * 1.1, places = grid(p);
  while (places.length < N) places = grid((p *= 0.995));
  const pts = data.dots.map((_, i) => places[Math.floor(((i + 0.5) * places.length) / N)]);
  const reach = pitch * 1.4;
  for (let step = 0; step < 400; step++) {
    const cells = new Map<number, number[]>();
    const key = (x: number, y: number) => Math.floor(y / reach) * 1000 + Math.floor(x / reach);
    pts.forEach(([x, y], i) => { const k = key(x, y); cells.get(k)?.push(i) ?? cells.set(k, [i]); });
    const gain = 0.35 * (1 - step / 440);
    const push = pts.map(([x, y], i) => {
      let dx = 0, dy = 0;
      for (const oy of [-1000, 0, 1000]) for (const ox of [-1, 0, 1]) for (const j of cells.get(key(x, y) + oy + ox) ?? []) {
        if (j === i) continue;
        const ex = x - pts[j][0], ey = y - pts[j][1], d = Math.hypot(ex, ey) || 0.01;
        if (d < reach) { dx += (ex / d) * (reach - d); dy += (ey / d) * (reach - d); }
      }
      return [dx * gain, dy * gain];
    });
    push.forEach(([dx, dy], i) => {
      const [x, y] = pts[i];
      // at an edge, slide along it
      for (const [nx, ny] of [[x + dx, y + dy], [x + dx / 2, y + dy / 2], [x + dx, y], [x, y + dy], [x + dx / 4, y], [x, y + dy / 4]]) if (ok(nx, ny)) { pts[i] = [nx, ny]; break; }
    });
  }
  // shrink a little if any pair ended up closer than that
  const near = pts.map(([x, y], i) => Math.min(...pts.map(([u, v], j) => (i === j ? Infinity : Math.hypot(x - u, y - v))))).sort((a, b) => a - b);
  const dot = Math.min(s, Math.max(s * 0.85, near[Math.floor(N * 0.02)] * 0.96));
  return pts.sort((a, b) => a[1] - b[1]).map(([x, y]) => ({ x, y, s: dot, r: 0.5, o: 1 }));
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

/** Day of the year across, time of day down. */
const early = Math.min(4, h0), late = Math.max(22, h1 + 1);
export const CLOCK = { left: M + 92, top: 745, bottom: 1450, hours: [0, 3, 6, 9, 12, 15, 18, 21, 24].filter((h) => h >= early && h <= late) };
export const clockX = (day: number) => CLOCK.left + 8 + (day / Math.max(1, data.days - 1)) * (W - M - CLOCK.left - 16);
export const clockY = (h: number) => CLOCK.top + ((Math.min(late, Math.max(early, h)) - early) / (late - early)) * (CLOCK.bottom - CLOCK.top);
export const clockLayout: Layout = data.dots.map((d) => ({ x: clockX(daysBetween(first, d.d)), y: clockY(d.hr), s: N > 600 ? 13 : 17, r: 0.5, o: 1 }));
