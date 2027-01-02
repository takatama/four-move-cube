import { IS } from "../src/engine/cube.js";
import { names } from "../src/board.js";
import assert from "node:assert/strict";
import {
  entry,
  example,
  endgame,
  matchFaces,
  confirmSearch,
  wrongYellowCorner,
} from "../src/endgame.js";
import { solve } from "../src/engine/solver.js";
import { board } from "../src/quest-model.js";
import { finalCornersDone, STEPS } from "../src/engine/conditions.js";
import { promptFor } from "../src/endgame-copy.js";
import { slotProgress } from "../src/slot-progress.js";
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
    const cards = endgame(c, n);
    for (const [index, a] of cards.entries()) {
      assert.notEqual(a.kind, "reset");
      assert.equal(a.before.key, c.key);
      const p = promptFor(a, (x) => x, names);
      if (p.options) assert(p.options[p.correct]);
      if (a.kind === "pattern") {
        const [f, g] = matchFaces(c);
        assert.equal(["BF", "LR"].includes([f, g].sort().join("")), a.opposite);
        covered.add("pattern" + a.opposite);
        if (a.opposite) {
          const swap = cards[index + 1];
          assert.equal(swap.kind, "swap");
          assert.deepEqual(swap.tokens, [...IS, "U", ...IS]);
          assert.equal(swap.before.key, a.after.key);
          const adjacent = cards
            .slice(index + 2)
            .find((card) => card.kind === "pattern");
          assert(adjacent && !adjacent.opposite);
          if (cards[index - 1]?.kind === "match")
            covered.add("opposite-after-match");
        }
      }
      if (a.kind === "swap" && !a.opposite) {
        const pair = cards[index - 1].focus;
        assert(pair.includes(a.before.piece("UB")));
        assert(pair.includes(a.before.piece("UL")));
      }
      if (a.tracked) {
        const place = cards.slice(index).find((card) => card.kind === "place");
        assert.deepEqual(
          a.tracked,
          ["UFR", "DF", "DR"].map((p) => place.before.piece(p)),
        );
        assert(
          a.tracked.every((id) => a.before.locate(id) && a.after.locate(id)),
        );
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
assert.equal(covered.size, 10);
for (const n of [6, 7, 8]) assert.equal(entry(example(n)), n);
console.log(
  "300 endgames, both edge patterns, all five corner counts and diagonal setups passed",
);

const oppositeStart = example(6, true);
const original = endgame(oppositeStart, 6);
const index = original.findIndex((a) => a.kind === "match");
const alternative = original[index].after.turn("U2");
const search = { c: oppositeStart, cards: original, index };
assert(confirmSearch(search, alternative));
assert.equal(search.cards[index + 1].before.key, alternative.key);
assert(
  STEPS[4].end(search.cards.at(-1).after, slotProgress(oppositeStart).work),
);
const place = endgame(example(7), 7).find((a) => a.kind === "place");
assert(wrongYellowCorner(place, place.before.apply([...IS, ...IS])));
assert(!wrongYellowCorner(place, place.after));
assert.equal(place.after.apply(Array(6).fill(IS).flat()).key, place.after.key);
const diagonal = endgame(example(8, true), 8);
assert(diagonal.some((a) => a.fromTop && a.color === "W"));
for (const a of diagonal.filter((a) => a.common?.length)) {
  const prompt = promptFor(a, (ja, en) => en, {
    [a.before.center(a.common[0])]: "target",
  });
  assert(!prompt.message.includes("target"));
  assert(prompt.hint.includes("target"));
}
