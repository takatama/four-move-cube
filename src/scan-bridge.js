import { grids, validate } from "./board.js";
import { Cube } from "./engine/cube.js";
const slots = [..."URFDLB"].flatMap((face) => grids[face]);
// In the yellow-up grip (x2), U/D swap without rotating their grids.
// F/B swap and all four side grids rotate half a turn.
export function scanSlot(face, index) {
  const original = { U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" }[face];
  return (
    9 * "URFDLB".indexOf(original) + ("UD".includes(face) ? index : 8 - index)
  );
}
export function fromScan(input, scheme = "western") {
  if (scheme !== "western") throw Error("このレッスンは世界標準配色専用です。");
  return validate(scanDisplay(input));
}
// The scanner must also show editable boards before their parity is valid.
export function scanDisplay(input) {
  const colors = Array.isArray(input) ? input.join("") : input;
  if (
    typeof colors !== "string" ||
    !/^[WYROGB]{54}$/.test(colors) ||
    input.length !== 54
  )
    throw Error("全６面を撮影してください。");
  const key = [];
  slots.forEach((index, i) => (key[index] = colors[i]));
  return Cube.fromKey(key.join("")).turn("x2");
}
