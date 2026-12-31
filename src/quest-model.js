import { Cube, IS, MIRIS, inverse } from "./engine/cube.js";
import {
  daisyDone,
  whiteCrossDone,
  U_EDGES,
  D_EDGES,
} from "./engine/conditions.js";
import { scramble } from "./engine/scramble.js";
import { planStep } from "./engine/solver.js";

const home = new Cube().turn("x2");
export const board = (seed) => home.apply(scramble({ seed }).moves);
export const trials = [IS, MIRIS, [...IS, ...MIRIS]];
export const trialBoard = (i) => home.apply(inverse(trials[i]));
export const petals = (c) =>
  U_EDGES.filter((p) => c.sticker(p, "U") === "W").length;
export const matches = (c) => D_EDGES.filter((p) => c.isSolved(p)).length;
export function practiceBoard() {
  let c;
  do c = board();
  while (petals(c) > 1 || whiteCrossDone(c));
  return c;
}
export function guide(c, cross) {
  if (cross ? whiteCrossDone(c) : daisyDone(c)) return [];
  // A learner can turn a petal into the middle layer during free practice.
  const recover = cross && petals(c) + matches(c) < 4;
  return planStep(c, cross && !recover ? "white-cross" : "daisy").flatMap((a) =>
    a.operations.map(({ token }) => ({
      token,
      rule: a.rule,
      id: a.focus[0]?.piece,
      recover,
    })),
  );
}
export class Attempt {
  constructor(start) {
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
  undo() {
    if (this.count) {
      this.tokens.pop();
      this.history.pop();
    }
  }
  reset() {
    this.history.length = 1;
    this.tokens.length = 0;
  }
}
