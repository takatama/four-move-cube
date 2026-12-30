import { draw } from "./view.js";
import { colors } from "./board.js";
import { jp } from "./i18n/local.js";
import { sideChecks } from "./direction.js";
import { workSlots } from "./engine/conditions.js";
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
let buffer;
function compare(canvas, demo) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    d = Math.min(3, devicePixelRatio);
  if (!buffer) buffer = document.createElement("canvas");
  const side = Math.min(w / 2, h);
  buffer.logicalSize = side;
  canvas.width = Math.round(w * d);
  canvas.height = Math.round(h * d);
  const ctx = canvas.getContext("2d");
  for (const [i, b] of demo.pair.entries()) {
    const resultPitch = { insert: -0.54, pair: 0.79, yellow: 1.11 }[demo.kind];
    draw(
      buffer,
      b,
      i ? 0.44 : -0.44,
      0.47 + demo.landed * (resultPitch - 0.47),
      demo.t,
    );
    ctx.drawImage(
      buffer,
      (((i + 0.5) * w) / 2 - side / 2) * d,
      ((h - side) * d) / 2,
      side * d,
      side * d,
    );
  }
}
// The moving edge and the stationary center have separate colors.
// At yaw zero, the upper edge on screen is the back of the physical cube.
function compass(ctx, b, t, r) {
  const a = clamp((b.overhead - 0.86) / 0.14);
  if (!a) return;
  ctx.save();
  ctx.globalAlpha = a;
  const checks = sideChecks(b.before);
  const following =
    b.follow ||
    (b.token && t ? [] : checks.filter((x) => x.matched).map((x) => x.edge));
  const angle =
    b.token === "U"
      ? (Math.PI / 2) * t
      : b.token === "U'"
        ? (-Math.PI / 2) * t
        : b.token === "U2"
          ? Math.PI * t
          : 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 " + r * 0.25 + 'px Inter, "Noto Sans JP", sans-serif';
  // Canvas angles start at the front (bottom). Positive rotation goes left.
  for (const x of checks) {
    const theta = ({ F: 0, L: 1, B: 2, R: -1 }[x.face] * Math.PI) / 2;
    const wanted = b.follow && ["L", "B"].includes(x.face);
    ctx.fillStyle = wanted ? "#d6b372" : "#f4f4f2";
    ctx.fillText(
      x.face === "F" ? "手前" : jp[x.face],
      -Math.sin(theta) * r * 2.63,
      Math.cos(theta) * r * 2.63,
    );
    ctx.save();
    ctx.rotate(theta);
    ctx.fillStyle = colors[x.center];
    ctx.beginPath();
    ctx.roundRect(-0.41 * r, 1.96 * r, 0.82 * r, 0.29 * r, 0.08 * r);
    ctx.fill();
    ctx.strokeStyle = "#24463e";
    ctx.lineWidth = 0.024 * r;
    ctx.stroke();
    ctx.rotate(angle);
    const picked = following.includes(x.edge);
    ctx.fillStyle = colors[x.edge];
    ctx.beginPath();
    ctx.roundRect(-0.41 * r, 1.54 * r, 0.82 * r, 0.34 * r, 0.08 * r);
    ctx.fill();
    ctx.strokeStyle = picked ? "#092d29" : "#234c4544";
    ctx.lineWidth = (picked ? 0.05 : 0.02) * r;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function celebration(ctx, age, r) {
  const u = clamp(age * 1.5);
  ctx.globalAlpha = Math.sin(Math.PI * Math.sqrt(u));
  for (let i = 0; i < 18; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 9);
    ctx.translate(0, r * (1.98 + (0.47 + (i % 3) * 0.18) * Math.sqrt(u)));
    ctx.rotate(i + u * 2);
    ctx.fillStyle = ["#e9a011", "#03977e", "#f5bf31"][i % 3];
    ctx.beginPath();
    for (let j = 0; j < 8; j++) {
      const l = r * (j % 2 ? 0.036 : 0.13);
      ctx.lineTo(
        l * Math.sin((j * Math.PI) / 4),
        l * Math.cos((j * Math.PI) / 4),
      );
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
export function illustrate(canvas, state) {
  const { demo, exhibit, effect, b, t, pitch, yaw } = state;
  if (demo) return compare(canvas, demo);
  if (exhibit) {
    const { cube, age, step } = exhibit;
    const progress = smooth(age / (age + exhibit.remaining));
    const angle = [0, 1.03, -1.03, 0.31, 1.03, 0.43, 0.5, 0.48][step];
    const spin = [3, 5, 7].includes(step) ? Math.PI * 2 : 0.32;
    const built = workSlots(cube)
      .filter((s) => s.solved)
      .flatMap((s) => [s.edge, s.corner]);
    draw(
      canvas,
      { before: cube, goal: step, built, focus: [], noArrow: true },
      0.5 + spin * progress,
      angle,
    );
    return;
  }
  draw(canvas, b, yaw, pitch, t);
  if (!b.overhead && !effect) return;
  const ctx = canvas.getContext("2d"),
    r = Math.min(canvas.width, canvas.height) / 6.05;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, canvas.width / 2, canvas.height / 2);
  if (b.overhead) compass(ctx, b, t, r);
  if (effect?.kind === "win") celebration(ctx, effect.age, r);
  ctx.restore();
}
