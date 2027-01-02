import { writeFileSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { timeline } from "../src/timeline.js";
import { titles } from "../src/lesson.js";
import clips from "../src/audio.json" with { type: "json" };
const scenes = timeline(clips);
const starts = titles.map((_, i) => scenes.find((s) => s.step === i + 1).start);
starts.push(scenes.at(-1).end);
const metadata = [
  ";FFMETADATA1",
  "title=４手メソッド ｜ Four Moves at a Time",
  "artist=高玉 広和",
  "comment=解法原典 MirIS by Conrad Rider　音声 Gemini TTS",
];
titles.forEach((title, i) =>
  metadata.push(
    "[CHAPTER]",
    "TIMEBASE=1/1000",
    "START=" + Math.round(starts[i] * 1000),
    "END=" + Math.round(starts[i + 1] * 1000),
    "title=" + (i + 1) + "　" + title,
  ),
);
writeFileSync("dist/chapters.txt", metadata.join("\n") + "\n");
const file = "dist/four-move-cube.mp4";
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-i",
  file,
  "-i",
  "dist/chapters.txt",
  "-map",
  "0:v",
  "-map",
  "0:a",
  "-map_metadata",
  "1",
  "-map_chapters",
  "1",
  "-c",
  "copy",
  "-movflags",
  "+faststart",
  "-y",
  "dist/chaptered.mp4",
]);
renameSync("dist/chaptered.mp4", file);
