export function turnEase(x, grip = false, half = false) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (grip) return x * x * (3 - 2 * x);
  const c1 = 1.15,
    u = x - 1;
  const back = u * u * ((1 + c1) * u + c1);
  // Bound the rebound to 1.8 degrees even for a half turn.
  return (
    1 +
    (back > 0
      ? (back * (half ? 0.01 : 0.02)) / ((4 * c1 ** 3) / (27 * (1 + c1) ** 2))
      : back)
  );
}
