// A short scrape of plastic followed by two damped impacts as a layer seats.
// All timestamps use the same media clock as the renderer, including seeks.
export function mixTurns(pcm, rows) {
  const rate = 24000;
  let seed = 997;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed / 2147483648;
  }
  function add(time, sample) {
    const i = Math.round(time * rate) * 2;
    if (i < 0 || i + 2 > pcm.length) return;
    const value = pcm.readInt16LE(i) + Math.round(32767 * sample);
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, value)), i);
  }
  function click(end, power, depth) {
    let filtered = 0;
    for (let j = -3000; j < 3000; j++) {
      const t = j / rate;
      const n = noise();
      filtered = 0.68 * filtered + 0.32 * n;
      let v = 0.14 * filtered * Math.exp(-((t + 0.061) ** 2) / 0.0019);
      for (const [d, g] of [
        [-0.019, 0.48],
        [0, 1],
        [0.014, 0.32],
      ]) {
        const s = t - d;
        if (s < 0) continue;
        const a = 2 * Math.PI * depth * s;
        v +=
          g *
          (0.36 * (n - filtered) * Math.exp(-s * 430) +
            (0.38 * Math.sin(790 * a) +
              0.23 * Math.sin(1387 * a) +
              0.29 * Math.sin(385 * a)) *
              Math.exp(-s * 119));
      }
      add(end + t, power * v);
    }
  }
  for (const row of rows) {
    row.moves.forEach((b, i) => {
      const end = row.start + row.lead + (i + 0.93) * row.tick;
      const accent = b.hand ? [1, 0.76, 0.85, 1.15][b.j] : 1;
      click(
        end,
        b.grip ? 0.17 : 0.34 * accent,
        b.grip ? 0.62 : b.token.endsWith("2") ? 0.79 : 1 + 0.035 * (b.j || 0),
      );
    });
  }
}
