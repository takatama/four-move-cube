import { synth } from "./foley.js";
import { muted } from "./sound.js";
let ctx;
const buffers = new Map();
const rate = 24000;
export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || muted()) return;
  try {
    ctx ??= new Audio();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {}
}
function play(key, length, generate, landingMs) {
  if (!ctx || muted()) return;
  if (!buffers.has(key)) {
    const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate);
    const samples = buffer.getChannelData(0);
    generate(
      synth((time, v) => {
        const i = Math.round(time * rate);
        if (i >= 0 && i < samples.length) samples[i] += v;
      }),
    );
    buffers.set(key, buffer);
  }
  const node = ctx.createBufferSource();
  node.buffer = buffers.get(key);
  node.connect(ctx.destination);
  // Schedule the contact transient, including the 35 ms lead in the sample.
  const latency = (ctx.baseLatency || 0) + (ctx.outputLatency || 0);
  const lead = landingMs ? landingMs / 1000 - latency - 0.035 : 0;
  node.start(ctx.currentTime + Math.max(0, lead));
}
export function playSnap(b, landingMs) {
  const j = b.j ?? 0;
  play(
    b.grip ? "grip" : j,
    0.12,
    ({ snap }) =>
      snap(
        0.035,
        b.grip ? 0.13 : 0.36 * [1, 0.81, 0.87, 1.1][j],
        b.grip ? 0.72 : 1 + 0.023 * j,
      ),
    landingMs,
  );
}
export function playShimmer(mini = false) {
  play(mini ? "mini" : "shimmer", 0.72, ({ shimmer }) => shimmer(0.035, mini));
}
