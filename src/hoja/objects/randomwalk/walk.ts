export function boxMuller(random: () => number): [number, number] {
  // 1 - U lies in (0, 1], so log never sees zero.
  const radius = Math.sqrt(-2 * Math.log(1 - random()));
  const angle = 2 * Math.PI * random();
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

export function walk(random: () => number, steps: number, drift: number, sigma: number) {
  const values = [0];
  for (let i = 0; i < steps; i += 2) {
    for (const z of boxMuller(random)) {
      if (values.length > steps) break;
      values.push(values[values.length - 1] + drift + sigma * z);
    }
  }
  return values;
}
