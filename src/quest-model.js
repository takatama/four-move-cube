import { Cube, IS, MIRIS, inverse } from "./engine/cube.js";
import {
  daisyDone,
  whiteCrossDone,
  petals,
  D_EDGES,
} from "./engine/conditions.js";
import { rescuePetals } from "./engine/daisy.js";
import { scramble } from "./engine/scramble.js";
import { planStep } from "./engine/solver.js";

const home = new Cube().turn("x2");
export const board = (seed) => home.apply(scramble({ seed }).moves);
export const trials = [IS, MIRIS, [...IS, ...MIRIS]];
export const trialBoard = (i) => home.apply(inverse(trials[i]));
export { petals };
export { candidates, workingGrip, lift } from "./engine/daisy.js";
export const matches = (c) => D_EDGES.filter((p) => c.isSolved(p)).length;
export function practiceBoard() {
  let c;
  do c = board();
  while (petals(c) > 1 || whiteCrossDone(c));
  return c;
}
export const needsCrossRecovery = (c) => petals(c) + matches(c) < 4;
export function guide(c, cross) {
  if (cross ? whiteCrossDone(c) : daisyDone(c)) return [];
  const recover = cross && needsCrossRecovery(c);
  const rescue = recover ? rescuePetals(c) : [];
  if (recover && !rescue.length) return [];
  const ready = c.apply(rescue.map((a) => a.token));
  const finish = planStep(ready, cross ? "white-cross" : "daisy").flatMap((a) =>
    a.operations.map(({ token }) => ({
      token,
      rule: a.rule,
      id: a.focus[0]?.piece,
    })),
  );
  return [...rescue, ...finish];
}
export class Attempt {
  constructor(start) {
    this.initial = start;
    this.history = [start];
    this.tokens = [];
  }
  get cube() {
    return this.history.at(-1);
  }
  get count() {
    return this.history.length - 1;
  }
  move(token) {
    this.tokens.push(token);
    this.history.push(this.cube.turn(token));
  }
  // Keep past moves in the current reference frame. Undo then turns the
  // same physical face even if the learner chose a new front in between.
  regrip(token) {
    if (!token) return;
    const offset = ["", "y", "y2", "y'"].indexOf(token);
    if (offset < 1) throw new RangeError("Expected a horizontal regrip");
    const ring = "FLBR";
    this.history = this.history.map((c) => c.turn(token));
    this.tokens = this.tokens.map((m) =>
      m.replace(/^[FLBR]/, (f) => ring[(ring.indexOf(f) + offset) % 4]),
    );
  }
  undo() {
    if (this.count) {
      this.tokens.pop();
      this.history.pop();
    }
  }
  reset() {
    this.history = [this.initial];
    this.tokens.length = 0;
  }
}

export function crossMove(c) {
  if (whiteCrossDone(c)) return;
  if (needsCrossRecovery(c)) return rescuePetals(c)[0];
  for (const token of ["", "y", "y'", "y2"]) {
    const next = token ? c.turn(token) : c;
    if (
      next.sticker("UF", "U") === "W" &&
      next.sticker("UF", "F") === next.center("F")
    )
      return {
        token: token || "F2",
        rule: token ? "matched-regrip" : "match-and-drop",
        id: next.piece("UF"),
      };
  }
  return guide(c, true)[0];
}
