import { clamp, mulberry32 } from '../../../lib/world/rng';

// Illustrative frequencies follow the thin-plate n²+m² scaling. No measured
// brass spectrum is implied. These are illustrative cosine superpositions.
export const MODES = [
  { n: 1, m: 2, sign: -1 }, { n: 1, m: 3, sign: 1 },
  { n: 2, m: 3, sign: -1 }, { n: 1, m: 4, sign: 1 },
  { n: 2, m: 4, sign: -1 }, { n: 3, m: 4, sign: 1 },
].map((mode) => ({ ...mode, hz: 24 * (mode.n ** 2 + mode.m ** 2) }));
const N = 96;
const COUNT = 5400;
const maps = new Map<number, Float32Array>();

export function fieldFor(index: number) {
  const cached = maps.get(index);
  if (cached) return cached;
  const { n, m, sign } = MODES[index];
  const cn = new Float64Array(N);
  const cm = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    cn[i] = Math.cos(n * Math.PI * i / (N - 1));
    cm[i] = Math.cos(m * Math.PI * i / (N - 1));
  }
  const field = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) field[y * N + x] = (cn[x] * cm[y] + sign * cm[x] * cn[y]) / 2;
  }
  maps.set(index, field);
  return field;
}

export function makeBed() {
  const random = mulberry32(1787);
  const grains = Float32Array.from({ length: COUNT * 2 }, () => 0.025 + random() * 0.95);
  const bed = { grains, random, mode: 2, ticks: 0 };
  for (let i = 0; i < 72; i++) vibrate(bed);
  return bed;
}

export type Bed = { grains: Float32Array; random: () => number; mode: number; ticks: number };

export function vibrate(bed: Bed) {
  const { grains, random } = bed;
  const field = fieldFor(bed.mode);
  const shake = 0.011 * Math.max(0, 1 - bed.ticks / 28);
  bed.ticks++;
  for (let i = 0; i < grains.length; i += 2) {
    const x = grains[i] * (N - 1), y = grains[i + 1] * (N - 1);
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const p = iy * N + ix;
    const a = field[p], b = field[p + 1], c = field[p + N], d = field[p + N + 1];
    const mixed = a - b - c + d;
    const amp = a + (b - a) * fx + (c - a) * fy + mixed * fx * fy;
    // Gradient of A² (local time-mean vibration energy) from the same
    // interpolant. Amplitude-dependent kicks shake grains out of antinodes.
    const gx = (b - a + mixed * fy) * amp;
    const gy = (c - a + mixed * fx) * amp;
    const jitter = shake + 0.0018 + Math.abs(amp) * 0.006;
    grains[i] = clamp(grains[i] - 0.44 * gx + (random() - 0.5) * jitter, 0.012, 0.988);
    grains[i + 1] = clamp(grains[i + 1] - 0.44 * gy + (random() - 0.5) * jitter, 0.012, 0.988);
  }
}
