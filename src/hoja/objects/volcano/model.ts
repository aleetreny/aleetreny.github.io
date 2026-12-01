// Volcanological magma rheology & eruption style model.
// Silica wt% (48% basalt -> 72% rhyolite) controls melt viscosity over ~6 orders
// of magnitude, bubble escape velocity (Stokes), critical failure overpressure,
// and the resulting eruption regime (Hawaiian effusive vs Strombolian vs Plinian).

export const SILICA_MIN = 48;
export const SILICA_MAX = 72;

export type EruptionStyle = 'effusive' | 'strombolian' | 'plinian';

export function clampSilica(silicaPct: number): number {
  return Math.max(SILICA_MIN, Math.min(SILICA_MAX, silicaPct));
}

/** Log10 dynamic viscosity in Pa·s as a function of SiO2 wt% (basalt ~10^1.5, rhyolite ~10^7.5). */
export function log10Viscosity(silicaPct: number): number {
  const s = clampSilica(silicaPct);
  return 1.5 + 0.25 * (s - SILICA_MIN);
}

/** Magma temperature (°C): hot mafic basalt (~1180 °C) to cooler felsic rhyolite (~820 °C). */
export function magmaTempC(silicaPct: number): number {
  const s = clampSilica(silicaPct);
  return Math.round(1180 - ((s - SILICA_MIN) / (SILICA_MAX - SILICA_MIN)) * 360);
}

/** Critical chamber overpressure (MPa) before conduit plug yields. */
export function criticalOverpressureMpa(silicaPct: number): number {
  const s = clampSilica(silicaPct);
  return 10 + 1.35 * (s - SILICA_MIN);
}

/** Normalized Stokes bubble ascent rate [0.12 .. 1.0]: fast in fluid basalt, sluggish in viscous rhyolite. */
export function bubbleRiseSpeed(silicaPct: number): number {
  const u = (clampSilica(silicaPct) - SILICA_MIN) / (SILICA_MAX - SILICA_MIN);
  return 0.14 + 0.86 * Math.pow(1 - u, 1.9);
}

/** Classify eruption style from silica composition. */
export function eruptionStyle(silicaPct: number): EruptionStyle {
  const s = clampSilica(silicaPct);
  if (s < 55) return 'effusive';
  if (s < 64) return 'strombolian';
  return 'plinian';
}

/** Approximate Volcanic Explosivity Index (VEI 1..6) for a full-pressure release. */
export function estimatedVei(silicaPct: number, pressureRatio: number): number {
  const u = (clampSilica(silicaPct) - SILICA_MIN) / (SILICA_MAX - SILICA_MIN);
  const p = Math.max(0, Math.min(1.4, pressureRatio));
  return Math.max(1, Math.min(6, Math.round(1 + u * 4.2 + (p - 0.5) * 1.4)));
}

/** Surface elevation y (mm) of the stratovolcano flank at horizontal x (mm). */
export function flankElevationY(x: number): number {
  // Crater sits at x = 57..71, y = 30.5; base meets plain at x = 6 and x = 122, y = 66.
  if (x >= 57 && x <= 71) {
    const d = Math.abs(x - 64) / 7;
    return 32.8 - d * d * 2.3;
  }
  if (x < 57) {
    const t = Math.max(0, Math.min(1, (57 - x) / 51));
    return 30.5 + 35.5 * Math.pow(t, 0.78);
  }
  const t = Math.max(0, Math.min(1, (x - 71) / 51));
  // Subtle parasitic hornito bulge on right flank around t ≈ 0.42
  const hornito = 2.6 * Math.exp(-Math.pow((t - 0.42) / 0.1, 2));
  return 30.5 + 35.5 * Math.pow(t, 0.8) - hornito;
}
