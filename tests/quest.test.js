import { Cube, inverse, stickerGeometry } from "../src/engine/cube.js";
import assert from "node:assert/strict";
import {
  Attempt,
  board,
  guide,
  trials,
  trialBoard,
  petals,
  matches,
  needsCrossRecovery,
} from "../src/quest-model.js";
import {
  finalCornersDone,
  daisyDone,
  whiteCrossDone,
  D_EDGES,
  U_EDGES,
  isPetal,
} from "../src/engine/conditions.js";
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

import { projection } from "../src/quest-touch.js";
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
  assert.equal(choose(hit(...screen([0, 1.51, 1])), 50, 0, "daisy"), "U'");
  assert.equal(choose(hit(...screen([1.51, 0, 1])), 0, -50, "daisy"), "R");
}
for (const { yaw, pitch, point, mode, swipe, token } of [
  {
    yaw: Math.PI,
    pitch: 0,
    point: [0, 1, -1.51],
    mode: "daisy",
    swipe: [50, 0],
    token: "U'",
  },
  {
    yaw: Math.PI,
    pitch: 0,
    point: [1, 0, -1.51],
    mode: "daisy",
    swipe: [0, -50],
    token: "R'",
  },
  {
    yaw: Math.PI,
    pitch: 0,
    point: [-1, 0, -1.51],
    mode: "explore",
    swipe: [0, -50],
    token: "L",
  },
  {
    yaw: Math.PI,
    pitch: 0,
    point: [0, -1, -1.51],
    mode: "explore",
    swipe: [50, 0],
    token: "D",
  },
  {
    yaw: 0,
    pitch: -Math.PI / 2,
    point: [0, -1.51, 1],
    mode: "explore",
    swipe: [50, 0],
    token: "F'",
  },
  {
    yaw: 0,
    pitch: -Math.PI / 2,
    point: [0, -1.51, -1],
    mode: "explore",
    swipe: [50, 0],
    token: "B",
  },
  {
    yaw: 0.48,
    pitch: 0.48,
    point: [1, 0, 1.51],
    mode: "recover",
    swipe: [0, -50],
    token: "R",
  },
]) {
  const cam = projection(320, 255, yaw, pitch);
  const p = cam.hit(...cam.screen(point));
  assert.equal(cam.choose(p, ...swipe, mode), token);
  assert(cam.score(p, token, ...swipe) > 0);
}
import { candidates, lift, crossMove } from "../src/quest-model.js";
for (let seed = 0; seed < 300; seed++) {
  let c = board(seed);
  for (let n = 0; !daisyDone(c); n++) {
    assert(n < 4);
    const options = candidates(c);
    const id = options[(seed + n) % options.length];
    for (let j = 0; candidates(c).includes(id); j++) {
      assert(j < 7);
      const { token } = lift(c, id);
      assert.match(token, /^[ULRy][2\x27]?$/);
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
const solvedCross = new Cube().turn("x2");
function checkRecovery(start, count) {
  assert.equal(matches(start), count);
  assert(needsCrossRecovery(start));
  const protectedEdges = D_EDGES.filter((p) => start.isSolved(p)).map((p) =>
    start.piece(p),
  );
  const protectedPetals = U_EDGES.filter((p) => isPetal(start, p)).map((p) =>
    start.piece(p),
  );
  const assertProtected = (c, recovering) => {
    assert(protectedEdges.every((id) => c.isSolved(c.locate(id))));
    if (recovering)
      assert(protectedPetals.every((id) => isPetal(c, c.locate(id))));
  };
  let c = start;
  for (const a of guide(start, true)) {
    c = c.turn(a.token);
    assertProtected(c, a.recover);
  }
  assert(whiteCrossDone(c));
  c = start;
  for (let i = 0; !whiteCrossDone(c); i++) {
    assert(i < 20);
    const a = crossMove(c);
    c = c.turn(a.token);
    assertProtected(c, a.recover);
  }
}
for (const token of ["F", "R'", "B", "L'"]) {
  const middle = solvedCross.turn(token);
  const loose = D_EDGES.find((p) => !middle.isSolved(p));
  assert(!/[UD]/.test(middle.locate(middle.home(loose))));
  checkRecovery(middle, 3);
}
// With three edges solved, the last white edge can be in its own bottom
// position with the wrong orientation. Also flip a yellow edge for parity.
const flipped = Cube.fromKey(
  [...solvedCross.key]
    .map((color, i, key) =>
      ["DF", "UB"].includes(stickerGeometry[i].position)
        ? key[
            stickerGeometry.findIndex(
              (s, j) => i !== j && s.position === stickerGeometry[i].position,
            )
          ]
        : color,
    )
    .join(""),
);
assert.equal(flipped.piece("DF"), flipped.home("DF"));
assert.notEqual(flipped.sticker("DF", "D"), "W");
assert.equal(matches(flipped), 3);
assert.deepEqual(guide(flipped, true), []);
assert.equal(crossMove(flipped), undefined);

const misplaced = solvedCross.apply(["F", "R", "F"]);
assert(
  D_EDGES.some(
    (p) =>
      misplaced.piece(p).includes("W") &&
      misplaced.piece(p) !== misplaced.home(p),
  ),
);
assert(petals(misplaced) > 0);
assert.match(guide(misplaced, true)[0].token, /^U/);
checkRecovery(misplaced, 2);
console.log("Choice-dependent routes and aligned petals passed");

import { workingGrip } from "../src/quest-model.js";

for (let seed = 0; seed < 300; seed++) {
  const r = new Attempt(board(seed));
  for (let i = 0; !daisyDone(r.cube); i++) {
    assert(i < 4);
    const ids = candidates(r.cube),
      id = ids[(seed + i) % ids.length];
    const token = workingGrip(r.cube, id),
      n = r.count;
    r.regrip(token);
    assert.equal(r.count, n);
    const p = r.cube.locate(id);
    assert(/[UD]/.test(p) ? /[LR]/.test(p) : p.includes("F"));
    if (!/[UD]/.test(p)) assert.equal(r.cube.sticker(p, "F"), "W");
    while (candidates(r.cube).includes(id)) r.move(lift(r.cube, id).token);
  }
  while (r.count) {
    const expected = r.cube.apply(inverse([r.tokens.at(-1)]));
    r.undo();
    assert.equal(expected.key, r.cube.key);
  }
  assert(
    ["", "y", "y2", "y'"].some((m) => r.initial.apply(m).key === r.cube.key),
  );
  r.reset();
  assert.equal(r.initial.key, r.cube.key);
}
console.log("Auto-grip and undo passed");
const leftSide = projection(350, 390, -0.48, 0.48);
assert.equal(leftSide.choose([-1.51, 0, 1], 0, -40, "daisy"), "L'");
assert.equal(leftSide.choose([-1.51, 0, 1], 0, 40, "daisy"), "L");

import { attention, lit } from "../src/direction.js";

// Preserve the flower on top, without turning the side of a completed
// petal into another tap target. Test both quest and movie focus policies.
const flower = new Cube().turn("x2").turn("F2");
for (const before of [
  flower,
  flower.turn("U"),
  flower.turn("y"),
  flower.turn("F2"),
]) {
  const ids = candidates(before);
  for (const props of [
    { progress: "daisy", focus: ids },
    { progress: "daisy", focus: ids.slice(0, 1) },
    { step: 0, focus: ids.slice(0, 1) },
  ]) {
    const beat = { before, ...props };
    const mode = attention(beat);
    assert.deepEqual(mode.ids, props.focus);
    for (const s of stickerGeometry) {
      const completed =
        s.face === "U" &&
        (s.position === "U" ||
          (s.position.length === 2 && before.sticker(s.position, "U") === "W"));
      assert.equal(
        lit(mode, beat, s),
        completed || props.focus.includes(before.piece(s.position)),
      );
    }
  }
}
console.log("Daisy center, completed petals and active edge lighting passed");

import {
  slotPlan,
  slotReferences,
  slotYaw,
  slotPitch,
  crossPieces,
  countSlots,
  lessons,
  setsLeft,
  rebaseYaw,
  rewindTo,
  actionLength,
} from "../src/slot-lessons.js";
const insert = slotPlan("insert"),
  pair = slotPlan("pair");
const replaySlot = (p, n = p.moves.length) =>
  p.initial.apply(p.moves.slice(0, n).map((m) => m.token));
assert.equal(replaySlot(pair, 5).key, insert.initial.key);
assert.equal(replaySlot(insert).key, replaySlot(pair).key);
assert.equal(countSlots(replaySlot(pair)), 1);
// Compare the projected centers of all 54 colored stickers across the silent change of front.
function projectedStickers(c, yaw) {
  const view = projection(375, 410, yaw, slotPitch);
  return stickerGeometry
    .map(({ point, normal, position, face }) => {
      const pixel = view.screen(
        point.map((v, i) => v * 1.02 + normal[i] * 0.49),
      );
      return [
        c.sticker(position, face),
        ...pixel.map((n) => Math.round(n * 1e6)),
      ].join("/");
    })
    .sort();
}
for (const name of ["pair", "corner", "mirror", "extract", "recap"]) {
  const drill = slotPlan(name);
  const i = drill.moves.findIndex((a) => a.sharedFrame);
  assert(i > 0);
  const { token } = drill.moves[i];
  const yaw = slotYaw(drill.moves[i - 1]);
  assert.deepEqual(
    projectedStickers(replaySlot(drill, i), yaw),
    projectedStickers(replaySlot(drill, i + 1), rebaseYaw(yaw, token)),
  );
}
const endPair = replaySlot(insert);
for (const id of ["BW", "GW", "OW", "RW", "B", "R", "BR", "BRW"])
  assert(slotReferences(endPair).includes(id));
assert(!slotReferences(pair.initial).includes("BRW"));
assert(slotReferences(replaySlot(pair, 2)).includes("RW"));
for (const [i, name] of ["insert", "pair", "corner", "extract"].entries()) {
  const drill = slotPlan(name);
  assert.equal(setsLeft(drill.moves), i + 1);
  assert.equal(replaySlot(drill).key, endPair.key);
  const back = rewindTo(endPair, name);
  assert.equal(back.turns, 4 * (i + 1));
  assert.equal(endPair.apply(back.tokens).key, drill.initial.key);
  if (i >= 2)
    assert.equal(
      replaySlot(drill, 4).key,
      slotPlan(i === 2 ? "pair" : "corner").initial.key,
    );
}
assert.equal(replaySlot(slotPlan("up")).key, pair.initial.key);
assert.equal(replaySlot(slotPlan("recap")).key, endPair.key);
for (const name of [
  "corner",
  "pair",
  "insert",
  "extract",
  "up",
  "edge",
  "mirror",
])
  for (const move of slotPlan(name).moves)
    assert.deepEqual([...move.focus].sort(), ["BR", "BRW"]);
const trapped = slotPlan("edge");
assert.equal(trapped.initial.locate("BR"), "LF");
assert.equal(replaySlot(trapped, 4).locate("BR"), "UB");
assert.equal(trapped.moves.length, 5);
assert.equal(trapped.moves[4].token, "U2");
assert(trapped.moves[4].setup);
assert.equal(setsLeft(trapped.moves), 1);
assert.equal(replaySlot(trapped).key, pair.initial.key);
assert.equal(replaySlot(trapped).sticker("UF", "F"), pair.initial.center("F"));
assert.deepEqual(lessons.slice(4, 9), [
  "recap",
  "insert",
  "pair",
  "corner",
  "mirror",
]);
assert(whiteCrossDone(replaySlot(trapped)));
for (const side of ["leftPractice", "rightPractice"]) {
  const drill = slotPlan(side);
  const focus = crossPieces(drill.initial);
  assert.equal(new Set(focus).size, 9);
  assert.equal(drill.moves.length, 4);
  for (let i = 0; i <= 4; i++) {
    const c = replaySlot(drill, i);
    assert.equal(whiteCrossDone(c), i !== 2 && i !== 3);
    for (const face of "DFRBL") assert(focus.includes(c.center(face)));
  }
}
for (const name of lessons.slice(0, -1))
  assert(whiteCrossDone(slotPlan(name).initial));
import { yellowPlan, yellowFocus } from "../src/yellow-lessons.js";
import {
  yellowCrossDone,
  threeSlotsDone,
  yellowEdges,
} from "../src/engine/conditions.js";
import { expandSets } from "../src/engine/four-sets.js";
assert.throws(() => expandSets(["U", "R", "U", "R"]));
const seenYellow = new Set();
function verifyYellow(c) {
  const { moves, work, initial } = yellowPlan("yellowLive", c);
  assert.equal(initial.key, c.key);
  assert.equal(
    yellowPlan("yellowGoal", c).initial.key,
    replaySlot({ initial, moves }).key,
  );
  for (const m of moves) {
    const before = c;
    seenYellow.add(m.rule);
    if (!m.setup && m.j === 0) {
      const left = m.side === "left",
        middle = left ? "LF" : "FR",
        edge = left ? "UL" : "UR";
      assert.equal(
        ruleFor(m),
        c.sticker(middle, "F") === "Y" ? "lift" : "feed",
      );
      assert.notEqual(c.sticker(edge, "U"), "Y");
      assert.equal(c.home(middle), m.id);
    }
    assert(yellowFocus(c, m).includes("Y"));
    c = c.turn(m.token);
    if (m.sharedFrame) {
      const yaw = m.side === "right" ? -0.58 : 0.58;
      assert.deepEqual(
        projectedStickers(before, yaw),
        projectedStickers(c, rebaseYaw(yaw, m.token)),
      );
    }
    if (m.j === 3) {
      assert(threeSlotsDone(c, work));
      assert.equal(yellowEdges(c).length, m.count + Number(m.lift));
      assert(
        m.protectedEdges.every((id) => yellowEdges(c).includes(c.locate(id))),
      );
    }
  }
  assert(yellowCrossDone(c, work));
}
for (let seed = 0; seed < 300; seed++) {
  let c = board(seed);
  for (const cross of [false, true])
    c = c.apply(guide(c, cross).map((a) => a.token));
  const p = slotPlan("challenge", c);
  for (const [i, m] of p.moves.entries()) {
    if (m.rule.startsWith("pair-") && m.j === 3) {
      assert(p.moves[i + 1].sharedFrame);
      assert(!p.moves[i + 2].setup && p.moves[i + 2].side !== m.side);
    }
  }
  for (let cursor = 0; cursor < p.moves.length;) {
    const size = actionLength(p.moves, cursor, false);
    assert.equal(actionLength(p.moves, cursor, true), 1);
    const group = p.moves.slice(cursor, cursor + size);
    if (size === 4)
      assert.deepEqual(
        group.map((m) => m.j),
        [0, 1, 2, 3],
      );
    else assert(group[0].setup);
    cursor += size;
  }
  for (const m of p.moves) {
    if (!m.setup && m.j === 0 && m.set === 1) {
      const key = ruleFor(m),
        left = m.side === "left";
      assert(key);
      const up = left ? "ULF" : "UFR",
        down = left ? "DLF" : "DFR";
      if (key === "extract") assert.equal(c.locate(m.focus[0]), down);
      else if (key === "edge")
        assert.equal(c.locate(m.focus[0]), left ? "LF" : "FR");
      else if (key !== "pair") {
        assert.equal(c.locate(m.focus[0]), up);
        assert.equal(c.sticker(up, key === "up" ? "U" : "F"), "W");
      }
    }
    if (!m.setup && m.j === 0 && m.rule.startsWith("pair-")) {
      assert.equal(c.locate(m.focus[0]), m.side === "left" ? "DLF" : "DFR");
      assert.equal(c.sticker("UF", "F"), c.center("F"));
    }
    c = c.turn(m.token);
    if (m.j === 3) assert(whiteCrossDone(c));
  }
  assert(countSlots(c) >= 3);
  verifyYellow(c);
}
assert.equal(seenYellow.size, 6);
console.log(
  "Yellow cross: 300 boards, all six feed rules, shared views and protected edges passed",
);
console.log("Backward chaining and 300 live white crosses passed");

import {
  checks,
  slotProgress,
  slotPage,
  slotAtPoint,
  nextCross,
  withFirstSlot,
  yellowExample,
} from "../src/slot-progress.js";
import { planSlot } from "../src/engine/solver.js";
import { workSlots, slotAt } from "../src/engine/conditions.js";
import { IS as rightSet } from "../src/engine/cube.js";
assert.deepEqual(
  checks.map((c) => slotProgress(c).count),
  [2, 3, 2, 4],
);
assert.deepEqual(
  checks.map((c) => slotProgress(c).ready),
  [false, true, false, true],
);
assert(
  checks[2].isSolved("DFR") &&
    !checks[2].isSolved("FR") &&
    checks[2].piece("FR") === "BR",
);
assert(!slotProgress(checks[3].turn("D")).ready);
assert.equal(slotPage("challenge", checks[3]).phase, "won");
assert(slotProgress(checks[3]).work);
assert.equal(slotPage("first", checks[3]).phase, "won");
assert.equal(yellowExample.sticker("FR", "F"), "Y");
assert.equal(
  yellowExample.apply(rightSet).locate(yellowExample.piece("FR")),
  "UB",
);
assert.equal(yellowExample.apply(rightSet).sticker("UB", "U"), "Y");
assert.equal(countSlots(slotPlan("goal").initial), 1);
let attempts = 0;
for (let seed = 0; seed < 300; seed++) {
  let c = board(seed);
  for (const cross of [false, true])
    c = c.apply(guide(c, cross).map((a) => a.token));
  const protectedIds = workSlots(c)
    .filter((s) => s.solved)
    .map((s) => s.id);
  for (const s of workSlots(c)) {
    if (s.solved) {
      assert.deepEqual(planSlot(c, s.id), []);
      continue;
    }
    assert.equal(slotAtPoint(c, [...s.corner].reverse().join("")).id, s.id);
    const route = slotPlan("first", c, s.id);
    const result = replaySlot(route);
    assert(whiteCrossDone(result) && slotAt(result, s.id).solved);
    assert(protectedIds.every((id) => slotAt(result, id).solved));
    assert.equal(slotPage("extend", result).initial.key, result.key);
    attempts++;
  }
}
const fresh = nextCross(checks[0]);
assert(whiteCrossDone(fresh) && countSlots(fresh) === 0);
assert(countSlots(withFirstSlot(fresh)) >= 1);
console.log(
  attempts,
  "selected slots, white cross protection, progress quiz and yellow example passed",
);

assert.equal(yellowPlan("yellowLive", checks[3]).phase, "won");
assert.throws(() => yellowPlan("yellowLive", checks[0]));
for (const kind of ["liftYellow", "makeSpace", "bringYellow"]) {
  const route = yellowPlan(kind);
  verifyYellow(route.initial);
  assert(yellowCrossDone(replaySlot(route), route.work));
}

// Check the actual sticker cues and outcomes of every side-by-side example.
import { validate } from "../src/board.js";
import {
  examplesFor,
  handRules,
  ruleFor,
  comparisonCue,
} from "../src/hand-rules.js";
import { MIRIS as leftSet } from "../src/engine/cube.js";
for (const key of Object.keys(handRules((a) => a))) {
  for (const { initial: c, side, tokens, focus } of examplesFor(key)) {
    const cue = comparisonCue(key, c, side);
    assert.equal(cue.center, c.center("F"));
    assert.equal(
      c.locate(cue.piece).includes(side === "left" ? "L" : "R"),
      true,
    );
    validate(c.center("F") === "B" ? c : c.turn("y'"));
    const left = side === "left",
      top = left ? "ULF" : "UFR",
      bottom = left ? "DLF" : "DFR",
      middle = left ? "LF" : "FR",
      edge = left ? "UL" : "UR";
    assert.deepEqual(
      tokens,
      Array(key === "up" ? 3 : 1)
        .fill(left ? leftSet : rightSet)
        .flat(),
    );
    const d = c.apply(tokens);
    assert(whiteCrossDone(c) && whiteCrossDone(d));
    if (["insert", "corner", "up"].includes(key)) {
      assert.equal(c.sticker(top, key === "up" ? "U" : "F"), "W");
      assert(d.isSolved(bottom));
      if (key === "insert") assert(d.isSolved(middle));
    } else if (key === "pair") {
      assert.equal(c.locate(focus[0]), bottom);
      assert.equal(c.sticker("UF", "F"), c.center("F"));
      assert.equal(d.locate(focus[0]), top);
      for (const f of ["U", "F"])
        assert.equal(d.sticker(top, f), d.sticker("UF", f));
    } else if (["extract", "edge"].includes(key)) {
      assert.equal(c.locate(focus[0]), key === "edge" ? middle : bottom);
      assert(d.locate(focus[0]).includes("U"));
    } else {
      assert.notEqual(c.sticker(edge, "U"), "Y");
      if (key === "lift") {
        assert.equal(c.sticker(middle, "F"), "Y");
        assert.equal(yellowEdges(d).length, yellowEdges(c).length + 1);
      } else {
        assert.equal(c.locate(focus[0]), edge);
        assert.equal(d.locate(focus[0]), middle);
        assert(d.piece(middle).includes("Y"));
      }
    }
  }
}
console.log("Eight hand decisions, left and right examples verified");

const { createEffects } = await import("../src/quest-effects.js");
const { Group, Mesh, MeshBasicMaterial, Scene } = await import("three");
const scene = new Scene();
const root = new Group();
scene.add(root);
const base = new MeshBasicMaterial();
const piece = new Mesh(undefined, base);
const sticker = new Mesh(undefined, base);
piece.add(sticker);
root.add(piece);
const pieces = new Map([["UF", { obj: piece }]]);
const effect = createEffects();
effect(scene, root, pieces, { spread: 1, ghost: 0.3, party: 0.5 });
const axle = root.children[1];
const paper = scene.children[1];
assert(axle.visible && paper.visible);
assert.equal(piece.visible, false);
assert.notEqual(piece.material, base);
effect(scene, root, pieces);
assert.equal(axle.visible, false);
assert.equal(paper.visible, false);
assert(piece.visible);
assert.equal(piece.material, base);
assert.equal(sticker.material, base);

const { draw: drawFallback } = await import("../src/fallback.js");
const shafts = [];
const context = {
  setTransform() {},
  clearRect() {},
  beginPath() {},
  moveTo() {},
  lineTo() {},
  quadraticCurveTo() {},
  closePath() {},
  fill() {},
  arc() {},
  createLinearGradient: () => ({ addColorStop() {} }),
  stroke() {
    if (this.strokeStyle === "#e4c391") shafts.push(this.globalAlpha);
  },
};
const canvas = {
  clientWidth: 320,
  clientHeight: 240,
  getContext: () => context,
};
globalThis.devicePixelRatio = 1;
for (const b of [{ spread: 1 }, { ghost: 0.31 }, {}]) {
  shafts.length = 0;
  drawFallback(canvas, { before: solvedCross, ...b }, 0.48, 0.48);
  assert.deepEqual(shafts, Array(b.spread || b.ghost ? 6 : 0).fill(1));
}
delete globalThis.devicePixelRatio;

const { playSnap, playShimmer, unlock } = await import("../src/sfx.js");
const buffers = [];
const played = [];
globalThis.window = {
  AudioContext: class {
    currentTime = 1;
    baseLatency = 0.01;
    createBuffer(channels, length, rate) {
      assert.equal(channels, 1);
      assert.equal(rate, 24000);
      const samples = new Float32Array(length);
      const buffer = { getChannelData: () => samples };
      buffers.push(buffer);
      return buffer;
    }
    createBufferSource() {
      return {
        connect() {},
        start(when) {
          played.push({ buffer: this.buffer, when });
        },
      };
    }
  },
};
unlock();
for (let i = 0; i < 2; i++) {
  for (let j = 0; j < 4; j++) playSnap({ j }, 400);
  playSnap({ grip: true, j: i });
  playShimmer(true);
  playShimmer(false);
}
assert.equal(buffers.length, 7);
assert.deepEqual(played.slice(0, 7), played.slice(7));
assert.equal(played[0].when, 1.355);
delete globalThis.window;
console.log("Effect reset, fallback shafts and cached sound variants passed");

for (const [w, h] of [
  [320, 220],
  [375, 410],
  [390, 380],
  [667, 260],
  [844, 320],
]) {
  const faces = projection(w, h, -0.72, -0.59).blockFaces();
  assert.equal(faces.length, 3);
  assert.equal(new Set(faces.flat().map((p) => p.join())).size, 7);
  for (const [x, y] of faces.flat()) assert(x > 0 && x < w && y > 0 && y < h);
  assert.equal(projection(w, h, 0, 0).blockFaces().length, 1);
}

import {
  journey,
  progressAt,
  recordBoard,
  guidedStep,
} from "../src/quest-journey.js";
for (let seed = 0; seed < 50; seed++) {
  const session = journey();
  const initial = board(seed);
  const daisy = initial.apply(guide(initial, false).map((a) => a.token));
  recordBoard(session, daisy);
  recordBoard(session, daisy.turn("y"));
  assert.equal(session.checkpoints.length, 1);
  assert.equal(session.checkpoints[0].cube, daisy.key);
  let c = daisy;
  for (const a of guide(daisy, true)) {
    assert.equal(guidedStep(c, session), 2);
    c = c.turn(a.token);
  }
  recordBoard(session, c);
  assert.equal(progressAt(c.turn("x2")).rank, progressAt(c).rank);
  assert.equal(guidedStep(c.turn("F"), session), 2);
}
assert.equal(progressAt(new Cube()).rank, 9);
