import { standardGrip } from "./board.js";
import { entry } from "./endgame.js";
import { finalCornersDone } from "./engine/conditions.js";
import { matches, needsCrossRecovery } from "./quest-model.js";
import { slotProgress } from "./slot-progress.js";

// Evaluate in the solver's reference frame without changing the learner's grip.
export function progressAt(cube) {
  const c =
    cube.center("U") === "Y"
      ? cube
      : cube.center("D") === "Y"
        ? cube.turn("x2")
        : standardGrip(cube);
  let step = entry(c);
  // Dropping petals is progress within step 02, not a lost daisy.
  if (step === 1 && !needsCrossRecovery(c)) step = 2;
  const rank = finalCornersDone(c)
    ? 9
    : step === 4
      ? 2 + slotProgress(c).count
      : step >= 5
        ? step
        : step - 1;
  return { c, step, rank };
}

export function journey() {
  return { checkpoints: [], undo: [], free: false, palette: false };
}

export function recordBoard(session, cube) {
  const { rank } = progressAt(cube);
  if (rank && !session.checkpoints.some((p) => p.rank === rank))
    session.checkpoints.push({ rank, cube: cube.key });
}

// Preserve solved white edges when returning to the guide after a slip.
export function guidedStep(cube, session) {
  const { step, c } = progressAt(cube);
  if (step === 1 && matches(c) && session.checkpoints.length) return 2;
  return step;
}
