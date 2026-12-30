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
    const start = s.start + s.notes[i].start;
    assert.equal(b.scene, s.id);
    assert.equal(frame(s, start + 0.01).b.before.key, b.before.key);
    assert.equal(frame(s, start + s.notes[i].length * 0.99).t, 1);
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
const events = rows.flatMap((s) => s.events);
assert.equal(events.filter((e) => e.kind === "win").length, 7);
assert.deepEqual(
  events.filter((e) => e.kind === "slot").map((e) => e.count),
  [1, 2, 3],
);
const notes = rows.flatMap((s) =>
  s.notes.map((n, i) => ({ ...n, at: s.start + n.start, b: s.moves[i] })),
);
assert.deepEqual(
  notes.filter((n) => n.count).map((n) => n.b.j + 1),
  [1, 2, 3, 4, 1, 2, 3, 4],
);
assert.deepEqual(
  notes.filter((n) => n.column).map((n) => n.column.kind),
  ["insert", "pair", "yellow"],
);
assert.deepEqual(
  notes.filter((n) => n.exchange != null).map((n) => n.exchange),
  Array.from({ length: 18 }, (_, i) => i % 9),
);
for (const [i, n] of notes.entries()) {
  if (n.exchange === 4 || n.exchange === 5)
    assert(n.at - notes[i - 1].at - notes[i - 1].length > 0.47);
}
for (const s of rows) {
  if (s.extra === "cross")
    assert(frame(s, s.start + s.asideAt + 1.3).pitch < -1);
  else if (s.aside) {
    assert(s.asideAt > s.notes.at(-1).land);
    assert.equal(frame(s, s.start + s.asideAt + 0.01).column.kind, s.extra);
  }
  if (s.step === 6) assert.equal(frame(s, (s.start + s.end) / 2).pitch, 0.47);
}
const hits = (id) => {
  const s = rows.find((s) => s.id === id);
  return frame(s, s.end - 0.1)
    .check.filter((x) => x.matched)
    .map((x) => x.face);
};
assert.deepEqual(hits("56"), ["F", "B"]);
assert.deepEqual(hits("61"), ["F", "L"]);
assert.equal(hits("64").length, 4);
const setup = rows.find((s) => s.notes[0]?.follow);
assert.deepEqual(
  frame(setup, setup.end - 0.1)
    .check.filter((x) => setup.notes[0].follow.includes(x.edge))
    .map((x) => x.face),
  ["B", "L"],
);
