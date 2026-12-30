import { grids, validate } from "./board.js";
import { Cube } from "./engine/cube.js";
const slots = [..."URFDLB"].flatMap((face) => grids[face]);
export function fromScan(input, scheme = "western") {
  if (scheme !== "western") throw Error("このレッスンは世界標準配色専用です。");
  const colors = Array.isArray(input) ? input.join("") : input;
  if (
    typeof colors !== "string" ||
    !/^[WYROGB]{54}$/.test(colors) ||
    input.length !== 54
  )
    throw Error("全６面を撮影してください。");
  const key = [];
  slots.forEach((index, i) => (key[index] = colors[i]));
  return validate(Cube.fromKey(key.join("")).turn("x2"));
}
