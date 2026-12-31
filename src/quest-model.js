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

// The learner chooses the edge. Follow its two colors through regrips and
// recalculate after each turn, including a detour or an undo.
export function candidates(c) {
  return [
    "FR",
    "LF",
    "RB",
    "BL",
    "UF",
    "UR",
    "UL",
    "UB",
    "DF",
    "DR",
    "DL",
    "DB",
  ]
    .filter(
      (p) =>
        c.piece(p).includes("W") &&
        (!p.includes("U") || c.sticker(p, "U") !== "W"),
    )
    .map((p) => c.piece(p));
}
export function lift(c, id) {
  const p = c.locate(id);
  if (!candidates(c).includes(id)) return;
  const grip = {
    RB: "y",
    BL: "y'",
    UR: "y",
    UL: "y'",
    UB: "y2",
    DR: "y",
    DL: "y'",
    DB: "y2",
  }[p];
  if (grip) return { token: grip, id, rule: "bring-front" };
  if (p === "UF") return { token: "F", id, rule: "lower-flipped-top" };
  const token =
    p === "DF"
      ? c.sticker(p, "D") === "W"
        ? "F2"
        : "F"
      : p === "FR"
        ? c.sticker(p, "F") === "W"
          ? "R"
          : "F'"
        : c.sticker(p, "F") === "W"
          ? "L'"
          : "F";
  const slot = "U" + token[0];
  if (c.sticker(slot, "U") === "W") {
    const setup = ["U", "U'", "U2"].find(
      (m) => c.turn(m).sticker(slot, "U") !== "W",
    );
    return { token: setup, id, risk: token, rule: "lift-with-space" };
  }
  return {
    token,
    id,
    rule: p === "DF" && token === "F" ? "raise-from-bottom" : "lift",
  };
}
export function crossMove(c) {
  if (whiteCrossDone(c)) return;
  if (petals(c) + matches(c) === 4) {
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
  }
  return guide(c, true)[0];
}

// Move a white edge to the working face without changing its layer.
// Middle edges can face two ways. Put white on F for a vertical lift.
export function workingGrip(c, id) {
  if (!candidates(c).includes(id))
    throw new RangeError("Select an unfinished white edge");
  for (const token of ["", "y", "y'", "y2"]) {
    const next = token ? c.turn(token) : c;
    const p = next.locate(id);
    if (
      p === "UF" ||
      p === "DF" ||
      (p.includes("F") && next.sticker(p, "F") === "W")
    )
      return token;
  }
  throw new Error("No working pose");
}
