// Saturn's ring system: Keplerian differential rotation ω(r) = ω₀ · r^(-3/2),
// Mimas 2:1 Cassini Division Lindblad resonance, and fluid Roche limit tidal
// disruption of an icy moonlet.
//
// All radii are normalized to Saturn's equatorial radius R_S = 1 (58 232 km).

import { mulberry32 } from '../../../lib/world/rng';

export const RHO_SATURN = 687; // kg/m³ (less dense than water!)
export const RHO_ICE_MOON = 920; // kg/m³

/** Fluid Roche limit d_R = 2.44 · R_S · (ρ_S / ρ_m)^(1/3) ≈ 2.214 R_S. */
export const ROCHE_LIMIT_RS = 2.44 * (RHO_SATURN / RHO_ICE_MOON) ** (1 / 3);

/** Mimas semi-major axis in Saturn radii (185 539 km / 58 232 km ≈ 3.186 R_S). */
export const MIMAS_RADIUS_RS = 3.075;

/** Exact 2:1 orbital period resonance with Mimas: r = 2^(-2/3) * r_Mimas ≈ 1.937 R_S
 *  (the inner edge of the Cassini Division!). */
export const CASSINI_RESONANCE_RS = MIMAS_RADIUS_RS * 2 ** (-2 / 3);

export const RING_BANDS = {
  cInner: 1.24,
  cOuter: 1.53,
  bInner: 1.53,
  bOuter: 1.95,
  cassiniInner: 1.95,
  cassiniOuter: 2.025,
  aInner: 2.025,
  aOuter: 2.27,
} as const;

/** Kepler's third law angular velocity ω(r) ∝ r^(-3/2), scaled for smooth real-time display. */
export function keplerOmega(radiusRs: number, baseOmega = 1.65): number {
  return baseOmega * Math.max(0.8, radiusRs) ** -1.5;
}

/** Orbital period in hours (Saturn surface Kepler period ≈ 4.18 h -> T(r) = 4.18 * r^(3/2)). */
export function orbitalPeriodHours(radiusRs: number): number {
  return 4.18 * Math.max(1, radiusRs) ** 1.5;
}

/** Tidal disruption index in [0, 1]: 0 outside Roche limit, approaches 1 deep inside. */
export function tidalDisruption(moonRadiusRs: number): number {
  if (moonRadiusRs >= ROCHE_LIMIT_RS) return 0;
  return Math.min(1, (ROCHE_LIMIT_RS - moonRadiusRs) / 0.45);
}

export type RingParticle = {
  r: number;
  theta0: number;
  omega: number;
  band: 'C' | 'B' | 'A';
  size: number;
};

/** Build deterministic icy ring particles respecting the real Cassini Division gap. */
export function createRingParticles(count = 460): RingParticle[] {
  const rng = mulberry32(16101675);
  const particles: RingParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const u = rng();
    let r: number;
    let band: 'C' | 'B' | 'A';
    if (u < 0.14) {
      band = 'C';
      r = RING_BANDS.cInner + rng() * (RING_BANDS.cOuter - RING_BANDS.cInner);
    } else if (u < 0.68) {
      band = 'B';
      r = RING_BANDS.bInner + rng() * (RING_BANDS.bOuter - RING_BANDS.bInner);
    } else {
      band = 'A';
      r = RING_BANDS.aInner + rng() * (RING_BANDS.aOuter - RING_BANDS.aInner);
    }
    particles.push({
      r,
      theta0: rng() * Math.PI * 2,
      omega: keplerOmega(r),
      band,
      size: band === 'B' ? 0.34 + rng() * 0.24 : 0.25 + rng() * 0.2,
    });
  }
  return particles;
}

export type MoonFragment = {
  dr: number;
  dTheta: number;
  size: number;
};

export function createMoonFragments(count = 26): MoonFragment[] {
  const rng = mulberry32(184805);
  return Array.from({ length: count }, (_, i) => {
    const u = (i / (count - 1)) * 2 - 1;
    return {
      dr: u * 0.095 + (rng() - 0.5) * 0.025,
      dTheta: (rng() - 0.5) * 0.06,
      size: 0.36 + (1 - Math.abs(u)) * 0.35,
    };
  });
}
