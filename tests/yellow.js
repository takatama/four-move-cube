// All legal edge states of the 4 upper positions and the FR work slot.
// Compensate odd edge permutations with two upper corners.
import assert from "node:assert/strict";
import { standard, validate } from "../src/board.js";
import { yellowPlan } from "../src/yellow-lessons.js";
import { planStep } from "../src/engine/solver.js";
import { Cube, stickerGeometry as geo } from "../src/engine/cube.js";
import {
  yellowAlignmentDone,
  yellowCrossDone,
} from "../src/engine/conditions.js";
const ids = ["UF", "UR", "UB", "UL", "FR"].map((p) =>
  geo.flatMap((s, i) => (s.position === p ? [i] : [])),
);
function* perms(xs) {
  if (!xs.length) yield [];
  for (const x of xs)
    for (const p of perms(xs.filter((y) => x !== y))) yield [x, ...p];
}
const slot = standard.home("FR");
let fourSolved = 0;
let count = 0,
  align = 0;
for (const p of perms([0, 1, 2, 3, 4])) {
  const odd =
    p.reduce((s, x, i) => s + p.slice(0, i).filter((y) => y > x).length, 0) % 2;
  for (let mask = 0; mask < 32; mask++) {
    if (mask.toString(2).split("1").length % 2 === 0) continue;
    const a = [...standard.key];
    ids.forEach((pair, i) =>
      pair.forEach(
        (dest, k) => (a[dest] = standard.key[ids[p[i]][k ^ ((mask >> i) & 1)]]),
      ),
    );
    if (odd) for (let i = 30; i < 33; i++) [a[i], a[i + 3]] = [a[i + 3], a[i]];
    const start = validate(Cube.fromKey(a.join("")));
    for (const yaw of ["", "y", "y'", "y2"]) {
      let c = start.apply(yaw);
      const quest = yellowPlan("yellowLive", c);
      assert.equal(quest.initial.key, c.key);
      const result = c.apply(quest.moves.map((m) => m.token));
      assert(yellowCrossDone(result, quest.work));
      if (!quest.moves.length) assert.equal(quest.phase, "won");
      if (p[4] === 4 && !(mask & 16)) fourSolved++;
      for (const action of planStep(c, "yellow-cross", slot)) {
        assert.equal(action.step, "yellow-cross");
        c = c.apply(action.operations.map((o) => o.token));
      }
      assert(yellowCrossDone(c, slot));
      // With all four slots solved the quest can reserve a different one.
      if (quest.work === slot) assert.equal(result.key, c.key);
      count++;
      if (p[4] === 4 && !mask && !yaw) {
        for (const action of planStep(c, "yellow-alignment", slot)) {
          assert.equal(action.step, "yellow-alignment");
          c = c.apply(action.operations.map((o) => o.token));
        }
        assert(yellowAlignmentDone(c, slot));
        align++;
      }
    }
  }
}
assert.equal(count, 7680);
assert.equal(align, 24);
assert.equal(fourSolved, 768);
console.log(
  "Yellow cross and quest",
  count,
  "including four completed slots",
  fourSolved,
  "alignment",
  align,
);
