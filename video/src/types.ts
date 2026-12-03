/** The data file behind a video, written by yearvideo/choose.py. */
export type Dot = { d: string; c: string; s: string; h: number; dow: number; hr: number; race: boolean };
type Hours = Record<string, number>;
type City = { name: string; at: [number, number] }; // longitude, latitude
export type Stat = [value: number, decimals: number, unit: string, label: string];
export type Board = { name: string; value: string; detail: string; date: string };
export type Race = { label: string; place: number | null; time: string | null };
export type Event = { name: string; from: string; to: string; races: Race[] };
export type YearData = {
  profile: {
    title: string;
    captions: Record<string, { eyebrow?: string; headline?: string[]; sub?: string; foot?: string }>;
    cats: { id: string; label: string; color: string }[];
    colours: { bg: string; accent: string; hues: string[] } | null;
    watermark: string;
    scenes: string[];
    bars: Record<string, number>; // how long each is; a bar is 2 s
    sectors: { name: string; c: string; s: string[] }[];
    tiles: { c: string | null; k: string; v: number; u: string; dp: number; ring?: boolean }[];
    yearFoot: string; distanceSub: string; distanceFoot: string; sportSub: string;
    route: { from: City; via: City | null };
    finale: Stat[];
  };
  range: [string, string];
  hours: number; sessions: number; activeDays: number; days: number; timeDays: number;
  distance: { km: number; laps: number };
  sports: { name: string; h: number; n: number; pct: number }[];
  streak: { weeks: number; start: number; flags: boolean[]; days: number };
  favourite: { dow: string; dowIdx: number; part: string; h: number; n: number };
  vert: { m: number; everests: number; everestM: number };
  peaks: { name: string; date: string; m: number }[];
  months: { m: number; cats: Hours; h: number }[];
  bigWeek: { start: string; end: string; h: number; days: Hours[] };
  bigDay: { date: string; h: number; km: number; up: number; n: number; cat: string; where: string };
  dots: Dot[];
  events: Event[];
  places: { name: string; iso: string; at: [number, number]; first: string; h: number; n: number }[];
  homeTurf: { w: number; h: number; d: string; sessions: number; km: number; on: string; eyebrow: string; sub: string; foot: string } | null;
  switch: { date: string; from: string[]; to: string[]; fromName: string; toName: string; lines: [string, string]; stats: [number, string, string][]; notes: { date: string; text: string; side?: "above" | "below" }[] } | null;
  athlete: { kind: string; lines: string[]; sub: string; on: boolean[]; sun: [number, number][] } | null; // `on` matches dots, `sun` is rise and set for each day
  progress: {
    big: string; rest: string; sub: string; foot: string;
    charts: { sport: string; name: string; change: string; values: string; points: { d: string; v: number }[]; months: { m: number; v: number; t: string }[] }[];
  } | null;
  bests: Board[];
  longest: Board[];
};
