import {
  Cube,
  IS,
  MIRIS,
  inverse,
  pieceKey,
  moveGeometry,
} from "./engine/cube.js";
import {
  whiteCrossDone,
  workSlots,
  D_EDGES,
  slotAt,
} from "./engine/conditions.js";
import { planStep, planSlot } from "./engine/solver.js";

export const lessons = [
  "skills",
  "goal",
  "insert",
  "pair",
  "corner",
  "recap",
  "compare",
  "mirror",
  "exceptions",
  "extract",
  "up",
  "edge",
  "first",
];
// Share the entire suffix, including the change of grip. At each checkpoint
// the learner sees the very same stickers as at the previous starting point.
const redFront = new Cube()
  .turn("x2")
  .apply(["y", ...IS, "y", ...IS, "y", ...IS, "y2"]);
const insert = [["insert-pair-left", MIRIS]];
const pair = [
  ["pair-right", IS],
  ["insert-pair-left", ["y", ...MIRIS]],
];
const corner = [["insert-corner-right", IS], ...pair];
const ready = redFront.apply(inverse(pair.flatMap(([, moves]) => moves)));
const drill = {
  insert: [redFront, insert],
  pair: [redFront, pair],
  corner: [redFront, corner],
  extract: [redFront, [["extract-corner", IS], ...corner]],
  edge: [ready.turn("U2"), [["extract-edge", MIRIS]]],
  up: [ready, [["insert-corner-up", [...IS, ...IS, ...IS]]]],
  mirror: [
    redFront.turn("y'"),
    [
      ["pair-left", MIRIS],
      ["insert-pair-right", ["y'", ...IS]],
    ],
  ],
};
// Rebase the viewer when the solver changes front faces between two sets.
// The physical cube keeps the same projected pose, including on undo.
export function rebaseYaw(yaw, token) {
  return yaw - (moveGeometry(token).turns * Math.PI) / 2;
}
export function setsLeft(plan, cursor = 0) {
  return plan.slice(cursor).filter((m) => !m.setup && m.j === 3).length;
}
export function rewindTo(cube, kind) {
  const { initial, moves } = slotPlan(kind);
  const tokens = inverse(moves.map((m) => m.token));
  if (cube.apply(tokens).key !== initial.key)
    throw Error("Not the same slot endpoint");
  return { tokens, turns: setsLeft(moves) * 4 };
}
// A grip or alignment is a separate action, even when the next set starts with U.
export function actionLength(plan, index, single) {
  const a = plan[index];
  if (!a || a.setup || single || a.j !== 0) return 1;
  return 4;
}
// Track by color, including during the two turns when a cross edge leaves D.
export function slotReferences(cube) {
  return [
    ...Array.from("UDFRBL", (face) => cube.center(face)),
    ...D_EDGES.map((p) => cube.home(p)),
    ...workSlots(cube)
      .filter((s) => s.solved)
      .flatMap((s) => [s.id, cube.home(s.corner)]),
  ];
}
export const countSlots = (c) => workSlots(c).filter((s) => s.solved).length;
export function slotPlan(kind, cross, target) {
  if (kind === "recap") return slotPlan("corner");
  if (kind === "exceptions" || kind === "goal") {
    return { initial: redFront, moves: [] };
  }
  if (kind === "skills" || kind === "compare")
    return { initial: ready, moves: [] };
  let initial, actions;
  if (kind === "challenge" || kind === "first") {
    if (!whiteCrossDone(cross) || cross.center("U") !== "Y")
      throw Error("White cross required");
    if (kind === "first" && !target) throw Error("Choose a slot first");
    initial = cross;
    const route = target
      ? planSlot(cross, target)
      : countSlots(cross) >= 3
        ? []
        : planStep(cross, "three-slots");
    actions = route.map((a) => {
      if (a.step !== "three-slots") throw Error("Unexpected step in slot plan");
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
    // Keep the partner visible across extraction, insertion and pairing.
    const focus = rule === "extract-edge" ? [id, corner] : [corner, id];
    tokens.forEach((token, k) => {
      const index = k - prefix,
        setup = index < 0,
        j = setup ? 0 : index % 4;
      if (!setup && token !== algorithm[j])
        throw Error("Unexpected four-move set");
      const after = cube.turn(token);
      const gain = j === 3 && countSlots(after) > countSlots(cubeAtSet);
      const pairFrame =
        setup &&
        token.startsWith("y") &&
        rule.startsWith("insert-pair-") &&
        moves.at(-1)?.rule.startsWith("pair-");
      moves.push({
        pairFrame,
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
    (target
      ? !slotAt(cube, target)?.solved
      : kind === "challenge"
        ? countSlots(cube) < 3
        : cube.key !== drill[kind][0].key)
  )
    throw Error("Slot goal missed");
  return { initial, moves };
}
