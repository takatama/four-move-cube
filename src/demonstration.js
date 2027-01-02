import { leftHand } from "./direction.js";
import { IS, MIRIS } from "./engine/cube.js";
import { mirror } from "./engine/mirror.js";

export function examples(first) {
  return ["左", "右"].map((hand) => {
    let before =
      (hand === "左") === leftHand(first) ? first.before : mirror(first.before);
    const side = hand === "左" ? "L" : "R";
    const focus = [
      before.piece(
        first.compare === "pair"
          ? "DF" + side
          : first.compare === "yellow"
            ? "F" + side
            : "UF" + side,
      ),
    ];
    if (first.compare === "pair") focus.push(before.piece("UF"));
    return (hand === "左" ? MIRIS : IS).map((token) => {
      const after = before.turn(token);
      const b = {
        before,
        after,
        token,
        hand,
        focus,
        demo: true,
        noArrow: false,
      };
      before = after;
      return b;
    });
  });
}
