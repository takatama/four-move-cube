import { strict as assert } from "node:assert";
import { timeline, frame, cue } from "../src/timeline.js";
import clips from "../src/audio.json" with { type: "json" };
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
  for (const c of s.parts?.map((x) => x.clip) || [s.clip])
    assert(existsSync(c.url));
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
  assert(a.yaw >= 0 && a.yaw <= 0.5);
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

import { mirror } from "../src/engine/mirror.js";
import { IS, MIRIS } from "../src/engine/cube.js";
const previews = rows.filter((s) => s.intro);
assert.equal(previews.length, 7);
for (const s of previews) {
  const introduction = frame(s, s.start + 0.15);
  assert.equal(introduction.voice, s.intro.text);
  assert.equal(
    introduction.exhibit.cube.key,
    moves.findLast((b) => b.step === s.step - 1).after.key,
  );
  assert.equal(frame(s, s.start + s.prefix + 0.01).exhibit, null);
  assert(s.notes.every((n) => n.start >= s.prefix));
}
for (const s of rows.filter((s) => s.demos)) {
  const [left, right] = s.demos;
  assert.deepEqual(
    left.map((b) => b.token),
    MIRIS,
  );
  assert.deepEqual(
    right.map((b) => b.token),
    IS,
  );
  for (let j = 0; j < 4; j++) {
    assert.equal(mirror(left[j].before).key, right[j].before.key);
    assert.equal(mirror(left[j].after).key, right[j].after.key);
    assert.equal(
      frame(s, s.start + s.asideAt + 1.45 + (j + 0.5) * s.demoTick).demo.index,
      j,
    );
  }
  for (const row of s.demos) {
    const end = row[3].after;
    const pos = end.locate(row[0].focus[0]);
    if (s.extra === "yellow") assert.equal(end.sticker("UB", "U"), "Y");
    else if (s.extra === "insert") assert.equal(end.sticker(pos, "D"), "W");
    else assert(pos.startsWith("U") && end.locate(row[0].focus[1]) === "UF");
  }
  assert.equal(frame(s, s.end - 0.01).b.before.key, s.moves.at(-1).after.key);
}
const top = frame(setup, setup.start + setup.lead + 0.5);
assert.equal(top.pitch, Math.PI / 2);
assert.equal(top.yaw, 0);
assert.deepEqual(top.b.follow, ["R", "B"]);
console.log(
  "Seven verified goals, three mirrored demonstrations and overhead tracking passed",
);

// Both members of the pair must stay lit through all four turns and the pause.
import { attention, leftHand } from "../src/direction.js";
for (const s of rows) {
  for (const offset of [0, s.prefix + 0.1, s.lead + 0.1]) {
    const { b } = frame(s, s.start + offset);
    if (b.showPath) assert.equal(b.preview.blocked, true);
  }
  if (!s.pairLanding) continue;
  const end = s.notes.at(-1).land;
  assert(s.asideAt - end >= 1.3);
  const landed = frame(s, s.start + end + 0.72);
  assert(landed.pitch > 0.6);
  if (leftHand(s.moves[0])) assert(landed.yaw < 0);
  else assert.equal(landed.yaw, 0.5);
  for (const note of s.notes) {
    const moving = frame(s, s.start + note.start + 0.5 * note.length);
    assert.equal(moving.yaw, landed.yaw);
    assert.deepEqual(
      new Set(attention(moving.b).ids),
      new Set(attention(landed.b).ids),
    );
    assert.equal(attention(moving.b).ids.length, 2);
  }
}
