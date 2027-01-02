// The purple arc is a decision aid. It never inserts a move into the plan.
import { stickerGeometry, moveGeometry } from "./engine/cube.js";
import { rotatePoint } from "./engine/geometry.js";
const at = (position, face) =>
  stickerGeometry.find((s) => s.position === position && s.face === face);
function hint(c, from, face, token, kind, blocked = false) {
  const sticker = at(from, face);
  const id = c.piece(from),
    to = c.turn(token).locate(id);
  if (!sticker || from === to) throw Error("予告の始点を確認してください");
  const color = c.sticker(from, face);
  const targetFace = [...to].find(
    (f) => c.turn(token).sticker(to, f) === color,
  );
  return { from, to, face, targetFace, token, kind, blocked, id, color };
}
export function preview(b, next) {
  const c = b.before;
  if (b.step === 0 && !b.grip) {
    const turn = b.risk || b.token;
    if (!/^[FRL]/.test(turn)) return;
    const dest = "U" + turn[0];
    const after = c.turn(turn);
    if (after.sticker(dest, "U") !== "W") return;
    const from = c.locate(after.piece(dest));
    if (from.includes("U")) return;
    return hint(
      c,
      from,
      [...from].find((f) => c.sticker(from, f) === "W"),
      turn,
      "lift",
      c.sticker(dest, "U") === "W",
    );
  }
  if (b.step === 1 && b.token === "F2") return hint(c, "UF", "U", "F2", "drop");
  if (b.step === 3) {
    const hand = b.hand
      ? b.j === 0 && b.hand
      : b.token[0] === "U" && next?.hand;
    if (!hand) return;
    const right = hand === "右" || hand === "Right",
      from = right ? "FR" : "LF";
    // A virtual side turn identifies the space to protect, not the landing
    // of the four moves. The actual yellow sticker lands at UB.
    if (c.sticker(from, "F") === "Y")
      return hint(
        c,
        from,
        "F",
        right ? "R" : "L'",
        "space",
        c.sticker(right ? "UR" : "UL", "U") === "Y",
      );
  }
  if (
    !b.hand &&
    ((b.step === 2 && b.token[0] === "U") ||
      (b.step >= 5 && /^D['2]?$/.test(b.token)))
  ) {
    const layer = b.token[0];
    const p = b.focus
      .filter((x) => x.length === 3)
      .map((x) => c.locate(x))
      .find((p) => p.includes(layer));
    if (p) return hint(c, p, layer, b.token, "corner");
  }
}
export function wording(p) {
  if (p.kind === "space")
    return p.blocked
      ? "× 真上の黄色を先によける"
      : "真上は空き。４手の着地は上の奥";
  if (p.blocked) return "× 花びらを先によける";
  return { lift: "白の行き先", drop: "白を下へ半回転", corner: "角の行き先" }[
    p.kind
  ];
}
export function angle(p) {
  if (p.kind === "corner") return [0.18, p.face === "U" ? 1.23 : -1.23];
  if (p.token === "F2") return [0, 0];
  const left = p.face === "L" || p.token === "R";
  return [left ? -0.59 : 0.59, 0.49];
}
export function trace(p) {
  const { point, normal } = at(p.from, p.face),
    { axis, turns } = moveGeometry(p.token);
  const corner = p.kind === "corner";
  // For a half turn the lower sticker is edge-on. Anchor both tips on
  // the visible front rim. For a plan view use a radial offset.
  const base = point.map((x, i) => x + 0.5 * normal[i]);
  if (p.token === "F2") base[2] = 1.49;
  const offset = corner
    ? point.map((x, i) => (i === 1 ? 0 : x * 0.48))
    : normal.map((x) => x * 0.76);
  const points = [];
  for (let j = 0; j <= 48; j++) {
    const rot = (v) => rotatePoint(v, axis, (turns * Math.PI * j) / 96);
    points.push({
      tip: rot(base),
      center: rot(base.map((x, i) => x + offset[i])),
    });
  }
  return points;
}
export function drawPreview(ctx, p, project, scale, stage = 4) {
  const path = trace(p),
    cream = "#fffef8",
    purple = "#7032cf";
  const pen = (width, color) => {
    ctx.lineWidth = width * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  if (stage >= 2) {
    ctx.beginPath();
    for (const frame of path) ctx.lineTo(...project(frame.center));
    pen(0.127, cream);
    pen(0.069, purple);
    const a = project(path[21].center),
      mid = project(path[24].center);
    ctx.save();
    ctx.translate(...mid);
    ctx.rotate(Math.atan2(mid[1] - a[1], mid[0] - a[0]));
    ctx.beginPath();
    ctx.moveTo(-0.08 * scale, -0.118 * scale);
    ctx.lineTo(0.055 * scale, 0);
    ctx.lineTo(-0.08 * scale, 0.118 * scale);
    pen(0.12, cream);
    pen(0.068, purple);
    ctx.restore();
  }
  for (const frame of stage < 3 ? [path[0]] : [path[0], path.at(-1)]) {
    const [x, y] = project(frame.tip),
      [u, v] = project(frame.center);
    const h = Math.hypot(u - x, v - y),
      w = 0.14 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(x - u, v - y));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-w, h);
    ctx.lineTo(w, h);
    ctx.closePath();
    pen(0.063, cream);
    ctx.fillStyle = purple;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, h);
    ctx.lineTo(w, h);
    ctx.fillStyle = "#5021a6";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, h, w, w * 0.54, 0, 0, 2 * Math.PI);
    ctx.fillStyle = "#bf9bff";
    ctx.fill();
    pen(0.027, cream);
    ctx.restore();
  }
  if (p.blocked && stage >= 4) {
    ctx.translate(...project(path.at(-1).tip));
    const d = 0.146 * scale;
    ctx.beginPath();
    ctx.moveTo(-d, -d);
    ctx.lineTo(d, d);
    ctx.moveTo(-d, d);
    ctx.lineTo(d, -d);
    pen(0.162, cream);
    pen(0.093, "#cb1835");
  }
  ctx.restore();
}
