import {
  blockOffset,
  CUBIE_SPACING,
  SURFACE,
  cameraDistance,
} from "./studio.js";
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
  const distance = cameraDistance(w / h, b.demo, b.separation),
    focal = h / (2 * Math.tan(Math.PI / 10)),
    scale = focal / distance;
  const move = b.token && moveGeometry(b.token);
  const spin = (p, on) =>
    on ? rot(p, move.axis, ((move.turns * Math.PI) / 2) * t) : p;
  const view = (p) => rot(rot(p, 1, yaw), 0, -pitch);
  const project = ([x, y, z]) => [
    (x * focal) / (distance - z),
    (-y * focal) / (distance - z),
  ];
  const list = [];
  for (const { point, normal, u, v, sticker } of tiles) {
    const outer = point.filter(Boolean).length > 1;
    const spread = b.spread || 0;
    if (outer && spread === 1) continue;
    const on = move?.includes(point);
    const cv = (p) => view(spin(p, on));
    const n = cv(normal);
    if (n[2] * distance < dot(point, normal) * CUBIE_SPACING + SURFACE)
      continue;
    if (
      sticker < 0 &&
      !b.separation &&
      (!move || !t || on === move.includes(add(point, normal, 1)))
    )
      continue;
    const lift =
      (b.fullLight || b.breathe) &&
      sticker >= 0 &&
      b.focus.includes(b.before.piece(stickerGeometry[sticker].position))
        ? b.pulse
        : 0;
    const offset = b.separation && blockOffset(point, b.separation);
    const center = add(
      point.map(
        (x, i) =>
          (offset ? offset[i] : 0) +
          x *
            CUBIE_SPACING *
            (1 + (outer ? 0.82 : 0.65) * spread + 0.087 * lift),
      ),
      normal,
      SURFACE * (1 + 0.095 * lift),
    );
    const square = (d) =>
      [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([i, j]) =>
        project(
          cv(
            add(
              add(center, u, i * d * (1 + 0.095 * lift)),
              v,
              j * d * (1 + 0.095 * lift),
            ),
          ),
        ),
      );
    list.push({
      opacity: outer ? (1 - spread) * (b.ghost ?? 1) : 1,
      z: cv(center)[2],
      square,
      n,
      sticker,
    });
  }
  if (b.spread > 0 || (b.ghost ?? 1) < 1) {
    const length = 0.775 * (1 + 0.82 * (b.spread ?? 0));
    for (const normal of dirs) {
      const end = view(normal.map((v) => v * length));
      list.push({ z: end[2] / 2, shaft: project(end) });
    }
    list.push({ z: 0, hub: (0.36 * length) / 0.775 });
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

  for (const { square, n, opacity, sticker: i, shaft, hub } of list.sort(
    (a, b) => a.z - b.z,
  )) {
    if (shaft || hub) {
      ctx.globalAlpha = 1;
      ctx.beginPath();
      if (shaft) {
        ctx.moveTo(0, 0);
        ctx.lineTo(...shaft);
        ctx.strokeStyle = "#e4c391";
        ctx.lineWidth = 0.26 * scale;
        ctx.stroke();
      } else {
        ctx.arc(0, 0, hub * scale, 0, 2 * Math.PI);
        ctx.fillStyle = "#c59f6a";
        ctx.fill();
      }
      continue;
    }
    ctx.globalAlpha = opacity;
    if (
      b.pulseGroup &&
      i >= 0 &&
      b.focus.includes(b.before.piece(stickerGeometry[i].position))
    ) {
      path(square(0.49), scale * 0.08);
      ctx.lineWidth = 1 + 5 * b.pulse;
      ctx.strokeStyle = "#ffdb91";
      ctx.stroke();
    }
    path(square(0.485), scale * 0.08);
    ctx.fillStyle = "#141519";
    ctx.fill();
    if (i < 0) continue;
    path(square(0.42), scale * 0.13);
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
    const { position, face } = stickerGeometry[i];
    if (
      (b.checkMatches || b.overhead > 0.83) &&
      face === "U" &&
      position.length === 2
    ) {
      const side = position[1],
        color = b.before.sticker(position, side);
      if (
        b.follow
          ? b.follow.includes(color)
          : !t && color === b.before.center(side)
      ) {
        const [x, y] = square(0)[0];
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.arc(0, 0, 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "white";
        ctx.fill();
        ctx.strokeStyle = "#15161a";
        ctx.lineWidth = 0.035;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-0.13, 0);
        ctx.lineTo(-0.04, 0.09);
        ctx.lineTo(0.13, -0.1);
        ctx.lineWidth = 0.065;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (mode) {
      if (
        !b.fullLight &&
        !lit(mode, b, stickerGeometry[i]) &&
        !b.reference?.includes(b.before.piece(stickerGeometry[i].position))
      ) {
        ctx.fillStyle = "rgba(10,14,22,.39)";
        ctx.fill();
      }
      continue;
    }
  }
  ctx.globalAlpha = 1;
  if (b.showPath && b.preview?.blocked && !t)
    return drawPreview(
      ctx,
      b.preview,
      (p) => project(view(p)),
      scale,
      b.pathStage,
    );
  if (!move || t >= 0.28 || !guide || b.noArrow) return;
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
  ctx.save();
  const fade = t / 0.28;
  ctx.globalAlpha = 0.92 * (1 - fade * fade * (3 - 2 * fade));
  ctx.beginPath();
  curve.forEach((v) => ctx.lineTo(...v));
  ctx.lineWidth = scale * 0.03;
  ctx.strokeStyle = "#ffffff80";
  ctx.stroke();
  ctx.fillStyle = b.grip
    ? "#d6b372"
    : ["右", "Right"].includes(b.hand)
      ? "#7dc3f0"
      : ["左", "Left"].includes(b.hand)
        ? "#eba86c"
        : "#e2e8f0";
  for (const i of [6, 15, 24]) {
    const [x, y] = curve[i],
      [u, v] = curve[i + 1];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(v - y, u - x));
    ctx.scale(0.8 * scale, 0.8 * scale);
    ctx.beginPath();
    ctx.moveTo(0.3, 0);
    ctx.lineTo(-0.21, -0.23);
    ctx.lineTo(-0.12, 0);
    ctx.lineTo(-0.21, 0.23);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
