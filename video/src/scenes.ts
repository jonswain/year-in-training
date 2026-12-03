import type React from "react";
import type { Enter } from "./components/sweep";
import { follows, HUE, profile } from "./theme";
import { BestTimes, Longest } from "./scenes/Boards";
import { BigDay } from "./scenes/BigDay";
import { BigWeek } from "./scenes/BigWeek";
import { Distance } from "./scenes/Distance";
import { FavouriteSport } from "./scenes/FavouriteSport";
import { FavouriteTime } from "./scenes/FavouriteTime";
import { Finale } from "./scenes/Finale";
import { HighestPoint } from "./scenes/HighestPoint";
import { HomeTurf } from "./scenes/HomeTurf";
import { Months } from "./scenes/Months";
import { Places } from "./scenes/Places";
import { Races } from "./scenes/Races";
import { Streak } from "./scenes/Streak";
import { Switch } from "./scenes/Switch";
import { Title } from "./scenes/Title";
import { TotalTime } from "./scenes/TotalTime";
import { Vertical } from "./scenes/Vertical";
import { YearOverview } from "./scenes/YearOverview";

type Scene = { bars: number; component: React.FC; enter: Enter; after?: string };
/** Every scene. One bar is 2 s. `enter` is the transition in. Straight after the scene named in `after`, there is none: the dots carry over the cut. */
const ALL: Record<string, Scene> = {
  title: { bars: 3, component: Title, enter: { color: HUE.blue, kind: "circle" } },
  year: { bars: 4, component: YearOverview, enter: { color: HUE.blue, kind: "right" }, after: "title" },
  time: { bars: 3, component: TotalTime, enter: { color: HUE.orange, kind: "right" } },
  distance: { bars: 4, component: Distance, enter: { color: HUE.blue, kind: "circle" } },
  places: { bars: 4, component: Places, enter: { color: HUE.green, kind: "up" } },
  sport: { bars: 4, component: FavouriteSport, enter: { color: HUE.gold, kind: "left" } },
  streak: { bars: 3, component: Streak, enter: { color: HUE.blue, kind: "up" }, after: "sport" },
  "favourite-time": { bars: 3, component: FavouriteTime, enter: { color: HUE.magenta, kind: "left" }, after: "streak" },
  vertical: { bars: 4, component: Vertical, enter: { color: HUE.blue, kind: "up" } },
  highest: { bars: 3, component: HighestPoint, enter: { color: HUE.green, kind: "up" } },
  months: { bars: 4, component: Months, enter: { color: HUE.orange, kind: "right" } },
  "biggest-week": { bars: 3, component: BigWeek, enter: { color: HUE.gold, kind: "left" } },
  "biggest-day": { bars: 3, component: BigDay, enter: { color: HUE.gold, kind: "circle" } },
  "home-turf": { bars: 3, component: HomeTurf, enter: { color: HUE.blue, kind: "right" } },
  best: { bars: 4, component: BestTimes, enter: { color: HUE.orange, kind: "left" } },
  races: { bars: 4, component: Races, enter: { color: HUE.gold, kind: "up" } },
  switch: { bars: 4, component: Switch, enter: { color: HUE.magenta, kind: "right" } },
  longest: { bars: 4, component: Longest, enter: { color: HUE.green, kind: "right" } },
  finale: { bars: 4, component: Finale, enter: { color: HUE.blue, kind: "circle" } },
};

/** This person's running order, numbered for file names. */
export const SCENES = profile.scenes.map((key, i) => {
  const { enter, after, ...scene } = ALL[key];
  return { id: `${String(i + 1).padStart(2, "0")}-${key}`, ...scene, enter: i === 0 || (after && follows(after, key)) ? undefined : enter };
});
