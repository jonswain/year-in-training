import { Config } from "@remotion/cli/config";
// @ts-ignore plain JS, shared with render.mjs
import { withYearData } from "./year-data.mjs";
Config.setVideoImageFormat("png");
Config.setEntryPoint("src/index.ts");
Config.overrideWebpackConfig(withYearData);
