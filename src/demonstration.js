import { leftHand } from "./direction.js";
import { Cube, IS, MIRIS, stickerGeometry } from "./engine/cube.js";

// Reflect positions AND the two side colors, retaining a legal center scheme.
const reflect = (v) => [-v[0], v[1], v[2]].join();
const reflected = stickerGeometry.map((s) =>
  stickerGeometry.findIndex(
    (t) =>
      t.point.join() === reflect(s.point) &&
      t.normal.join() === reflect(s.normal),
  ),
);
export function mirror(c) {
  const l = c.center("L"),
    r = c.center("R");
  return Cube.fromKey(
    reflected
      .map((i) => (c.key[i] === l ? r : c.key[i] === r ? l : c.key[i]))
      .join(""),
  );
}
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
