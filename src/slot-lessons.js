import { Cube, IS, MIRIS, inverse, pieceKey } from "./engine/cube.js";
import { whiteCrossDone, workSlots } from "./engine/conditions.js";
import { planStep } from "./engine/solver.js";

export const lessons = [
  "goal",
  "insert",
  "pair",
  "compare",
  "mirror",
  "corner",
  "up",
  "extract",
  "challenge",
];
// Prepare one solved slot. Each drill backs up from a verified endpoint.
const redFront = new Cube()
  .turn("x2")
  .apply(["y", ...IS, "y", ...IS, "y", ...IS, "y2"]);
const blueFront = redFront.turn("y'");
const pair = [...IS, "y", ...MIRIS];
const ready = redFront.apply(inverse(pair));
const drill = {
  insert: [redFront, [["insert-pair-left", MIRIS]]],
  pair: [
    redFront,
    [
      ["pair-right", IS],
      ["insert-pair-left", ["y", ...MIRIS]],
    ],
  ],
  mirror: [
    blueFront,
    [
      ["pair-left", MIRIS],
      ["insert-pair-right", ["y'", ...IS]],
    ],
  ],
  corner: [ready, [["insert-corner-right", IS]]],
  up: [ready, [["insert-corner-up", [...IS, ...IS, ...IS]]]],
  extract: [
    ready,
    [
      ["extract-corner", IS],
      ["insert-corner-right", IS],
    ],
  ],
};
export const countSlots = (c) => workSlots(c).filter((s) => s.solved).length;
export function slotPlan(kind, cross) {
  if (kind === "goal") {
    // Start from a complete cube and open exactly one slot.
    return { initial: new Cube().turn("x2").apply(IS), moves: [] };
  }
  if (kind === "compare") return { initial: ready, moves: [] };
  let initial, actions;
  if (kind === "challenge") {
    if (!whiteCrossDone(cross) || cross.center("U") !== "Y")
      throw Error("White cross required");
    initial = cross;
    actions =
      countSlots(cross) >= 3
        ? []
        : planStep(cross, "three-slots").map((a) => {
            if (a.step !== "three-slots")
              throw Error("Unexpected step in slot plan");
            return [a.rule, a.operations.map((o) => o.token), a.workSlot];
          });
  } else {
    const [end, groups] = drill[kind];
    initial = end.apply(inverse(groups.flatMap((g) => g[1])));
    actions = groups;
  }
  let cube = initial,
    cubeAtSet = initial;
  const moves = [];
  for (const [rule, tokens, id = "BR"] of actions) {
    if (!tokens.length) continue;
    // Setup turns precede the four-move sets and stay outside their counters.
    const sets = rule === "insert-corner-up" ? 3 : 1;
    const prefix = tokens.length - 4 * sets;
    const algorithm = tokens[prefix] === "U" ? IS : MIRIS;
    const side = algorithm === IS ? "right" : "left";
    const corner = pieceKey("W" + id);
    const focus = rule.includes("pair")
      ? [corner, id]
      : [rule === "extract-edge" ? id : corner];
    tokens.forEach((token, k) => {
      const index = k - prefix,
        setup = index < 0,
        j = setup ? 0 : index % 4;
      if (!setup && token !== algorithm[j])
        throw Error("Unexpected four-move set");
      const after = cube.turn(token);
      const gain = j === 3 && countSlots(after) > countSlots(cubeAtSet);
      moves.push({
        token,
        rule,
        id,
        focus,
        setup,
        side,
        j,
        sets,
        set: Math.floor(index / 4) + 1,
        gain,
      });
      cube = after;
      if (setup || j === 3) cubeAtSet = cube;
    });
  }
  if (
    !whiteCrossDone(cube) ||
    (kind === "challenge"
      ? countSlots(cube) < 3
      : cube.key !== drill[kind][0].key)
  )
    throw Error("Slot goal missed");
  return { initial, moves };
}
