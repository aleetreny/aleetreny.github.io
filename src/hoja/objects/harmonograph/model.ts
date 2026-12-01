// Coupled damped 4-oscillator Victorian harmonograph equations.
// Musical frequency ratios (3:2 Fifth, 2:1 Octave, 4:3 Fourth, 5:4 Third) with
// slight detuning produce precessing Guilloché envelopes as damping decays amplitude.

export type IntervalId = 'fifth' | 'octave' | 'fourth' | 'third';

export type HarmonographPreset = {
  id: IntervalId;
  ratioLabel: string;
  nameEs: string;
  nameEn: string;
  /** Frequencies in Hz (scaled to smooth drawing speed). */
  f1: number;
  f2: number;
  f3: number;
  f4: number;
  /** Initial phases in radians. */
  p1: number;
  p2: number;
  p3: number;
  p4: number;
  /** Damping rates (1/s). */
  d1: number;
  d2: number;
  d3: number;
  d4: number;
  /** Relative amplitudes (normalized to sum <= 1). */
  a1: number;
  a2: number;
  a3: number;
  a4: number;
};

export const HARMONOGRAPH_PRESETS: Record<IntervalId, HarmonographPreset> = {
  fifth: {
    id: 'fifth',
    ratioLabel: '3:2',
    nameEs: 'Quinta 3:2',
    nameEn: 'Fifth 3:2',
    f1: 3.008, f2: 2.0, f3: 2.005, f4: 3.0,
    p1: 0.35, p2: 1.57, p3: 0.0, p4: 1.2,
    d1: 0.036, d2: 0.028, d3: 0.032, d4: 0.038,
    a1: 0.62, a2: 0.36, a3: 0.62, a4: 0.36,
  },
  octave: {
    id: 'octave',
    ratioLabel: '2:1',
    nameEs: 'Octava 2:1',
    nameEn: 'Octave 2:1',
    f1: 2.007, f2: 1.0, f3: 1.004, f4: 2.0,
    p1: 0.25, p2: 1.57, p3: 0.85, p4: 0.1,
    d1: 0.034, d2: 0.03, d3: 0.031, d4: 0.036,
    a1: 0.64, a2: 0.34, a3: 0.64, a4: 0.34,
  },
  fourth: {
    id: 'fourth',
    ratioLabel: '4:3',
    nameEs: 'Cuarta 4:3',
    nameEn: 'Fourth 4:3',
    f1: 4.009, f2: 3.0, f3: 3.006, f4: 4.0,
    p1: 0.6, p2: 1.4, p3: 0.15, p4: 2.0,
    d1: 0.038, d2: 0.03, d3: 0.034, d4: 0.037,
    a1: 0.6, a2: 0.38, a3: 0.6, a4: 0.38,
  },
  third: {
    id: 'third',
    ratioLabel: '5:4',
    nameEs: 'Tercera 5:4',
    nameEn: 'Third 5:4',
    f1: 5.01, f2: 4.0, f3: 4.007, f4: 5.0,
    p1: 0.2, p2: 1.7, p3: 0.7, p4: 0.4,
    d1: 0.04, d2: 0.033, d3: 0.036, d4: 0.041,
    a1: 0.58, a2: 0.4, a3: 0.58, a4: 0.4,
  },
};

export const MAX_DRAW_SECONDS = 32;

/** Evaluate stylus coordinates (x, y) in mm relative to platter centre at time `t` (seconds). */
export function evaluateHarmonograph(
  preset: HarmonographPreset,
  t: number,
  radiusMm: number,
  phaseShiftX = 0,
  phaseShiftY = 0,
): { x: number; y: number; ampFraction: number } {
  const e1 = Math.exp(-preset.d1 * t);
  const e2 = Math.exp(-preset.d2 * t);
  const e3 = Math.exp(-preset.d3 * t);
  const e4 = Math.exp(-preset.d4 * t);

  const w = Math.PI * 2 * 0.52; // base angular speed for graceful stroke cadence
  const nx = preset.a1 * Math.sin(w * preset.f1 * t + preset.p1 + phaseShiftX) * e1
    + preset.a2 * Math.sin(w * preset.f2 * t + preset.p2) * e2;
  const ny = preset.a3 * Math.sin(w * preset.f3 * t + preset.p3 + phaseShiftY) * e3
    + preset.a4 * Math.sin(w * preset.f4 * t + preset.p4) * e4;

  return {
    x: nx * radiusMm,
    y: ny * radiusMm,
    ampFraction: 0.5 * (e1 + e3),
  };
}
