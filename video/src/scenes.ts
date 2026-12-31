import { createElement } from "react";
import type React from "react";
import { Watermark } from "./components/Watermark";
import { SceneKey } from "./components/sceneLength";
import type { Enter } from "./components/sweep";
import { follows, HUE, profile } from "./theme";
import { BestTimes, Longest } from "./scenes/Boards";
import { BigDay } from "./scenes/BigDay";
import { BigWeek } from "./scenes/BigWeek";
import { AthleteType } from "./scenes/AthleteType";
import { DuelFinale } from "./scenes/duel/DuelFinale";
import { DuelRace } from "./scenes/duel/DuelRace";
import { duelRound } from "./scenes/duel/DuelRound";
import { DuelTitle } from "./scenes/duel/DuelTitle";
import { DuelWeeks } from "./scenes/duel/DuelWeeks";
import { duel } from "./scenes/duel/parts";
import { Distance } from "./scenes/Distance";
import { FavouriteSport } from "./scenes/FavouriteSport";
import { FavouriteTime } from "./scenes/FavouriteTime";
import { Finale } from "./scenes/Finale";
import { HighestPoint } from "./scenes/HighestPoint";
import { HomeTurf } from "./scenes/HomeTurf";
import { Lifetime } from "./scenes/Lifetime";
import { Months } from "./scenes/Months";
import { Places } from "./scenes/Places";
import { Progress } from "./scenes/Progress";
import { Races } from "./scenes/Races";
import { Streak } from "./scenes/Streak";
import { Switch } from "./scenes/Switch";
import { Title } from "./scenes/Title";
import { TopSports } from "./scenes/TopSports";
import { TotalTime } from "./scenes/TotalTime";
import { Vertical } from "./scenes/Vertical";
import { YearOverview } from "./scenes/YearOverview";

type Scene = { component: React.FC; enter: Enter; after?: string };
/** Every scene. Their lengths are in yearvideo/pick.py. `enter` is the transition in. Straight after the scene named in `after`, there is none: the dots carry over the cut. */
const ALL: Record<string, Scene> = {
  title: { component: Title, enter: { color: HUE.blue, kind: "circle" } },
  year: { component: YearOverview, enter: { color: HUE.blue, kind: "right" }, after: "title" },
  time: { component: TotalTime, enter: { color: HUE.orange, kind: "right" } },
  distance: { component: Distance, enter: { color: HUE.blue, kind: "circle" } },
  places: { component: Places, enter: { color: HUE.green, kind: "up" } },
  sport: { component: FavouriteSport, enter: { color: HUE.gold, kind: "left" } },
  "top-sports": { component: TopSports, enter: { color: HUE.orange, kind: "right" } },
  streak: { component: Streak, enter: { color: HUE.blue, kind: "up" }, after: "sport" },
  "favourite-time": { component: FavouriteTime, enter: { color: HUE.magenta, kind: "left" }, after: "streak" },
  "athlete-type": { component: AthleteType, enter: { color: HUE.gold, kind: "up" }, after: "streak" },
  vertical: { component: Vertical, enter: { color: HUE.blue, kind: "up" } },
  highest: { component: HighestPoint, enter: { color: HUE.green, kind: "up" } },
  months: { component: Months, enter: { color: HUE.orange, kind: "right" } },
  progress: { component: Progress, enter: { color: HUE.green, kind: "up" } },
  "biggest-week": { component: BigWeek, enter: { color: HUE.gold, kind: "left" } },
  "biggest-day": { component: BigDay, enter: { color: HUE.gold, kind: "circle" } },
  "home-turf": { component: HomeTurf, enter: { color: HUE.blue, kind: "right" } },
  best: { component: BestTimes, enter: { color: HUE.orange, kind: "left" } },
  races: { component: Races, enter: { color: HUE.gold, kind: "up" } },
  switch: { component: Switch, enter: { color: HUE.magenta, kind: "right" } },
  longest: { component: Longest, enter: { color: HUE.green, kind: "right" } },
  lifetime: { component: Lifetime, enter: { color: HUE.gold, kind: "up" } },
  finale: { component: Finale, enter: { color: HUE.blue, kind: "circle" } },
};

/** Head-to-head scenes. Each sweeps in with one person's colour, in turn. */
const [left, right] = duel.people.map((p) => p.color);
Object.assign(ALL, {
  "duel-title": { component: DuelTitle, enter: { color: left, kind: "circle" } },
  "duel-hours": { component: DuelRace, enter: { color: left, kind: "right" } },
  "duel-weeks": { component: DuelWeeks, enter: { color: right, kind: "left" } },
  "duel-finale": { component: DuelFinale, enter: { color: HUE.gold, kind: "circle" } },
} satisfies Record<string, Scene>);
duel.rounds.forEach((r, i) => { ALL[`round-${r.id}`] = { component: duelRound(i), enter: i % 2 ? { color: right, kind: "left" } : { color: left, kind: "right" } }; });

/** Extra scenes from people/<name>/scenes/: a default export, and optionally `bars` (its length, read by yearvideo/choose.py) and `enter`. */
const own = require.context("own-scenes", false, /\.tsx$/);
for (const file of own.keys()) {
  const m = own(file) as { default: React.FC; enter?: Enter };
  ALL[file.replace(/^\.\/|\.tsx$/g, "")] = { component: m.default, enter: m.enter ?? { color: HUE.magenta, kind: "left" } };
}

/** This person's running order, numbered for file names. */
export const SCENES = profile.scenes.map((key, i) => {
  const { enter, after, component } = ALL[key];
  const keyed: React.FC = () => createElement(SceneKey.Provider, { value: key }, createElement(component), createElement(Watermark));
  return { id: `${String(i + 1).padStart(2, "0")}-${key}`, bars: profile.bars[key], component: keyed, enter: i === 0 || (after && follows(after, key)) ? undefined : enter };
});
