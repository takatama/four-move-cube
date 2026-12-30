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
  const main = { ...s, start: s.start + s.prefix };
  return [
    ...(s.intro
      ? [
          {
            start: s.start,
            end: main.start,
            clip: s.intro,
            voice: s.intro.text,
          },
        ]
      : []),
    ...(s.aside
      ? [
          { ...main, end: middle },
          { start: middle, end: s.end, voice: s.aside.text, clip: s.aside },
        ]
      : [main]),
  ];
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
  const takes = scene.parts || [{ at: 0.12, clip: scene.clip }];
  let end = 0;
  for (const { clip, at } of takes) {
    const part = decode(clip);
    if (at < end || at + part.length / 48000 > scene.end - scene.start)
      throw Error("Voice overlap " + scene.id + " " + at + " " + end);
    part.copy(pcm, offset(scene.start + at));
    end = at + part.length / 48000;
  }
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
