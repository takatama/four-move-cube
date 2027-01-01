import { rotatePoint as rot } from "./engine/geometry.js";
import { moveGeometry } from "./engine/cube.js";
import { CUBIE_SPACING as gap, SURFACE, cameraDistance } from "./studio.js";

// Mirror the perspective camera in view.js. Work in CSS pixels, even on HiDPI.
export function projection(w, h, yaw, pitch) {
  const z = cameraDistance(w / h, true),
    f = h / (2 * Math.tan(Math.PI / 10));
  const local = (p) => rot(rot(p, 0, pitch), 1, -yaw);
  function screen(p) {
    const [a, b, c] = rot(rot(p, 1, yaw), 0, -pitch);
    return [w / 2 + (a * f) / (z - c), h / 2 - (b * f) / (z - c)];
  }
  function hit(x, y) {
    const eye = local([0, 0, z]),
      dir = local([(x - w / 2) / f, (h / 2 - y) / f, -1]);
    const extent = gap + SURFACE;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(eye[i]) <= extent) continue;
      const u = (Math.sign(eye[i]) * extent - eye[i]) / dir[i];
      const p = eye.map((v, j) => v + dir[j] * u);
      if (u > 0 && p.every((v) => Math.abs(v) <= extent + 0.001)) return p;
    }
  }
  function hasArrow(p, token) {
    if (!p || token[0] === "y") return false;
    const m = moveGeometry(token);
    return (
      Math.abs(p[m.axis]) < 1.5 && m.includes(p.map((v) => Math.round(v / gap)))
    );
  }
  function arrow(token) {
    const { axis, turns } = moveGeometry(token);
    const p =
      axis === 0
        ? [token[0] === "L" ? -gap : gap, 0, 1.76]
        : axis === 1
          ? [0, token[0] === "U" ? gap : token[0] === "y" ? 0 : -gap / 2, 1.76]
          : [0, 1.62, gap];
    return [-0.32, 0, 0.32].map((a) =>
      screen(rot(p, axis, a * Math.sign(turns))),
    );
  }
  function score(p, token, dx, dy) {
    const { axis, turns } = moveGeometry(token);
    const [x, y] = screen(rot(p, axis, 0.05)),
      [a, b] = screen(rot(p, axis, -0.05));
    const d = Math.hypot(x - a, y - b) * Math.hypot(dx, dy);
    return d ? (((x - a) * dx + (y - b) * dy) / d) * Math.sign(turns) : 0;
  }
  function choose(p, dx, dy, mode) {
    // The working pose shows the front, top and one side. A straight swipe on
    // the front right column must never be mistaken for a front-face twist.
    const [x, y, z] = p.map((v) => Math.round(v / gap));
    const face = p.map(Math.abs).indexOf(Math.max(...p.map(Math.abs)));
    const horizontal = Math.abs(dx) > Math.abs(dy);
    if (mode === "daisy") {
      if (horizontal) return y === 1 ? (dx < 0 ? "U" : "U'") : undefined;
      if (x === 1) return dy < 0 ? "R" : "R'";
      if (x === -1) return dy < 0 ? "L'" : "L";
      return;
    }
    const top = y === 1 ? "U" : mode === "cross" ? "Dw" : y === -1 ? "D" : null;
    const column = x === 1 ? "R" : x === -1 ? "L" : null;
    const rim = z === 1 ? "F" : z === -1 && mode === "explore" ? "B" : null;
    function direction(token, forward) {
      if (!token) return;
      if (mode === "cross" && token === "F") return "F2";
      return forward ? token : token + "'";
    }
    if (face !== 1 && horizontal)
      return direction(top, top === "D" || top === "Dw" ? dx > 0 : dx < 0);
    if (face === 0)
      return direction(rim, rim === "F" ? x * dy > 0 : x * dy < 0);
    if (face === 1 && horizontal)
      return direction(rim, rim === "F" ? dx > 0 : dx < 0);
    if (mode === "cross") return z === 1 || column ? "F2" : undefined;
    return direction(column, column === "R" ? dy < 0 : dy > 0);
  }
  return { screen, hit, arrow, score, choose, hasArrow };
}
