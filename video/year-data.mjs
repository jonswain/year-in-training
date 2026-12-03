// The data file and output folder come from the year-video command, through YEAR_DATA and YEAR_OUT.
import { existsSync } from "node:fs";

const file = process.env.YEAR_DATA;
if (!file || !existsSync(file)) throw new Error("Run this through: uv run year-video render <name>");
export const outDir = process.env.YEAR_OUT;
/** Makes `import "year-data"` load that person's file. */
export const withYearData = (config) => ({ ...config, resolve: { ...config.resolve, alias: { ...config.resolve?.alias, "year-data$": file } } });
