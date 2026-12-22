import bank from "./rng-bank.json";

// For each pair, the unknown positive slope must preserve their difference
// to within one last-place unit (two rounding radii). Start with the extremes
// to reject candidates quickly even when the column starts with a long tie.
function fit(
  y: number[],
  q: number,
  x: number[],
  k: number,
  L: number,
  H: number,
) {
  const span = x[k + H] - x[k + L];
  if (span <= 0) return;
  let lo = (y[H] - y[L] - q) / span,
    hi = (y[H] - y[L] + q) / span;
  for (let i = 0; i < y.length; i++) {
    const dx = x[k + i] - x[k + L],
      dy = y[i] - y[L];
    if (!dx) {
      if (dy > q) return;
      continue;
    }
    const a = dy / dx,
      w = q / Math.abs(dx);
    lo = Math.max(lo, a - w);
    hi = Math.min(hi, a + w);
    if (lo > hi) return;
  }
  for (let i = 1; i < y.length; i++) {
    for (let j = 0; j < i; j++) {
      const dx = x[k + i] - x[k + j],
        dy = y[i] - y[j];
      if (!dx) {
        if (Math.abs(dy) > q) return;
        continue;
      }
      const a = dy / dx,
        w = q / Math.abs(dx);
      lo = Math.max(lo, a - w);
      hi = Math.min(hi, a + w);
      if (lo > hi) return;
    }
  }
  const a = (lo + hi) / 2;
  let min = Infinity,
    max = -Infinity;
  for (let i = 0; i < y.length; i++) {
    const r = y[i] - a * x[k + i];
    min = Math.min(min, r);
    max = Math.max(max, r);
  }
  if (max - min <= q && Number.isFinite(a))
    return { a, b: (min + max) / 2, error: (max - min) / 2 };
}

export function matchSequence(y: number[], q: number) {
  if (y.length < 16 || y.length > 128 || q <= 0 || new Set(y).size < 12) return;
  const min = Math.min(...y),
    max = Math.max(...y);
  if (max - min < 30 * q || Math.max(Math.abs(max), Math.abs(min)) / q > 1e12)
    return;
  const l = y.indexOf(min),
    h = y.indexOf(max);
  for (const { api, seed, dist, values } of bank) {
    for (let offset = 0; offset < 256; offset++) {
      const match = fit(y, q, values, offset, l, h);
      if (match) return { api, seed, dist, offset, ...match };
    }
  }
}
