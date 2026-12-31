import assert from "node:assert/strict";
import {
  Attempt,
  board,
  guide,
  trials,
  trialBoard,
  petals,
  matches,
} from "./src/quest-model.js";
import {
  finalCornersDone,
  daisyDone,
  whiteCrossDone,
} from "./src/engine/conditions.js";
for (const [i, moves] of trials.entries()) {
  const run = new Attempt(trialBoard(i));
  for (const token of moves) {
    assert(!finalCornersDone(run.cube));
    const before = run.cube;
    run.move(token);
    run.undo();
    assert.equal(run.cube, before);
    run.move(token);
  }
  assert(finalCornersDone(run.cube));
  run.reset();
  assert.equal(run.cube.key, trialBoard(i).key);
}
for (let seed = 0; seed < 300; seed++) {
  let c = board(seed);
  for (const cross of [false, true]) {
    const goal = cross ? whiteCrossDone : daisyDone;
    let steps = 0;
    while (!goal(c)) {
      assert(++steps < 45, "hint stalled at " + seed);
      const a = guide(c, cross)[0];
      const score = cross ? matches : petals;
      const next = c.turn(a.token);
      assert(score(next) >= score(c));
      c = next;
    }
  }
  assert(!whiteCrossDone(c.turn("D")));
  assert(whiteCrossDone(c.turn("D").turn("D'")));
}
console.log("Three trials and 300 two-stage challenges passed");
