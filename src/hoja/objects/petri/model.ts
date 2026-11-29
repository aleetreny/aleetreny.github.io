import { mulberry32 } from '../../../lib/world/rng';

export const N = 96;
export const DU = 0.16;
export const DV = 0.08;
export const DT = 0.5;
export const diffusionLimit = (d: number, h = 1) => (3 * h * h) / (10 * d);

// Six samples for this circular, no-flux dish, inspired by Pearson’s F–k survey.
export const REGIMES = [
  { code: '1', f: 0.010, k: 0.047 },
  { code: '2', f: 0.014, k: 0.039 },
  { code: '3', f: 0.022, k: 0.051 },
  { code: '4', f: 0.018, k: 0.055 },
  { code: '5', f: 0.058, k: 0.063 },
  { code: '6', f: 0.038, k: 0.061 },
] as const;

export const INITIAL_REGIME = 2;
const CENTRE = (N - 1) / 2;
const offsets = [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1];
const mask = new Uint8Array(N * N);
const cells: number[] = [];
const neighbors = new Uint16Array(N * N * 8);
for (let i = 0; i < mask.length; i += 1) {
  if (Math.hypot(i % N - CENTRE, Math.floor(i / N) - CENTRE) <= CENTRE) {
    mask[i] = 1;
    cells.push(i);
  }
}
for (const i of cells) {
  for (let n = 0; n < offsets.length; n += 1) {
    const j = i + offsets[n];
    neighbors[i * 8 + n] = mask[j] ? j : i;
  }
}

export function createField() {
  const u = new Float32Array(N * N).fill(1);
  const v = new Float32Array(N * N);
  const field = { u, v, nextU: u.slice(), nextV: v.slice() };
  const random = mulberry32(189);
  for (const [x, y] of [[32, 29], [62, 27], [51, 48], [28, 62], [70, 65]]) {
    inoculate(field, x + random() * 3, y + random() * 3, 3.6 + random() * 2);
  }
  return field;
}

export function inoculate(field: ReturnType<typeof createField>, x: number, y: number, radius = 5) {
  for (let py = Math.max(0, Math.floor(y - radius)); py < Math.min(N, y + radius); py += 1) {
    for (let px = Math.max(0, Math.floor(x - radius)); px < Math.min(N, x + radius); px += 1) {
      const i = py * N + px;
      if (!mask[i] || (px - x) ** 2 + (py - y) ** 2 > radius ** 2) continue;
      field.u[i] = Math.min(0.25, field.u[i]);
      field.v[i] = Math.max(0.53, field.v[i]);
    }
  }
}

// Split first-order step: explicit isotropic nine-point diffusion (h=1),
// then midpoint transfer U→V bounded by available U, then exact feed/removal.
// L = (4Σaxial + Σdiagonal − 20centre)/(6h²). Replacing missing neighbors
// with the centre gives zero normal flux at the rasterized dish wall.
// DT ≤ 3h²/(10 max(Du,Dv)) keeps diffusion a convex average and stable.
// Transfer is conservative and bounded by U. Feed/removal are exponential.
export function advance(field: ReturnType<typeof createField>, regime: { f: number; k: number }, steps: number) {
  const feed = Math.exp(-regime.f * DT);
  const removal = Math.exp(-(regime.f + regime.k) * DT);
  for (let step = 0; step < steps; step += 1) {
    const { u, v, nextU, nextV } = field;
    for (const i of cells) {
      const p = i * 8;
      const a = neighbors[p], b = neighbors[p + 1], c = neighbors[p + 2], d = neighbors[p + 3];
      const e = neighbors[p + 4], f = neighbors[p + 5], g = neighbors[p + 6], h = neighbors[p + 7];
      const uu = u[i] + DU * DT / 6 * (4 * (u[a] + u[b] + u[c] + u[d]) + u[e] + u[f] + u[g] + u[h] - 20 * u[i]);
      const vv = v[i] + DV * DT / 6 * (4 * (v[a] + v[b] + v[c] + v[d]) + v[e] + v[f] + v[g] + v[h] - 20 * v[i]);
      const rate = vv * vv * DT;
      const half = Math.min(uu, 0.5 * uu * rate);
      const halfV = vv + half;
      const transferred = Math.min(uu, (uu - half) * halfV * halfV * DT);
      nextU[i] = 1 - (1 - uu + transferred) * feed;
      nextV[i] = (vv + transferred) * removal;
    }
    field.u = nextU;
    field.v = nextV;
    field.nextU = u;
    field.nextV = v;
  }
}
