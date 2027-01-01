import { Cube, IS, MIRIS, inverse } from "./engine/cube.js";
import {
  slotAt,
  threeSlotsDone,
  yellowEdges,
  yellowCrossDone,
} from "./engine/conditions.js";
import { planStep } from "./engine/solver.js";
import { expandSets, sharedView } from "./engine/four-sets.js";
import { slotProgress, nextCross } from "./slot-progress.js";

export const yellowLessons = [
  "yellowGoal",
  "liftYellow",
  "makeSpace",
  "bringYellow",
  "yellowLive",
];
const home = new Cube().turn("x2");
const examples = {
  liftYellow: home.apply(inverse(MIRIS)),
  makeSpace: home.apply(inverse([...IS, ...IS])),
  bringYellow: home.apply([...IS, "U2", "y", ...MIRIS, "y'", "U2"]),
};
export function freshThree(previous) {
  for (;;) {
    const c = nextCross();
    const board = c.apply(
      planStep(c, "three-slots").flatMap((a) =>
        a.operations.map((o) => o.token),
      ),
    );
    const { work } = slotProgress(board);
    if (board.key !== previous?.key && !yellowCrossDone(board, work))
      return board;
  }
}
export function yellowPlan(kind, board) {
  const initial = examples[kind] ?? board;
  const { work } = slotProgress(initial);
  if (!work || initial.center("U") !== "Y")
    throw Error("Yellow cross needs three slots and yellow up");
  let c = initial;
  const moves = [];
  for (const a of planStep(initial, "yellow-cross", work)) {
    const sequence = expandSets(a.operations.map((o) => o.token));
    const aligned = c.apply(
      sequence.filter((m) => m.setup).map((m) => m.token),
    );
    const { edge } = slotAt(aligned, work);
    const right = sequence[0].side === "right";
    const upper = right ? "UR" : "UL";
    const fromMiddle = aligned.piece(edge);
    const incoming = aligned.piece(upper);
    const lift = fromMiddle.includes("Y");
    const count = yellowEdges(c).length;
    const protectedEdges = yellowEdges(c).map((p) => c.piece(p));
    if (
      aligned.sticker(upper, "U") === "Y" ||
      (!lift && !incoming.includes("Y"))
    )
      throw Error("Unsafe yellow setup");
    for (const move of sequence) {
      const focus =
        move.setup && move.token.startsWith("U")
          ? [incoming, fromMiddle]
          : lift
            ? [fromMiddle]
            : [incoming];
      const step = {
        ...move,
        rule: a.rule,
        id: work,
        lift,
        focus,
        count,
        protectedEdges,
        front: aligned.center("F"),
      };
      step.sharedFrame = sharedView(moves.at(-1), step);
      moves.push(step);
      c = c.turn(move.token);
    }
    if (
      !threeSlotsDone(c, work) ||
      yellowEdges(c).length !== count + Number(lift) ||
      !protectedEdges.every((id) => c.sticker(c.locate(id), "U") === "Y")
    )
      throw Error("Yellow lesson lost protected pieces");
  }
  if (!yellowCrossDone(c, work)) throw Error("Yellow cross incomplete");
  return {
    initial: kind === "yellowGoal" ? c : initial,
    moves: kind === "yellowGoal" ? [] : moves,
    work,
    phase: kind === "yellowGoal" ? "intro" : moves.length ? "turn" : "won",
  };
}
export function yellowFocus(c, move) {
  const ids = move?.protectedEdges ?? yellowEdges(c).map((p) => c.piece(p));
  return ["Y", ...ids, ...(move ? [move.front, ...move.focus] : [])];
}

export function yellowHint(t, move, colors, c) {
  const right = move.side === "right";
  if (move.setup && move.token.startsWith("y")) {
    const pair = [...move.id].map((x) => colors[x]).join(t("と", " and "));
    return t(
      pair + "の間が作業場所。ここを手前にしよう。",
      "Bring the slot between " + pair + " to the front.",
    );
  }
  const center = colors[c.center(right ? "R" : "L")];
  if (move.setup) {
    if (c.sticker(right ? "UR" : "UL", "U") !== "Y")
      return t(
        "上段の光る辺を" +
          center +
          "センターの真上へ。黄色が上を向く辺はよけよう。",
        "Move the bright top edge above the " +
          center +
          " center. Keep yellow-facing edges clear.",
      );
    return t(
      center +
        "センターの上の黄色を守ろう。上段を回して、そこに黄色以外を置きます。",
      "Protect yellow above the " +
        center +
        " center. Turn the top to put a different color there.",
    );
  }
  if (!move.lift)
    return t(
      center +
        "センターの真上にある横向きの黄色い辺を、作業場所へ。手前のセンターから見て、作業場所は左右どちら？",
      "Bring the sideways yellow edge directly above the " +
        center +
        " center down into the working slot. Which side of the front center holds that slot?",
    );
  return t(
    "手前の" +
      colors[move.front] +
      "センターを見て。中段の黄色がある側の4手で上げよう。",
    "Look at the " +
      colors[move.front] +
      " center. Use the set on the side with yellow in the middle.",
  );
}
