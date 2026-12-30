import { synth } from "./foley.js";
import { muted } from "./sound.js";
let ctx;
export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || muted()) return;
  try {
    ctx ??= new Audio();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {}
}
function play(length, generate) {
  if (!ctx || muted()) return;
  const buffer = ctx.createBuffer(1, Math.ceil(24000 * length), 24000);
  const samples = buffer.getChannelData(0);
  generate(
    synth((time, v) => {
      const i = Math.round(time * 24000);
      if (i >= 0 && i < samples.length) samples[i] += v;
    }),
  );
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.connect(ctx.destination);
  node.start();
}
export function playSnap(b) {
  const j = b.j ?? 0;
  play(0.12, ({ snap }) =>
    snap(
      0.035,
      b.grip ? 0.13 : 0.36 * [1, 0.81, 0.87, 1.1][j],
      b.grip ? 0.72 : 1 + 0.023 * j,
    ),
  );
}
export function playShimmer(mini = false) {
  play(0.72, ({ shimmer }) => shimmer(0.035, mini));
}
