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

import { projection } from "./src/quest-touch.js";
for (const [w, h] of [
  [320, 200],
  [580, 480],
  [330, 460],
]) {
  const { choose, hit, screen } = projection(w, h, 0.48, 0.48);
  const front = (x, y) => hit(...screen([x, y, 1.51]));
  for (const x of [-1, 0, 1]) {
    assert.equal(choose(front(x, 1), -50, 0, "daisy"), "U");
    assert.equal(choose(front(x, -1), 50, 0, "cross"), "Dw");
  }
  for (const y of [-1, 0, 1]) {
    assert.equal(choose(front(1, y), 0, -50, "daisy"), "R");
    assert.equal(choose(front(-1, y), 0, -50, "daisy"), "L'");
    assert.equal(choose(front(1, y), 0, -50, "cross"), "F2");
  }
  assert.equal(choose(hit(...screen([0, 1.51, 1])), 50, 0, "daisy"), "F");
  assert.equal(choose(hit(...screen([1.51, 0, 1])), 0, -50, "daisy"), "F'");
}
import { candidates, lift, crossMove } from "./src/quest-model.js";
for (let seed = 0; seed < 300; seed++) {
  let c = board(seed);
  for (let n = 0; !daisyDone(c); n++) {
    assert(n < 4);
    const options = candidates(c);
    const id = options[(seed + n) % options.length];
    for (let j = 0; candidates(c).includes(id); j++) {
      assert(j < 7);
      const { token } = lift(c, id);
      const next = c.turn(token);
      assert(petals(next) >= petals(c));
      c = next;
    }
  }
  for (let i = 0; !whiteCrossDone(c); i++) {
    assert(i < 20);
    c = c.turn(crossMove(c).token);
  }
}
console.log("Choice-dependent routes and aligned petals passed");
