import { Cube, stickerGeometry } from "./cube.js";

// Reflect both positions and lateral colors to retain a legal cube.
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
