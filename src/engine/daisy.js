import { isPetal } from "./conditions.js";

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
    .filter((p) => c.piece(p).includes("W") && !isPetal(c, p))
    .map((p) => c.piece(p));
}
export function daisyAction(c, id) {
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
  if (grip) return { moves: [grip], rule: "bring-front" };
  if (p === "UF") return { moves: ["F"], rule: "lower-flipped-top" };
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
  const moves = [];
  if (isPetal(c, slot)) {
    const setup = ["U", "U'", "U2"].find((m) => !isPetal(c.turn(m), slot));
    moves.push(setup);
  }
  moves.push(token);
  const rule =
    p === "DF"
      ? token === "F2"
        ? "direct-lift"
        : "raise-from-bottom"
      : moves.length > 1
        ? "lift-with-space"
        : "lift";
  return { moves, rule };
}

// Interactive lessons show one turn, then recompute from the actual board.
export function lift(c, id) {
  const action = daisyAction(c, id);
  if (!action) return;
  const [token, risk] = action.moves;
  return { token, id, rule: risk ? "lift-with-space" : action.rule, risk };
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
