// Strong-acid / strong-base titration chemistry with Bromothymol Blue
// (25.0 mL of 0.100 M HCl titrated with 0.100 M NaOH, pKa = 7.10).
// Uses the exact charge-balance quadratic including Kw = 1e-14 so the
// equivalence cliff at 25.00 mL is continuous and physically exact.

export const ACID_VOL_ML = 25.0;
export const ACID_MOLARITY = 0.1;
export const BASE_MOLARITY = 0.1;
export const MAX_ADDED_ML = 40.0;
export const DROP_ML = 0.05;
export const BTB_PKA = 7.1;
const KW = 1e-14;

/** Exact pH of ACID_VOL_ML of HCl titrated with `addedMl` of NaOH. */
export function titrationPh(addedMl: number): number {
  const vb = Math.max(0, Math.min(MAX_ADDED_ML, addedMl));
  const totalVol = ACID_VOL_ML + vb;
  const excessAcid = (ACID_VOL_ML * ACID_MOLARITY - vb * BASE_MOLARITY) / totalVol;
  const hPlus = 0.5 * (excessAcid + Math.sqrt(excessAcid * excessAcid + 4 * KW));
  return Math.max(0, Math.min(14, -Math.log10(Math.max(1e-15, hPlus))));
}

/** Henderson-Hasselbalch basic (blue) fraction of Bromothymol Blue [0..1]. */
export function indicatorBasicFraction(ph: number): number {
  const ratio = Math.pow(10, ph - BTB_PKA);
  return ratio / (1 + ratio);
}

export type TitrationZone = 'acid' | 'equiv' | 'base';

export function titrationZone(ph: number): TitrationZone {
  if (ph < 6.2) return 'acid';
  if (ph <= 7.8) return 'equiv';
  return 'base';
}

// Conical 100 mL Erlenmeyer flask inner profile in object mm.
// Centre x = 44 mm; neck y = 46..61; conical body y = 61..106.5.
export const FLASK_CX = 44;
export const FLASK_TOP_Y = 46;
export const FLASK_NECK_Y = 61;
export const FLASK_BOT_Y = 106.5;

/** Inner half-width of the glass flask at vertical coordinate `y` (mm). */
export function flaskInnerHalfWidth(y: number): number {
  if (y <= FLASK_NECK_Y) return 8.1;
  if (y >= FLASK_BOT_Y - 3.5) {
    const t = Math.max(0, Math.min(1, (y - (FLASK_BOT_Y - 3.5)) / 3.5));
    const rBase = 30.2;
    return rBase - 3.2 * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
  }
  const u = (y - FLASK_NECK_Y) / (FLASK_BOT_Y - 3.5 - FLASK_NECK_Y);
  return 8.1 + u * (30.2 - 8.1);
}

/** Liquid surface y (mm) for a given total volume (25..65 mL). */
export function liquidSurfaceY(addedMl: number): number {
  const frac = Math.max(0, Math.min(1, addedMl / MAX_ADDED_ML));
  // 25 mL fills to y = 89.5 mm; 65 mL fills to y = 73.5 mm.
  return 89.5 - frac * 16.0;
}

/** Blend between three-ink RGB triples for Bromothymol Blue:
 *  acid (lime) -> equivalence (overprint emerald #0a4532) -> base (ultramarine #0c4aea). */
export function indicatorRgb(basicFrac: number, isUv: boolean): [number, number, number] {
  const f = Math.max(0, Math.min(1, basicFrac));
  // Three-ink exact palette stops
  const acid: [number, number, number] = isUv ? [218, 239, 55] : [224, 242, 86];
  const mid: [number, number, number] = isUv ? [157, 180, 246] : [10, 69, 50];
  const base: [number, number, number] = isUv ? [12, 74, 234] : [12, 74, 234];
  if (f < 0.5) {
    const t = f * 2;
    return [
      Math.round(acid[0] + (mid[0] - acid[0]) * t),
      Math.round(acid[1] + (mid[1] - acid[1]) * t),
      Math.round(acid[2] + (mid[2] - acid[2]) * t),
    ];
  }
  const t = (f - 0.5) * 2;
  return [
    Math.round(mid[0] + (base[0] - mid[0]) * t),
    Math.round(mid[1] + (base[1] - mid[1]) * t),
    Math.round(mid[2] + (base[2] - mid[2]) * t),
  ];
}
