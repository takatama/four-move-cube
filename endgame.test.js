import { names } from "./src/board.js";
import assert from "node:assert/strict";
import { entry, example, endgame, matchFaces } from "./src/endgame.js";
import { solve } from "./src/engine/solver.js";
import { board } from "./src/quest-model.js";
import { finalCornersDone, STEPS } from "./src/engine/conditions.js";
import { promptFor } from "./src/endgame-copy.js";
import { slotProgress } from "./src/slot-progress.js";
let covered = new Set();
for (let i = 0; i < 300; i++) {
  const start = board(i);
  const h = solve(start).history;
  const j = h.findIndex((a) =>
    STEPS.slice(4).some((step) => step.id === a.step),
  );
  if (j < 0) continue;
  let c = start.apply(
    h.slice(0, j).flatMap((a) => a.operations.map((o) => o.token)),
  );
  assert(entry(c) >= 6);
  for (const n of [6, 7, 8]) {
    const work = slotProgress(c).work;
    for (const a of endgame(c, n)) {
      assert.equal(a.before.key, c.key);
      const p = promptFor(a, (x) => x, names);
      if (p.options) assert(p.options[p.correct]);
      if (a.kind === "pattern") {
        const [f, g] = matchFaces(c);
        assert.equal(["BF", "LR"].includes([f, g].sort().join("")), a.opposite);
        covered.add("pattern" + a.opposite);
      }
      if (a.kind === "find") {
        assert.equal(a.focus.length, 2);
        for (const f of a.common)
          assert(a.focus.every((id) => c.locate(id).includes(f)));
        covered.add(a.common.length ? "shared" : "diagonal");
      }
      if (a.kind === "place" || a.kind === "twist") {
        assert.equal(
          a.sets,
          a.kind === "place"
            ? { F: 1, U: 3, R: 5 }[a.face]
            : { F: 2, R: 4 }[a.face],
        );
        covered.add(a.kind + a.sets);
      }
      c = c.apply(a.tokens);
      assert.equal(a.after.key, c.key);
    }
    assert(STEPS[n - 2].end(c, work));
  }
  assert(finalCornersDone(c));
}
assert.equal(covered.size, 9);
for (const n of [6, 7, 8]) assert.equal(entry(example(n)), n);
console.log(
  "300 endgames, both edge patterns, all five corner counts and diagonal setups passed",
);
