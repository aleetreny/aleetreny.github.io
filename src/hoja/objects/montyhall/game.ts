function eligibleDoor(n: number, a: number, b: number, random: () => number) {
  const first = Math.min(a, b);
  const last = Math.max(a, b);
  let door = Math.floor(random() * (n - (a === b ? 1 : 2)));
  if (door >= first) door++;
  if (a !== b && door >= last) door++;
  return door;
}

export function hostDoor(n: number, prize: number, picked: number, random: () => number) {
  return eligibleDoor(n, picked, prize, random);
}

export function switchDoor(n: number, picked: number, opened: number, random: () => number) {
  return eligibleDoor(n, picked, opened, random);
}

export function montyProbabilities(n: number) {
  if (!Number.isInteger(n) || n < 3) throw new RangeError('At least three doors are required');
  return { stay: 1 / n, switchAfterOneReveal: (n - 1) / (n * (n - 2)), switchAfterAllButOne: (n - 1) / n };
}

export function simulateSwitch(n: number, count: number, random: () => number) {
  let wins = 0;
  for (let i = 0; i < count; i++) {
    const prize = Math.floor(random() * n);
    const picked = Math.floor(random() * n);
    const opened = hostDoor(n, prize, picked, random);
    if (switchDoor(n, picked, opened, random) === prize) wins++;
  }
  return wins;
}

export function wilson(wins: number, games: number, z = 1.959963984540054): [number, number] | null {
  if (games === 0) return null;
  const p = wins / games;
  const z2 = z * z;
  const denominator = 1 + z2 / games;
  const centre = (p + z2 / (2 * games)) / denominator;
  const half = z * Math.sqrt(p * (1 - p) / games + z2 / (4 * games ** 2)) / denominator;
  return [wins === 0 ? 0 : centre - half, wins === games ? 1 : centre + half];
}
