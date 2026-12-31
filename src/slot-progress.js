import { Cube, IS, MIRIS, inverse } from "./engine/cube.js";
import { whiteCrossDone, workSlots } from "./engine/conditions.js";
import { practiceBoard, guide } from "./quest-model.js";
import { countSlots, slotPlan } from "./slot-lessons.js";

// A fourth solved slot is welcome. The yellow cross may still use it later.
export function slotProgress(cube) {
  const slots = workSlots(cube);
  const open = slots.filter((s) => !s.solved);
  const count = slots.length - open.length;
  const ready = whiteCrossDone(cube) && count >= 3;
  return {
    open,
    count,
    ready,
    remaining: Math.max(0, 3 - count),
    work: ready ? (open[0] ?? slots[0]).id : null,
  };
}
export function nextCross(previous) {
  for (;;) {
    let c = practiceBoard();
    for (const cross of [false, true])
      c = c.apply(guide(c, cross).map((m) => m.token));
    if (c.key !== previous?.key && countSlots(c) === 0) return c;
  }
}
// A direct jump from the map uses a one-slot example if needed.
export function withFirstSlot(c) {
  if (countSlots(c)) return c;
  const { moves } = slotPlan("first", c, workSlots(c)[0].id);
  return c.apply(moves.map((m) => m.token));
}
export function slotAtPoint(cube, position) {
  const sides = [...position].filter((f) => "FRBL".includes(f));
  if (position.includes("U") || sides.length !== 2) return;
  return workSlots(cube).find((s) => sides.every((f) => s.edge.includes(f)));
}

const home = new Cube().turn("x2");
export const yellowExample = home.turn("U").apply(inverse(IS));
export const checks = [
  home.apply([...IS, ...MIRIS]),
  yellowExample,
  // Two completed rear slots, correct front right corner and flipped edge.
  home.apply([
    ...IS,
    "U2",
    ...IS,
    "U'",
    ...inverse(MIRIS),
    "U",
    "y",
    ...MIRIS,
    "y'",
  ]),
  home.turn("U"),
];

export const stepFour = ["extend", "check", "challenge", "yellowDemo"];
export function slotPage(kind, cube, index = 0) {
  const progress = slotProgress(cube);
  if (kind === "check") return { initial: checks[index], phase: "quiz" };
  if (kind === "yellowDemo") return { initial: yellowExample, phase: "demo" };
  if (kind === "extend") return { initial: cube, phase: "extend" };
  return {
    initial: cube,
    phase: (kind === "challenge" ? progress.ready : !progress.open.length)
      ? "won"
      : "select",
  };
}
