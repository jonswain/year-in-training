// Run through `uv run year-video render <name> [full | scenes...]` or `stills <name> [scenes...]`.
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia, renderStill } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { outDir as out, withYearData } from "./year-data.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const stillsOnly = args[0] === "stills";
const want = stillsOnly ? args.slice(1) : args;

const serveUrl = await bundle({ entryPoint: path.join(here, "src", "index.ts"), webpackOverride: withYearData });
const comps = await getCompositions(serveUrl);
// "04-distance" and "distance" both work
const named = (id, w) => id === w || id.replace(/^\d+-/, "") === w;
const unknown = want.filter((w) => !comps.some((c) => named(c.id, w)));
if (unknown.length) {
  console.error(`No such scene: ${unknown.join(", ")}. Choose from ${comps.map((c) => c.id).join(", ")}`);
  process.exit(1);
}
for (const d of stillsOnly ? ["stills"] : ["clips", "gifs", "stills"]) mkdirSync(path.join(out, d), { recursive: true });

const mp4 = { codec: "h264", crf: 16, imageFormat: "png", pixelFormat: "yuv420p", colorSpace: "bt709", muted: true };
for (const composition of comps.filter((c) => !want.length || want.some((w) => named(c.id, w)))) {
  const { id, durationInFrames } = composition;
  if (id === "full") {
    if (stillsOnly) continue;
    await renderMedia({ composition, serveUrl, ...mp4, outputLocation: path.join(out, "full.mp4") });
  } else {
    if (!stillsOnly) {
      await renderMedia({ composition, serveUrl, ...mp4, outputLocation: path.join(out, "clips", `${id}.mp4`) });
      await renderMedia({ composition, serveUrl, codec: "gif", scale: 0.5, everyNthFrame: 2, numberOfGifLoops: null, outputLocation: path.join(out, "gifs", `${id}.gif`) });
    }
    // just before the fade some scenes do ahead of a morph
    await renderStill({ composition, serveUrl, frame: durationInFrames - 20, output: path.join(out, "stills", `${id}.png`) });
  }
  console.log(`${stillsOnly ? "drew" : "rendered"} ${id}`);
}
console.log(`Done: ${out}`);
