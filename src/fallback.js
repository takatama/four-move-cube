import { attention, lit } from "./direction.js";
import { drawPreview } from "./preview.js";
import { stickerGeometry, moveGeometry, faceNormals } from "./engine/cube.js";
import { rotatePoint as rot } from "./engine/geometry.js";
import { colors } from "./board.js";
const add = (p, n, d) => p.map((v, i) => v + n[i] * d);
const dirs = Object.values(faceNormals);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const tiles = [];
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++) {
      const point = [x, y, z];
      for (const normal of dirs) {
        const sticker = stickerGeometry.findIndex(
          (s) => s.normal === normal && s.point.join() === point.join(),
        );
        const axes = dirs.filter((a) => !dot(a, normal));
        tiles.push({ point, normal, sticker, u: axes[0], v: axes[1] });
      }
    }
export function draw(canvas, b, yaw, pitch, t = 0, guide = true) {
  const w = canvas.logicalSize || canvas.clientWidth,
    h = canvas.logicalSize || canvas.clientHeight,
    dpr = Math.min(3, devicePixelRatio);
  if (!w || !h) return;
  const width = Math.round(w * dpr),
    height = Math.round(h * dpr);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  // The translation in setTransform is in backing pixels, even on HiDPI screens.
  ctx.setTransform(width / w, 0, 0, height / h, width / 2, height / 2);
  ctx.clearRect(-w, -h, w * 2, h * 2);
  const scale = Math.min(w / 5.55, h / 5.55);
  const move = b.token && moveGeometry(b.token);
  const spin = (p, on) =>
    on ? rot(p, move.axis, ((move.turns * Math.PI) / 2) * t) : p;
  const view = (p) => rot(rot(p, 1, yaw), 0, -pitch);
  const project = (p) => [p[0] * scale, -p[1] * scale];
  const list = [];
  for (const { point, normal, u, v, sticker } of tiles) {
    const on = move?.includes(point);
    const cv = (p) => view(spin(p, on));
    const n = cv(normal);
    if (n[2] < 0.001) continue;
    if (
      sticker < 0 &&
      (!move || !t || on === move.includes(add(point, normal, 1)))
    )
      continue;
    const center = add(point, normal, 0.5);
    const square = (d) =>
      [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([i, j]) => project(cv(add(add(center, u, i * d), v, j * d))));
    list.push({ z: cv(center)[2], square, n, sticker });
  }
  function path(pts, r) {
    ctx.beginPath();
    const mid = (p, q) => p.map((v, i) => (v + q[i]) / 2);
    ctx.moveTo(...mid(pts[3], pts[0]));
    // Project rounded corners with the tile so grazing angles stay bounded.
    const near = (p, q) => p.map((v, k) => v + ((q[k] - v) * r) / scale);
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      ctx.lineTo(...near(p, pts[(i + 3) % 4]));
      ctx.quadraticCurveTo(...p, ...near(p, pts[(i + 1) % 4]));
    }
    ctx.closePath();
  }
  const mode = guide ? attention(b) : null;
  const selected = new Set(b.focus.map((p) => b.before.locate(p)));
  for (const { square, n, sticker: i } of list.sort((a, b) => a.z - b.z)) {
    path(square(0.504), scale * 0.012);
    ctx.fillStyle = "#172626";
    ctx.fill();
    if (i < 0) continue;
    path(square(0.465), scale * 0.082);
    ctx.fillStyle = colors[b.before.key[i]];
    ctx.fill();
    const shine = ctx.createLinearGradient(0, -2 * scale, 0, 2 * scale);
    shine.addColorStop(0, "rgba(255,255,255,.14)");
    shine.addColorStop(1, "rgba(0,20,40,.10)");
    ctx.fillStyle = shine;
    ctx.fill();
    ctx.fillStyle =
      "rgba(0,18,26," + Math.max(0, n[0] * 0.23 - n[1] * 0.12) + ")";
    ctx.fill();
    ctx.strokeStyle = "#ffffff55";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (mode) {
      if (!lit(mode, b, stickerGeometry[i])) {
        ctx.fillStyle = "rgba(8,24,36,.35)";
        ctx.fill();
      }
      continue;
    }
    const pos = stickerGeometry[i].position;
    const color = b.before.key[i];
    const ring = b.spots?.some(
      (s) => s.color === color && b.before.piece(pos) === s.piece,
    );
    const dest = !t && b.target?.includes(pos);
    if (
      guide &&
      b.built?.length &&
      !b.built.includes(pos) &&
      !selected.has(pos) &&
      !dest &&
      pos.length > 1
    ) {
      ctx.fillStyle = "rgba(15,31,25,.19)";
      ctx.fill();
    }
    if (guide && dest) {
      ctx.save();
      path(square(0.435), scale * 0.04);
      ctx.strokeStyle = "#163c35";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.setLineDash([scale * 0.067, scale * 0.065]);
      ctx.lineWidth = 2.3;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.restore();
    }
    if (guide && (ring || (pos.length === 1 && b.centers?.includes(color)))) {
      const pts = square(0.29);
      const center = pts[0].map((x, j) => (x + pts[2][j]) / 2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(...center, scale * 0.152, 0, 2 * Math.PI);
      ctx.lineWidth = scale * 0.088;
      ctx.strokeStyle = "#102c28";
      ctx.stroke();
      ctx.lineWidth = scale * 0.042;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.restore();
    } else if (guide && !dest && selected.has(pos)) {
      path(square(0.397), scale * 0.066);
      ctx.strokeStyle = "#102d32";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (b.showPath && !t)
    return drawPreview(ctx, b.preview, (p) => project(view(p)), scale);
  if (!move || t || !guide || b.noArrow) return;
  const { axis, turns } = move;
  const p =
    axis === 0
      ? [b.grip ? 0 : b.token[0] === "L" ? -1 : 1, 0, 1.57]
      : axis === 1
        ? [
            0,
            b.grip
              ? 0
              : b.token[0] === "U"
                ? 1
                : b.token.includes("w")
                  ? -0.5
                  : -1,
            1.57,
          ]
        : [0, 1, 1.6];
  if (view([0, 0, 1])[2] < 0.28 || b.token[0] === "B") return;
  const curve = Array.from({ length: 31 }, (_, i) =>
    project(view(rot(p, axis, (i - 15) * 0.033 * Math.sign(turns)))),
  );
  const [x, y] = curve.at(-1),
    [ax, ay] = curve.at(-3),
    angle = Math.atan2(y - ay, x - ax);
  ctx.beginPath();
  curve.forEach((v) => ctx.lineTo(...v));
  for (const s of [-1, 1]) {
    ctx.moveTo(x, y);
    ctx.lineTo(
      x - scale * 0.23 * Math.cos(angle + s * 0.72),
      y - scale * 0.23 * Math.sin(angle + s * 0.72),
    );
  }
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = scale * 0.134;
  ctx.strokeStyle = "#122c2a";
  ctx.stroke();
  ctx.lineWidth = scale * 0.068;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
}
