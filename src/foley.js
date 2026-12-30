// Dry friction leading into a magnetic detent. All times are on the media clock.
export function mixTurns(pcm, rows) {
  const rate = 24000;
  function add(time, sample) {
    const i = Math.round(time * rate) * 2;
    if (i < 0 || i + 2 > pcm.length) return;
    const v = pcm.readInt16LE(i) + Math.round(32767 * sample);
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, v)), i);
  }
  const { snap, shimmer } = synth(add);
  for (const s of rows) {
    s.notes.forEach((note, i) => {
      const b = s.moves[i],
        link = note.exchange === 4;
      snap(
        s.start + note.land,
        b.grip ? 0.13 : 0.36 * (b.hand ? [1, 0.81, 0.87, 1.1][b.j] : 1),
        link ? 0.76 : b.grip ? 0.72 : 1 + 0.023 * (b.j ?? 0),
      );
    });
    if (s.demos)
      for (let j = 0; j < 4; j++)
        snap(s.start + s.asideAt + 1.45 + (j + 0.9) * s.demoTick, 0.32, 1);
    for (const event of s.events)
      shimmer(s.start + event.at + 0.08, event.kind === "slot");
  }
}

export function synth(add) {
  const rate = 24000;
  let seed = 997;
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 2147483648;
  function snap(end, power, depth) {
    let prev = 0,
      low = 0;
    for (let j = -2880; j < 1700; j++) {
      const t = j / rate,
        n = noise();
      low += 0.32 * (n - low);
      const high = n - prev;
      prev = n;
      let v = 0.072 * (n - low) * Math.exp(-(((t + 0.035) / 0.039) ** 2));
      // The rotor contacts the stop, seats, then rebounds very slightly.
      for (const [delay, g] of [
        [-0.009, 0.46],
        [0, 1],
        [0.005, 0.37],
      ]) {
        const s = t - delay;
        if (s < 0) continue;
        const a = 2 * Math.PI * s * depth;
        v +=
          g *
          (0.53 * high * Math.exp(-s * 870) +
            (0.38 * Math.sin(3220 * a) + 0.22 * Math.sin(5480 * a)) *
              Math.exp(-s * 330) +
            0.31 * Math.sin(1690 * a) * Math.exp(-s * 165) +
            0.19 * Math.sin(1080 * a) * Math.exp(-s * 185));
      }
      add(end + t, power * v);
    }
  }
  // Short glass-like shimmer; no tune, and a lighter response for one slot.
  function shimmer(at, mini) {
    const length = mini ? 0.29 : 0.65;
    for (let j = 0; j < rate * length; j++) {
      const t = j / rate,
        a = t * 2 * Math.PI;
      const env = (1 - Math.exp(-t * 200)) * Math.exp((-t * 6) / length);
      add(
        at + t,
        (mini ? 0.048 : 0.074) *
          env *
          (Math.sin(1240 * a) +
            0.53 * Math.sin(2510 * a) +
            0.32 * Math.sin(3430 * a)),
      );
    }
  }
  return { snap, shimmer };
}
