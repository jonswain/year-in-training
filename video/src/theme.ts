import "@fontsource/barlow-semi-condensed/600.css";
import "@fontsource/barlow-semi-condensed/700.css";
import "@fontsource/barlow-semi-condensed/800.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import { continueRender, delayRender, Easing, interpolate } from "remotion";
import raw from "year-data";
import type { YearData } from "./types";

export const W = 1080;
export const H = 1920;
export const FPS = 30;
export const BEAT = 15; // 120 BPM
export const BAR = 60;
export const M = 80; // side margin
export const CW = W - 2 * M;
export const TOP = 250; // keep key text clear of the Reels/TikTok interface
export const BOTTOM = H - 340;

export const DISPLAY = '"Barlow Semi Condensed", sans-serif';
export const BODY = "Inter, sans-serif";
export const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

// one person's file, chosen by year-data.mjs
export const data = raw as unknown as YearData;
export const profile = data.profile;

// Colours. The video was drawn in the usual scheme; with [colours] set, every shade is moved to match (worked out in yearvideo/colours.py).
const BG = "#0a1520", ACCENT = "#6aa9f0", own = profile.colours;
type Lab = [number, number, number];
const lab = (hex: string): Lab => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z, 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z, 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z];
};
/** Gives a shade the hue of `to`, as strongly coloured as it was next to `from`. */
const move = (hex: string, from: string, to: string, light: (L: number) => number) => {
  const [L, a, b] = lab(hex), [, fa, fb] = lab(from), [, ta, tb] = lab(to), strength = Math.hypot(a, b) / Math.hypot(fa, fb);
  return `oklab(${Math.min(1, Math.max(0, light(L)))} ${ta * strength} ${tb * strength})`;
};
/** A shade of the background: panels, land, sea, quiet text. */
export const tone = (hex: string) => {
  if (!own) return hex;
  const was = lab(BG)[0], now = lab(own.bg)[0];
  return move(hex, BG, own.bg, (L) => now + ((L - was) * (1 - now)) / (1 - was));
};
/** A shade of the main colour: mountains, tracks, glows. */
export const shade = (hex: string) => (own ? move(hex, ACCENT, own.accent, (L) => L) : hex);
export const C = {
  bg: own?.bg ?? BG, panel: tone("#0e1c28"), empty: tone("#15283a"), line: tone("#1d3040"),
  ink: tone("#eef3f6"), ink2: tone("#a9b9c4"), ink3: tone("#7f93a1"), accent: own?.accent ?? ACCENT,
};
const hues = own?.hues ?? ["#3987e5", "#e0652f", "#1fae7b", "#d39200", "#c65bb0"];
/** For transitions and anything that isn't a sport. */
export const HUE = { blue: hues[0], orange: hues[1], green: hues[2], gold: hues[3], magenta: hues[4] };
/** Countries on the globe. */
export const SPOT = own ? { fill: own.accent, edge: C.ink } : { fill: HUE.gold, edge: "#ffe2a0" };

/** Sport categories, which differ from person to person. */
export type Cat = string;
export const CATS: Cat[] = profile.cats.map((c) => c.id);
export const COL: Record<Cat, string> = Object.fromEntries(profile.cats.map((c) => [c.id, c.color]));
export const LABEL: Record<Cat, string> = Object.fromEntries(profile.cats.map((c) => [c.id, c.label]));

// Frames must not be captured (and the "2026" glyphs must not be sampled) until the fonts are in.
const handle = delayRender("fonts");
export const fontsReady = Promise.all([
  ...[600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Semi Condensed"`)),
  ...[400, 500, 600].map((w) => document.fonts.load(`${w} 40px Inter`)),
]).then(() => continueRender(handle));

/** Largest font size, up to `max`, at which the text fits the width. */
export const fitSize = (text: string, max: number, width = CW, weight = 800) => {
  const g = document.createElement("canvas").getContext("2d")!;
  g.font = `${weight} 100px ${DISPLAY}`;
  return Math.min(max, Math.floor((width / g.measureText(text).width) * 100));
};
/** Width of semi-bold caption text. */
export const fitWidth = (text: string, size: number) => {
  const g = document.createElement("canvas").getContext("2d")!;
  g.font = `600 ${size}px ${BODY}`;
  return g.measureText(text).width;
};
/** Shorten to about n characters. */
export const clip = (text: string, n: number) => ([...text].length > n ? [...text].slice(0, n - 1).join("").trimEnd() + "…" : text);
/** True if scene b comes straight after scene a, so dots can carry over the cut. */
export const follows = (a: string, b: string) => profile.scenes.includes(a) && profile.scenes[profile.scenes.indexOf(a) + 1] === b;

export const fmt = (n: number, dp = 0) =>
  n.toLocaleString("en-NZ", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const DAY = 86400000;
export const utc = (iso: string) => Date.parse(iso + "T00:00:00Z");
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY);
export const addDays = (iso: string, n: number) => new Date(utc(iso) + n * DAY).toISOString().slice(0, 10);
export const fmtDate = (iso: string) => `${+iso.slice(8)} ${MON[+iso.slice(5, 7) - 1]}`;
export const YEAR = data.range[0].slice(0, 4);
export const rangeLabel = `${fmtDate(data.range[0])} – ${fmtDate(data.range[1])}`;

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
/** Progress 0..1 between two frames, clamped and eased. */
export const prog = (f: number, start: number, end: number, easing = easeOut) =>
  interpolate(f, [start, end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Whole-number count from 0 to n at constant speed between two frames. */
export const interpolateCount = (f: number, start: number, end: number, n: number) =>
  Math.round(n * prog(f, start, end, Easing.linear));
