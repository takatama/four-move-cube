import { expandSets, sharedView } from "./engine/four-sets.js";
export { rebaseYaw } from "./engine/four-sets.js";
import { Cube, IS, MIRIS, inverse, pieceKey } from "./engine/cube.js";
import {
  whiteCrossDone,
  workSlots,
  D_EDGES,
  slotAt,
} from "./engine/conditions.js";
import { planStep, planSlot } from "./engine/solver.js";

export const lessons = [
  "goal",
  "rightPractice",
  "leftPractice",
  "skills",
  "recap",
  "insert",
  "pair",
  "corner",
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
  edge: [
    ready,
    [
      ["extract-edge", MIRIS],
      ["pair-align", ["U2"]],
    ],
  ],
  up: [ready, [["insert-corner-up", [...IS, ...IS, ...IS]]]],
  mirror: [
    redFront.turn("y'"),
    [
      ["pair-left", MIRIS],
      ["insert-pair-right", ["y'", ...IS]],
    ],
  ],
};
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
  if (!a || a.setup || single) return 1;
  return 4 - a.j;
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
// Track the same physical pieces while a side column is turned.
export const crossPieces = (c) =>
  [..."DFRBL"].map((f) => c.center(f)).concat(D_EDGES.map((p) => c.piece(p)));
export function slotPlan(kind, cross, target) {
  if (kind === "rightPractice" || kind === "leftPractice") {
    const initial = cross ?? ready;
    const right = kind === "rightPractice";
    const moves = (right ? IS : MIRIS).map((token, j) => ({
      token,
      j,
      side: right ? "right" : "left",
      rule: "protect-cross",
    }));
    return { initial, moves };
  }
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
    const corner = pieceKey("W" + id);
    // Keep the partner visible across extraction, insertion and pairing.
    const focus = rule === "extract-edge" ? [id, corner] : [corner, id];
    // The last top turn in the edge drill is a setup for the next lesson.
    const operations =
      rule === "pair-align"
        ? tokens.map((token) => ({ token, setup: true, side: "right", j: 0 }))
        : expandSets(tokens, sets);
    for (const move of operations) {
      const after = cube.turn(move.token);
      const gain = move.j === 3 && countSlots(after) > countSlots(cubeAtSet);
      const action = { ...move, rule, id, focus, gain };
      action.sharedFrame =
        rule.startsWith("insert-pair-") && sharedView(moves.at(-1), action);
      moves.push(action);
      cube = after;
      if (move.setup || move.j === 3) cubeAtSet = cube;
    }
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

// Keep the lesson's target while accepting either direction and extra turns.
export function tryTopTurn(plan, index, token) {
  const offsets = ["", "U", "U2", "U'"];
  const setup = plan[index];
  const rest = (offsets.indexOf(setup.token) - offsets.indexOf(token) + 4) % 4;
  const moves = [{ ...setup, token }];
  if (rest) moves.push({ ...setup, token: offsets[rest] });
  plan.splice(index, 1, ...moves);
  return { setup, length: moves.length };
}

export const slotPitch = 0.32;
export const slotYaw = (move) => (move?.side === "left" ? -0.35 : 0.35);
