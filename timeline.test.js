import { strict as assert } from "node:assert";
import { timeline, frame, cue } from "./src/timeline.js";
import clips from "./src/audio.json" with { type: "json" };
import { existsSync } from "node:fs";
const rows = timeline(clips);
const moves = rows.flatMap((s) => s.moves);
assert.equal(rows.length, 91);
assert.equal(moves.length, 171);
assert.deepEqual([...new Set(rows.map((s) => s.step))], [1, 2, 3, 4, 5, 6, 7]);
assert.throws(
  () => timeline({ ...clips, 1: { ...clips[1], text: "古い台本" } }),
  /再生成/,
);
assert.throws(() => timeline({ ...clips, 1: undefined }), /再生成/);
for (const s of rows) {
  assert(existsSync(s.clip.url));
  assert.equal(s.start, rows[s.index - 1]?.end ?? 0);
  assert(s.end - s.start >= s.clip.duration + 0.3);
  assert(s.title && s.voice && !/\b[URFDLB][2']?\b/.test(s.voice));
  assert(s.voice.match(/.{1,19}[、。！？]?/gu).length <= 3);
  const first = frame(s, s.start);
  assert.equal(
    first.b.before.key,
    (moves[s.at]?.before || moves.at(-1).after).key,
  );
  assert(cue(s, first.b));
  for (const [i, b] of s.moves.entries()) {
    const start = s.start + s.lead + i * s.tick;
    assert.equal(b.scene, s.id);
    assert.equal(frame(s, start + 0.01).b.before.key, b.before.key);
    assert.equal(frame(s, start + s.tick * 0.99).t, 1);
  }
}
const blocked = rows.find((s) => s.id === "7");
assert.match(cue(blocked, frame(blocked, blocked.start).b), /^×/);
assert.equal(rows.at(-1).still.before.key, moves.at(-1).after.key);
console.log("91 timed scenes, narration, previews and seek states verified");
// Every scene boundary must carry the exact same camera pose.
for (const [i, row] of rows.entries()) {
  const a = frame(row, row.start);
  assert.equal(a.yaw, 0.5);
  if (!i) continue;
  const b = frame(rows[i - 1], row.start);
  assert.equal(a.yaw, b.yaw);
  assert(Math.abs(a.pitch - b.pitch) < 1e-8, row.id);
}
