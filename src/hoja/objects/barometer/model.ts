// Aneroid barometer physics & Málaga Mediterranean wind regimes (36°43'N 04°25'W).
//   Standard sea-level pressure: 1013.25 hPa = 101 325 Pa
//   Overhead air column mass: m = P / g ≈ 10.332 tonnes per square metre.

export const P_MIN = 970; // hPa
export const P_MAX = 1040; // hPa
export const P_STD = 1013.25; // hPa
const G0 = 9.80665;

export type MalagaRegimeId = 'borrasca' | 'levante' | 'terral' | 'anticiclon';

export type MalagaRegime = {
  id: MalagaRegimeId;
  hPa: number;
  windDirDeg: number; // meteorological bearing (0 = N, 90 = E, 270 = W, 315 = NW)
  windDirLabel: string;
  windKmh: number;
  tempC: number;
  rhPct: number;
  es: string;
  en: string;
};

export const MALAGA_REGIMES: Record<MalagaRegimeId, MalagaRegime> = {
  borrasca: {
    id: 'borrasca',
    hPa: 986,
    windDirDeg: 245,
    windDirLabel: 'WSW',
    windKmh: 54,
    tempC: 17,
    rhPct: 86,
    es: 'Borrasca',
    en: 'Storm low',
  },
  levante: {
    id: 'levante',
    hPa: 1008,
    windDirDeg: 95,
    windDirLabel: 'E',
    windKmh: 26,
    tempC: 24,
    rhPct: 76,
    es: 'Levante',
    en: 'Levante',
  },
  terral: {
    id: 'terral',
    hPa: 1012,
    windDirDeg: 315,
    windDirLabel: 'NW',
    windKmh: 38,
    tempC: 39,
    rhPct: 21,
    es: 'Terral',
    en: 'Terral',
  },
  anticiclon: {
    id: 'anticiclon',
    hPa: 1031,
    windDirDeg: 140,
    windDirLabel: 'SE',
    windKmh: 9,
    tempC: 27,
    rhPct: 52,
    es: 'Anticiclón',
    en: 'Azores high',
  },
};

export function clampPressure(hPa: number): number {
  return Math.max(P_MIN, Math.min(P_MAX, hPa));
}

/** Mass of the vertical atmospheric column above 1 m² in metric tonnes. */
export function airColumnTonnesPerM2(hPa: number): number {
  return (clampPressure(hPa) * 100) / G0 / 1000;
}

/** Dial angle in degrees (0° = straight up at 1005 hPa; span -135° to +135° across 970..1040 hPa). */
export function pressureToDialDeg(hPa: number): number {
  const frac = (clampPressure(hPa) - P_MIN) / (P_MAX - P_MIN);
  return -135 + frac * 270;
}

/** Inverse mapping from pointer angle (deg where 0° = up, CW positive) to hPa. */
export function dialDegToPressure(degFromTop: number): number {
  const clamped = Math.max(-135, Math.min(135, degFromTop));
  const frac = (clamped + 135) / 270;
  return Math.round((P_MIN + frac * (P_MAX - P_MIN)) * 10) / 10;
}

/** Normalized Vidie aneroid bellows compression [0..1] (higher pressure compresses capsule). */
export function bellowsCompression(hPa: number): number {
  return (clampPressure(hPa) - P_MIN) / (P_MAX - P_MIN);
}

/** Classify barometric tendency relative to the brass reference hand. */
export function tendencyLabel(deltaHpa: number): { es: string; en: string } {
  if (deltaHpa <= -2.0) return { es: 'Bajando rápido', en: 'Falling fast' };
  if (deltaHpa <= -0.4) return { es: 'Bajando', en: 'Falling' };
  if (deltaHpa >= 2.0) return { es: 'Subiendo rápido', en: 'Rising fast' };
  if (deltaHpa >= 0.4) return { es: 'Subiendo', en: 'Rising' };
  return { es: 'Estable', en: 'Steady' };
}
