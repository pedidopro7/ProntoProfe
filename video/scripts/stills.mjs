// Gera quadros de conferência: node scripts/stills.mjs <composição> <pasta> <segundos...>
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "path";
const [comp, out, ...secs] = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE ?? null;
const composition = await selectComposition({ serveUrl, id: comp, browserExecutable });
for (const s of secs) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(Number(s) * composition.fps));
  await renderStill({ serveUrl, composition, frame, output: path.join(out, `${comp}-${String(s).padStart(5, "0")}.jpg`), imageFormat: "jpeg", jpegQuality: 85, scale: 0.5, browserExecutable });
  console.log("ok", s);
}
