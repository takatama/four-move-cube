import { mixTurns } from "./src/foley.js";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import clips from "./src/audio.json" with { type: "json" };
import { timeline } from "./src/timeline.js";
const rows = timeline(clips);
const offset = (t) => Math.round(t * 24000) * 2;
const pcm = Buffer.alloc(offset(rows.at(-1).end));
const speech = rows.flatMap((s) => {
  const middle = s.start + s.asideAt;
  return s.aside
    ? [
        { ...s, end: middle },
        { start: middle, end: s.end, voice: s.aside.text, clip: s.aside },
      ]
    : [s];
});
const decode = (clip) =>
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    clip.url,
    "-ac",
    "1",
    "-ar",
    "24000",
    "-f",
    "s16le",
    "-",
  ]);
for (const scene of speech) {
  const audio = decode(scene.clip);
  if (audio.length > offset(scene.end - scene.start - 0.3))
    throw Error(scene.id);
  const cuts = [0, ...(scene.cueCuts || [])];
  const starts = scene.cueCuts
    ? [0.12, scene.notes[4].start - 0.5, scene.notes[5].start - 0.12]
    : [0.12];
  let end = 0;
  cuts.forEach((cut, i) => {
    const take = scene.cueTakes?.[i];
    const part = take
      ? decode(clips[take.id]).subarray(offset(take.from), offset(take.to))
      : audio.subarray(
          offset(cut),
          i + 1 < cuts.length ? offset(cuts[i + 1]) : undefined,
        );
    if (
      starts[i] < end ||
      starts[i] + part.length / 48000 > scene.end - scene.start
    )
      throw Error("Voice overlap " + scene.id);
    part.copy(pcm, offset(scene.start + starts[i]));
    end = starts[i] + part.length / 48000;
  });
}
mixTurns(pcm, rows);
const stamp = (t) =>
  new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ",");
writeFileSync(
  "lesson.srt",
  speech
    .map((s, i) =>
      [i + 1, stamp(s.start) + " --> " + stamp(s.end), s.voice, ""].join("\n"),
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
