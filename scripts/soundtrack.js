import { mixTurns } from "../src/foley.js";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import clips from "../src/audio.json" with { type: "json" };
import { timeline } from "../src/timeline.js";
const english = process.argv.includes("--en");
const voices = english
  ? JSON.parse(readFileSync("audio-en/manifest.json", "utf8"))
  : null;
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
            id: "goal" + s.step,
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
          {
            id: s.extra,
            start: middle,
            end: s.end,
            voice: s.aside.text,
            clip: s.aside,
          },
        ]
      : [main]),
  ];
});
const decode = (clip, tempo) =>
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    clip.url,
    ...(tempo > 1 ? ["-af", "atempo=" + tempo] : []),
    "-ac",
    "1",
    "-ar",
    "24000",
    "-f",
    "s16le",
    "-",
  ]);
for (const scene of speech) {
  const takes = english
    ? [{ at: 0.12, clip: voices[scene.id] }]
    : scene.parts || [{ at: 0.12, clip: scene.clip }];
  let end = 0;
  for (const { clip, at } of takes) {
    const part = decode(
      clip,
      english ? clip.duration / (scene.end - scene.start - at - 0.08) : 1,
    );
    if (at < end || at + part.length / 48000 > scene.end - scene.start)
      throw Error("Voice overlap " + scene.id + " " + at + " " + end);
    part.copy(pcm, offset(scene.start + at));
    end = at + part.length / 48000;
  }
}
mixTurns(pcm, rows);
const stamp = (t) =>
  new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ",");
if (!english)
  writeFileSync(
    "lesson.srt",
    speech
      .map((s, i) =>
        [i + 1, stamp(s.start) + " --> " + stamp(s.end), s.voice, ""].join(
          "\n",
        ),
      )
      .join("\n"),
  );
const fx = Buffer.alloc(pcm.length);
mixTurns(fx, rows);
for (const [filename, data] of english
  ? [["lesson.en.mp3", pcm]]
  : [
      ["lesson.mp3", pcm],
      ["lesson.fx.mp3", fx],
    ]) {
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
      filename,
    ],
    { input: data },
  );
}
console.log(rows.length, rows.at(-1).end);
