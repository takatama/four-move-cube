import { D_EDGES, isPetal } from "./conditions.js";

const rescueTurns = [..."UFRLB"].flatMap((face) => [
  face,
  face + "'",
  face + "2",
]);

// Search by white edge position and orientation. The other pieces do not
// contribute to cross recovery, and the centers stay fixed during these turns.
export function rescuePetals(cube) {
  const protectedEdges = D_EDGES.filter((pos) => cube.isSolved(pos));
  const ids = D_EDGES.map((pos) => cube.home(pos));
  const petalsOf = (c) => ids.filter((id) => isPetal(c, c.locate(id)));
  const edgeState = (c, id) => {
    const pos = c.locate(id);
    return pos + c.sticker(pos, pos[0]);
  };
  const key = (c) => ids.map((id) => edgeState(c, id)).join("");
  const queue = [{ cube, moves: [], petals: petalsOf(cube) }];
  const seen = new Set([key(cube)]);
  for (const from of queue) {
    if (from.petals.length + protectedEdges.length === 4) return from.moves;
    for (const token of rescueTurns) {
      const next = from.cube.turn(token);
      if (!protectedEdges.every((pos) => next.isSolved(pos))) continue;
      if (!from.petals.every((id) => isPetal(next, next.locate(id)))) continue;
      const k = key(next);
      if (seen.has(k)) continue;
      seen.add(k);
      const nextPetals = petalsOf(next);
      const id =
        nextPetals.find((id) => !from.petals.includes(id)) ??
        ids.find(
          (id) =>
            !from.petals.includes(id) &&
            edgeState(from.cube, id) !== edgeState(next, id),
        );
      queue.push({
        cube: next,
        petals: nextPetals,
        moves: [
          ...from.moves,
          {
            token,
            id,
            rule: token.startsWith("U") ? "lift-with-space" : "rescue-edge",
            recover: true,
          },
        ],
      });
    }
  }
  return [];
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

// Interactive play uses the gestures of the four-move sets. Preserve the
// recorded movie's face-turn choreography in daisyAction above.
export function workingGrip(c, id) {
  if (!candidates(c).includes(id))
    throw new RangeError("Select an unfinished white edge");
  for (const token of ["", "y", "y'", "y2"]) {
    const next = token ? c.turn(token) : c;
    const p = next.locate(id);
    if (
      /[UD]/.test(p)
        ? /[LR]/.test(p)
        : p.includes("F") && next.sticker(p, "F") === "W"
    )
      return token;
  }
  throw Error("No working pose");
}
export function lift(c, id) {
  if (!candidates(c).includes(id)) return;
  const grip = workingGrip(c, id);
  if (grip)
    return { token: grip === "y2" ? "y" : grip, id, rule: "bring-front" };
  const p = c.locate(id),
    right = p.includes("R");
  if (p.includes("U"))
    return { token: right ? "R'" : "L", id, rule: "lower-flipped-top" };
  const token = right ? "R" : "L'",
    slot = right ? "UR" : "UL";
  if (isPetal(c, slot)) {
    const setup = ["U", "U'"].find((m) => !isPetal(c.turn(m), slot)) ?? "U";
    return {
      token: setup,
      id,
      rule: "lift-with-space",
      risk:
        p.includes("D") && c.sticker(p, "D") === "W" ? token[0] + "2" : token,
    };
  }
  return { token, id, rule: p.includes("D") ? "raise-from-bottom" : "lift" };
}
