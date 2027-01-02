import assert from "node:assert/strict";
import { Cube } from "../src/engine/cube.js";
import { standard, validate } from "../src/board.js";
import { compile, lint } from "../src/lesson.js";
import { scramble } from "../src/engine/scramble.js";
import { solve } from "../src/engine/solver.js";
import { turn } from "./oracle.js";
const check = (c) => {
  let snap = c.snapshot();
  const beats = compile(c);
  for (const b of beats) {
    snap = turn(snap, b.token);
    assert.deepEqual(snap, b.after.snapshot());
  }
  for (const [face, parts] of Object.entries(snap))
    assert(Object.values(parts).every((k) => k === parts[face]));
  return beats;
};
const keys = new Set();
for (let seed = 0; seed < 240; seed++) {
  const c = validate(standard.apply(scramble({ seed }).moves));
  keys.add(c.key);
  check(c);
}
assert.equal(keys.size, 240);
const poses = new Map();
for (const tip of ["", "x", "x'", "x2", "z", "z'"])
  for (const yaw of ["", "y", "y'", "y2"]) {
    const c = new Cube().apply("U F2 y' F2 y' F2 y' F2 " + tip + " " + yaw);
    poses.set(c.key, c);
    check(c);
  }
assert.equal(poses.size, 24);
const c = standard.apply("R U F");
assert.deepEqual(compile(standard), []);
for (const swaps of [
  [[6, 7]],
  [
    [6, 8],
    [7, 9],
  ],
  [
    [30, 31],
    [31, 32],
  ],
  [[30, 31]],
]) {
  const a = [...standard.key];
  for (const [x, y] of swaps) [a[x], a[y]] = [a[y], a[x]];
  assert.throws(() => validate(Cube.fromKey(a.join(""))));
}
for (const field of ["caption", "lock", "after", "focus", "hand"]) {
  const b = compile(c);
  const t = b.find((x) => !x.hand && !x.token.startsWith("D"));
  t[field] = {
    caption: "６面完成",
    lock: true,
    after: c,
    focus: ["YY"],
    hand: "左",
  }[field];
  assert.throws(() => lint(c, b), field);
}
const result = solve(c);
result.history
  .find((a) => a.rule.startsWith("exchange-") || a.rule.startsWith("insert-"))
  .operations.at(-1).token = "D";
assert.throws(() => compile(c, result));
console.log(
  "240 scrambles and 24 orientations independently replayed, invalid boards and lesson mutations rejected",
);
