// Kleiber's 3/4 metabolic scaling law, West–Brown–Enquist fractal vascular
// allometry, and the ~1-billion-heartbeats mammal invariant for an ISO A6
// landscape plate (148 × 105 mm).
//
// Scaling laws across 8 orders of magnitude in body mass M (kg):
//   - Basal metabolic rate (Kleiber): P(M) = 3.39 · M^(3/4)  [W]
//   - Naive surface-area scaling:     P_23(M) = 3.39 · M^(2/3) [W]
//   - Resting heart rate:             HR(M) = 241 · M^(-1/4) [bpm]
//   - Wild mammal lifespan:           T(M)  = 11.8 · M^(1/4) [yr]
//   - Lifetime heartbeats:            N = HR · T · 525,600 ≈ 1.49 × 10^9 (mass-invariant M^0!)

export type MammalSpec = {
  id: string;
  es: string;
  en: string;
  /** Body mass in kg */
  massKg: number;
  /** Observed basal metabolic rate in Watts */
  bmrW: number;
  /** Typical resting heart rate in bpm */
  bpm: number;
  /** Typical lifespan in years */
  lifespanYr: number;
  /** True for modern humans who beat the wild 1B budget via medicine & sanitation */
  outlier?: boolean;
};

export const MAMMALS: readonly MammalSpec[] = [
  { id: 'shrew', es: 'Musaraña', en: 'Shrew', massKg: 0.0025, bmrW: 0.042, bpm: 835, lifespanYr: 1.6 },
  { id: 'mouse', es: 'Ratón', en: 'Mouse', massKg: 0.025, bmrW: 0.22, bpm: 560, lifespanYr: 2.6 },
  { id: 'rabbit', es: 'Conejo', en: 'Rabbit', massKg: 2.2, bmrW: 6.4, bpm: 205, lifespanYr: 9.0 },
  { id: 'dog', es: 'Perro', en: 'Dog', massKg: 16, bmrW: 27, bpm: 98, lifespanYr: 13.5 },
  { id: 'human', es: 'Humano', en: 'Human', massKg: 70, bmrW: 84, bpm: 70, lifespanYr: 80, outlier: true },
  { id: 'horse', es: 'Caballo', en: 'Horse', massKg: 500, bmrW: 365, bpm: 38, lifespanYr: 30 },
  { id: 'elephant', es: 'Elefante', en: 'Elephant', massKg: 4500, bmrW: 1920, bpm: 28, lifespanYr: 65 },
  { id: 'whale', es: 'Ballena azul', en: 'Blue whale', massKg: 140000, bmrW: 25500, bpm: 10, lifespanYr: 85 },
];

export const LOG_MASS_MIN = -3; // 1 g (10^-3 kg)
export const LOG_MASS_MAX = 5.4; // ~250 t
export const LOG_BMR_MIN = -2; // 0.01 W
export const LOG_BMR_MAX = 4.8; // ~63 kW

const MINUTES_PER_YEAR = 525_600;

/** Kleiber's 3/4-power law basal metabolic rate in Watts (Kleiber 1932: 70 kcal/day · M^0.75 ≈ 3.39 W · M^0.75). */
export function kleiberWatts(massKg: number): number {
  return 3.39 * Math.pow(Math.max(1e-4, massKg), 0.75);
}

/** Euclidean surface-area 2/3-power reference anchored at 1 kg. */
export function surfaceWatts(massKg: number): number {
  return 3.39 * Math.pow(Math.max(1e-4, massKg), 2 / 3);
}

/** Allometric resting heart rate prediction HR(M) = 241 · M^(-1/4) bpm. */
export function allometricBpm(massKg: number): number {
  return 241 * Math.pow(Math.max(1e-4, massKg), -0.25);
}

/** Allometric mammal lifespan prediction T(M) = 9.0 · M^(+1/4) yr. */
export function allometricLifespanYr(massKg: number): number {
  return 9.0 * Math.pow(Math.max(1e-4, massKg), 0.25);
}

/** Lifetime heartbeats in billions (10^9). */
export function lifetimeBillions(bpm: number, lifespanYr: number): number {
  return (bpm * lifespanYr * MINUTES_PER_YEAR) / 1e9;
}

/** Format mass neatly across 8 orders of magnitude (g / kg / t). */
export function formatMass(massKg: number): string {
  if (massKg < 1) return `${(massKg * 1000).toFixed(massKg < 0.01 ? 1 : 0)}\u2009g`;
  if (massKg < 1000) return `${massKg < 10 ? massKg.toFixed(1) : Math.round(massKg)}\u2009kg`;
  return `${(massKg / 1000).toFixed(massKg < 10_000 ? 1 : 0)}\u2009t`;
}

/** Format metabolic rate neatly (mW / W / kW). */
export function formatWatts(watts: number): string {
  if (watts < 1) return `${Math.round(watts * 1000)}\u2009mW`;
  if (watts < 1000) return `${watts < 10 ? watts.toFixed(1) : Math.round(watts)}\u2009W`;
  return `${(watts / 1000).toFixed(1)}\u2009kW`;
}
