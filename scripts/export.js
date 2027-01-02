import { chromium } from "playwright-core";
import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { timeline } from "../src/timeline.js";
import clips from "../src/audio.json" with { type: "json" };
const bundle = await build({
  entryPoints: ["src/render.js"],
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const fps = 24,
  seconds = timeline(clips).at(-1).end,
  n = Math.ceil(fps * seconds);
const files = [];
mkdirSync("dist/frames", { recursive: true });
try {
  const p = await browser.newPage();
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  for (let i = 0; i < n; i += 48) {
    const images = await p.evaluate(
      (args) => window.framesAt(...args),
      [i, Math.min(n, i + 48), fps],
    );
    for (const [j, data] of images) {
      writeFileSync("dist/frames/" + j + ".jpg", Buffer.from(data, "base64"));
      files.push(j);
    }
  }
} finally {
  await browser.close();
}
writeFileSync(
  "dist/frames/list.txt",
  files
    .map(
      (j, i) =>
        "file '" +
        j +
        ".jpg'\noption framerate " +
        fps +
        "\nduration " +
        ((files[i + 1] ?? n) - j) / fps +
        "\n",
    )
    .join("") +
    "file '" +
    files.at(-1) +
    ".jpg'\noption framerate " +
    fps +
    "\n",
);
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  "dist/frames/list.txt",
  "-i",
  "lesson.mp3",
  "-vf",
  "fps=24,format=yuv420p",
  "-c:v",
  "libx264",
  "-threads",
  "2",
  "-preset",
  "veryfast",
  "-crf",
  "18",
  "-c:a",
  "aac",
  "-b:a",
  "96k",
  "-movflags",
  "+faststart",
  "-shortest",
  "-y",
  "dist/four-move-cube.mp4",
]);
