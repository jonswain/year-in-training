// The data file and output folder come from the year-video command, through YEAR_DATA and YEAR_OUT.
import { existsSync } from "node:fs";
import path from "node:path";

const here = process.cwd(); // always run from video/; import.meta isn't available when Remotion loads its config
const file = process.env.YEAR_DATA;
if (!file || !existsSync(file)) throw new Error("Run this through: uv run year-video render <name>");
export const outDir = process.env.YEAR_OUT;
const own = path.join(path.dirname(file), "scenes");

/** Points "year-data" at that person's file and "own-scenes" at their extra scenes, which import from "@video/...". */
export const withYearData = (config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    modules: [path.join(here, "node_modules"), "node_modules"],
    alias: { ...config.resolve?.alias, "year-data$": file, "own-scenes": existsSync(own) ? own : path.join(here, "src", "no-scenes"), "@video": path.join(here, "src") },
  },
});
