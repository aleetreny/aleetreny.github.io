// Thermodynamic phase diagram of pure water (H2O) with real physical landmarks:
//   Triple point:   T_t = 0.01 °C (273.16 K),  P_t = 611.657 Pa  (log10 P ≈ 2.7865)
//   Normal boiling: T_b = 100.0 °C,            P   = 101 325 Pa  (log10 P ≈ 5.0057)
//   Critical point: T_c = 373.946 °C (647.1 K), P_c = 22.064 MPa (log10 P ≈ 7.3437)
// Includes water's anomalous negative-slope ice-Ih melting line (dP/dT < 0).

export const TRIPLE_T = 0.01;
export const TRIPLE_LOG_P = Math.log10(611.657); // ~2.7865
export const CRITICAL_T = 373.95;
export const CRITICAL_LOG_P = Math.log10(22_064_000); // ~7.3437

export const T_MIN = -60;
export const T_MAX = 440;
export const LOG_P_MIN = 1.6; // ~40 Pa
export const LOG_P_MAX = 8.4; // ~250 MPa

export type WaterPhase = 'solid' | 'liquid' | 'gas' | 'triple' | 'supercritical';

/** Clausius-Clapeyron sublimation pressure log10(P/Pa) for T <= TRIPLE_T. */
export function sublimationLogP(tempC: number): number {
  const tk = Math.max(180, tempC + 273.15);
  const tTripleK = TRIPLE_T + 273.15;
  // ΔH_sub / (R * ln 10) ≈ 2663 K for Ice Ih -> Vapour
  return TRIPLE_LOG_P - 2663 * (1 / tk - 1 / tTripleK);
}

/** Exact IAPWS-95 Wagner-Pruss saturation vapour pressure log10(P/Pa) for
 *  TRIPLE_T <= T <= CRITICAL_T. Matches triple point (611.657 Pa), normal
 *  boiling point (101.325 kPa at 100 °C), and critical point (22.064 MPa). */
export function vaporizationLogP(tempC: number): number {
  const t = Math.max(TRIPLE_T, Math.min(CRITICAL_T, tempC));
  const tk = t + 273.15;
  const tcK = CRITICAL_T + 273.15;
  const tau = 1 - tk / tcK;
  const lnPr = (tcK / tk) * (
    -7.85951783 * tau
    + 1.84408259 * Math.pow(tau, 1.5)
    - 11.7866497 * Math.pow(tau, 3)
    + 22.6807411 * Math.pow(tau, 3.5)
    - 15.9618719 * Math.pow(tau, 4)
    + 1.80122502 * Math.pow(tau, 7.5)
  );
  return CRITICAL_LOG_P + lnPr / Math.LN10;
}

/** Anomalous negative-slope melting temperature T_m(°C) of Ice Ih for log10(P/Pa) >= TRIPLE_LOG_P.
 *  At 200 MPa (logP = 8.3), water melts near -20 °C! */
export function meltingTempC(logP: number): number {
  if (logP <= TRIPLE_LOG_P) return TRIPLE_T;
  const pMpa = Math.pow(10, logP) / 1e6;
  // Empirical Simon-Glatzel negative slope for Ice Ih up to ~210 MPa
  return TRIPLE_T - 0.074 * pMpa - 0.00014 * pMpa * pMpa;
}

export function classifyPhase(tempC: number, logP: number): WaterPhase {
  // Generous visual window around the exact triple point so visitors can hit and admire it
  if (Math.abs(tempC - TRIPLE_T) <= 13 && Math.abs(logP - TRIPLE_LOG_P) <= 0.34) {
    return 'triple';
  }
  if (tempC >= CRITICAL_T && logP >= CRITICAL_LOG_P) {
    return 'supercritical';
  }
  if (tempC < TRIPLE_T) {
    const pSub = sublimationLogP(tempC);
    if (logP < pSub) return 'gas';
    const tMelt = meltingTempC(logP);
    return tempC <= tMelt ? 'solid' : 'liquid';
  }
  if (tempC <= CRITICAL_T) {
    const pVap = vaporizationLogP(tempC);
    if (logP < pVap) return 'gas';
    const tMelt = meltingTempC(logP);
    return tempC <= tMelt ? 'solid' : 'liquid';
  }
  // Above critical T but below critical P -> gas
  return 'gas';
}

export function formatPressure(logP: number): string {
  const pa = Math.pow(10, logP);
  if (pa >= 1e6) return `${(pa / 1e6).toFixed(1)}\u2009MPa`;
  if (pa >= 1e3) return `${(pa / 1e3).toFixed(1)}\u2009kPa`;
  return `${Math.round(pa)}\u2009Pa`;
}

export type PhasePresetId = 'malaga' | 'everest' | 'triple' | 'supercritical';

export const PHASE_PRESETS: Record<PhasePresetId, { tempC: number; logP: number; es: string; en: string }> = {
  malaga: { tempC: 22, logP: Math.log10(101_325), es: 'Málaga 1 atm', en: '1 atm' },
  everest: { tempC: 74, logP: Math.log10(33_700), es: 'Everest', en: 'Everest' },
  triple: { tempC: TRIPLE_T, logP: TRIPLE_LOG_P, es: 'P. triple', en: 'Triple pt' },
  supercritical: { tempC: 405, logP: 7.72, es: 'Supercrítico', en: 'Supercrit.' },
};
