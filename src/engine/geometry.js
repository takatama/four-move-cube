import { moveGeometry, stickerGeometry } from "./cube.js";
export function rotatePoint([x, y, z], axis, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axis === 0) return [x, y * c + z * s, z * c - y * s];
  if (axis === 1) return [x * c - z * s, y, z * c + x * s];
  return [x * c + y * s, y * c - x * s, z];
}
