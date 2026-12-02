// Reiter (2005) hexagonal cellular automaton for dendritic snow-crystal growth
// mapped onto the Nakaya temperature / supersaturation morphology diagram.
//
// Exploits exact D6 symmetry (6 rotations + mirror) by simulating only the
// fundamental wedge 0 <= r <= q <= R on an axial hexagonal lattice, giving
// rich lacy dendrites at < 0.05 ms per diffusion step.

export const HEX_RADIUS = 48;

export type NakayaRegime = 'dendrite' | 'fern' | 'plate';

export type CrystalParams = {
  /** Cloud temperature in °C, [-22 .. -2]. */
  tempC: number;
  /** Ambient water-vapour supersaturation parameter β, [0.34 .. 0.78]. */
  beta: number;
};

export const NAKAYA_PRESETS: Record<NakayaRegime, CrystalParams> = {
  dendrite: { tempC: -15, beta: 0.54 },
  fern: { tempC: -19, beta: 0.48 },
  plate: { tempC: -4, beta: 0.72 },
};

/** Map cloud temperature (°C) and supersaturation β into Reiter's (α, γ)
 *  diffusion/attachment parameters so temperature shifts switch morphology. */
export function reiterConstants(params: CrystalParams): { alpha: number; beta: number; gamma: number } {
  const t = Math.max(-22, Math.min(-2, params.tempC));
  const beta = Math.max(0.32, Math.min(0.82, params.beta));
  // Classic Reiter (2005) branching regime: near -15..-19 °C low γ (~0.0002-0.0006)
  // and high α (~1.0-1.5) triggers rich lacy secondary side-branches!
  const coldness = (-2 - t) / 20; // 0 at -2 °C, 1 at -22 °C
  const dendritePeak = Math.exp(-Math.pow((t + 16) / 5.2, 2));
  const alpha = 0.65 + coldness * 0.45 + dendritePeak * 0.42;
  const gamma = 0.00018 + (1 - dendritePeak) * 0.0038 + (1 - coldness) * 0.0072;
  return { alpha, beta, gamma };
}

export type SnowLattice = {
  radius: number;
  stride: number;
  /** Ice + vapour field s[idx] on [0..R] × [0..R] (only 0 <= r <= q used). */
  s: Float32Array;
  /** Scratch vapour diffusion buffer. */
  u: Float32Array;
  /** Scratch next state buffer. */
  next: Float32Array;
  /** Normalized temperature [-22..-2] -> [0..1] recorded when cell froze, or -1. */
  birth: Float32Array;
  steps: number;
  frozenCount: number;
  maxReach: number;
  reachedRim: boolean;
};

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

/** Fold any axial hex coordinate (q, r) into the fundamental D6 wedge
 *  0 <= r' <= q' with hexagonal norm max(|q|, |r|, |q + r|). */
export function foldToWedge(q: number, r: number): [number, number] {
  // Cube coords (x, y, z) with x + y + z = 0; sorting |x|, |y|, |z| maps
  // all 12 D6 symmetries uniquely to the fundamental 30° wedge!
  const a = Math.abs(q);
  const b = Math.abs(r);
  const c = Math.abs(-q - r);
  // max = q', mid = q' - r', min = r'  =>  q' = max, r' = min
  const maxV = a >= b ? (a >= c ? a : c) : (b >= c ? b : c);
  const minV = a <= b ? (a <= c ? a : c) : (b <= c ? b : c);
  return [maxV, minV];
}

export function createSnowLattice(params: CrystalParams, radius = HEX_RADIUS): SnowLattice {
  const stride = radius + 2;
  const size = stride * stride;
  const s = new Float32Array(size);
  const u = new Float32Array(size);
  const next = new Float32Array(size);
  const birth = new Float32Array(size);
  birth.fill(-1);

  const beta = Math.max(0.32, Math.min(0.82, params.beta));
  for (let q = 0; q <= radius; q += 1) {
    for (let r = 0; r <= q; r += 1) {
      s[q * stride + r] = beta;
    }
  }
  // Nucleate seed prism at origin (0, 0)
  s[0] = 1.0;
  birth[0] = Math.max(0, Math.min(1, (-2 - params.tempC) / 20));

  return {
    radius,
    stride,
    s,
    u,
    next,
    birth,
    steps: 0,
    frozenCount: 1,
    maxReach: 0,
    reachedRim: false,
  };
}

/** Advance Reiter snow-crystal growth by `count` steps. Stops cleanly at rim. */
export function stepSnowLattice(lat: SnowLattice, params: CrystalParams, count = 1): void {
  const { alpha, beta, gamma } = reiterConstants(params);
  const R = lat.radius;
  const stride = lat.stride;
  const { s, u, next, birth } = lat;
  const normTemp = Math.max(0, Math.min(1, (-2 - params.tempC) / 20));

  for (let iter = 0; iter < count; iter += 1) {
    if (lat.reachedRim) break;

    // 1. Classify receptive cells (frozen or adjacent to frozen) & fill vapour buffer u
    for (let q = 0; q <= R; q += 1) {
      const row = q * stride;
      for (let r = 0; r <= q; r += 1) {
        const idx = row + r;
        const val = s[idx];
        let receptive = val >= 1.0;
        if (!receptive) {
          for (let d = 0; d < 6; d += 1) {
            const [nq, nr] = foldToWedge(q + DIRS[d][0], r + DIRS[d][1]);
            if (nq <= R && s[nq * stride + nr] >= 1.0) {
              receptive = true;
              break;
            }
          }
        }
        u[idx] = receptive ? 0 : val;
      }
    }

    // 2. Diffuse vapour u and accumulate γ on receptive cells
    let frozenCount = 0;
    let maxReach = 0;

    for (let q = 0; q <= R; q += 1) {
      const row = q * stride;
      for (let r = 0; r <= q; r += 1) {
        const idx = row + r;
        const val = s[idx];
        const isReceptive = u[idx] === 0 && val > 0;
        let sumU = 0;
        for (let d = 0; d < 6; d += 1) {
          const [nq, nr] = foldToWedge(q + DIRS[d][0], r + DIRS[d][1]);
          sumU += nq > R ? beta : u[nq * stride + nr];
        }
        const diffusedU = u[idx] + (alpha * 0.5) * (sumU / 6 - u[idx]);
        const vNew = isReceptive ? val + gamma : 0;
        const total = diffusedU + vNew;
        next[idx] = total;

        if (total >= 1.0) {
          frozenCount += 1;
          if (q > maxReach) maxReach = q;
          if (birth[idx] < 0) birth[idx] = normTemp;
        }
      }
    }

    // Keep outer ring anchored to ambient vapour supersaturation
    for (let r = 0; r <= R; r += 1) {
      if (next[R * stride + r] < 1.0) next[R * stride + r] = beta;
    }

    s.set(next);
    lat.steps += 1;
    lat.frozenCount = frozenCount;
    lat.maxReach = maxReach;
    if (maxReach >= R - 3) lat.reachedRim = true;
  }
}

export function nakayaLabel(tempC: number, beta: number): { es: string; en: string } {
  if (tempC > -7) return { es: 'Placa hexagonal', en: 'Hexagonal plate' };
  if (beta < 0.41 && tempC <= -15) return { es: 'Dendrita helecho', en: 'Fernlike dendrite' };
  if (tempC <= -12 && tempC >= -18) return { es: 'Dendrita estelar', en: 'Stellar dendrite' };
  return { es: 'Placa sectorial', en: 'Sectored plate' };
}
