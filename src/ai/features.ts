export function features(
  history: number[][],
  roll: number,
  fire: number,
  direction: number[],
  distance: number,
  tti: number,
  habits: number[][],
  seen: number,
) {
  let h = history.slice(-5),
    a = habits.slice(-20),
    n = Math.max(1, a.length);
  while (h.length < 5) h.unshift(h[0]);
  return new Float32Array([
    ...h.flatMap(([x, y, u, v]) => [x, y, u / 20, v / 20]),
    roll,
    fire,
    ...direction,
    Math.min(distance / 100, 2),
    Math.min(tti / 2, 2),
    ...[0, 1, 2, 3, 4].map((i) => a.filter((r) => r[0] === i).length / n),
    a.reduce((s, r) => s + r[1], 0) / n,
    Math.min(seen / 20, 1),
    Math.min(2, a.reduce((s, r) => s + r[2], 0) / n),
  ]);
}
