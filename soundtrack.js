import { mixTurns } from "./src/foley.js";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import clips from "./src/audio.json" with { type: "json" };
import { timeline } from "./src/timeline.js";
const rows = timeline(clips);
const offset = (t) => Math.round(t * 24000) * 2;
const pcm = Buffer.alloc(offset(rows.at(-1).end));
for (const scene of rows) {
  const audio = execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    scene.clip.url,
    "-ac",
    "1",
    "-ar",
    "24000",
    "-f",
    "s16le",
    "-",
  ]);
  if (audio.length > offset(scene.end - scene.start - 0.3))
    throw Error(scene.id);
  audio.copy(pcm, offset(scene.start + 0.12));
}
mixTurns(pcm, rows);
const stamp = (t) =>
  new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ",");
writeFileSync(
  "lesson.srt",
  rows
    .map((s) =>
      [s.index + 1, stamp(s.start) + " --> " + stamp(s.end), s.voice, ""].join(
        "\n",
      ),
    )
    .join("\n"),
);
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-f",
    "s16le",
    "-ar",
    "24000",
    "-ac",
    "1",
    "-i",
    "-",
    "-b:a",
    "96k",
    "-y",
    "lesson.mp3",
  ],
  { input: pcm },
);
console.log(rows.length, rows.at(-1).end);
