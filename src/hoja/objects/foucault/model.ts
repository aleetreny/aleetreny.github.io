// Foucault pendulum precession kinematics on a rotating Earth (sidereal day 23.9344696 h).
// Seen from directly above in the local tangent plane (North up, East right),
// the swing plane precesses clockwise in the Northern Hemisphere at Ω_F = Ω_⊕ sin(φ).

export const SIDEREAL_DAY_HOURS = 23.9344696;
export const EARTH_OMEGA_DEG_PER_HOUR = 360 / SIDEREAL_DAY_HOURS; // 15.04107°/h
export const PEG_COUNT = 24;

export type StationId = 'malaga' | 'pole' | 'equator' | 'ba';

export type Station = {
  id: StationId;
  nameEs: string;
  nameEn: string;
  latDeg: number; // positive North, negative South
  coordLabel: string;
};

export const STATIONS: Record<StationId, Station> = {
  malaga: { id: 'malaga', nameEs: 'Málaga', nameEn: 'Málaga', latDeg: 36.7213, coordLabel: '36°43′N' },
  pole: { id: 'pole', nameEs: 'Polo N', nameEn: 'N. Pole', latDeg: 90, coordLabel: '90°00′N' },
  equator: { id: 'equator', nameEs: 'Ecuador', nameEn: 'Equator', latDeg: 0, coordLabel: '00°00′' },
  ba: { id: 'ba', nameEs: 'B. Aires', nameEn: 'B. Aires', latDeg: -34.6037, coordLabel: '34°36′S' },
};

/** Precession angular rate in degrees per hour (positive = clockwise viewed from above). */
export function precessionDegPerHour(latDeg: number): number {
  return EARTH_OMEGA_DEG_PER_HOUR * Math.sin((latDeg * Math.PI) / 180);
}

/** Hours for a full 360° apparent rotation of the oscillation plane, or Infinity at the Equator. */
export function fullRotationHours(latDeg: number): number {
  const rate = Math.abs(precessionDegPerHour(latDeg));
  if (rate < 1e-6) return Infinity;
  return 360 / rate;
}

/**
 * Compute bob position (x, y) in local pit coordinates (mm from centre) at simulated hours `simHours`,
 * given initial swing heading `startAngleRad` (0 = East, -π/2 = North), oscillation phase `oscPhaseRad`,
 * maximum swing radius `ampMm`, and latitude `latDeg`.
 * Includes subtle Coriolis ellipticity proportional to sin(φ) so the trace forms a true rosette.
 */
export function foucaultBobPosition(
  simHours: number,
  oscPhaseRad: number,
  startAngleRad: number,
  latDeg: number,
  ampMm: number,
): { x: number; y: number; planeAngleRad: number } {
  // In SVG coords (x right = East, y down = South), positive angle rotates clockwise (N -> E -> S -> W),
  // matching Northern Hemisphere Foucault precession!
  const rateRadPerHour = (precessionDegPerHour(latDeg) * Math.PI) / 180;
  const planeAngleRad = startAngleRad + rateRadPerHour * simHours;
  const along = Math.cos(oscPhaseRad) * ampMm;
  // Subtle transverse Coriolis excursion (magnified slightly for graphic clarity while keeping zero at Equator)
  const sinLat = Math.sin((latDeg * Math.PI) / 180);
  const across = Math.sin(oscPhaseRad) * ampMm * 0.045 * sinLat;

  const cosP = Math.cos(planeAngleRad);
  const sinP = Math.sin(planeAngleRad);
  return {
    x: along * cosP - across * sinP,
    y: along * sinP + across * cosP,
    planeAngleRad,
  };
}

/** Peg angular azimuth in radians for peg index 0..PEG_COUNT-1 (0 = North, clockwise). */
export function pegAngleRad(index: number): number {
  return -Math.PI / 2 + (index * 2 * Math.PI) / PEG_COUNT;
}

/** Returns true if a bob at (bx, by) near radius `pegRadiusMm` strikes peg `index`. */
export function bobHitsPeg(bx: number, by: number, index: number, pegRadiusMm: number, hitTolMm = 3.2): boolean {
  const a = pegAngleRad(index);
  const px = Math.cos(a) * pegRadiusMm;
  const py = Math.sin(a) * pegRadiusMm;
  return Math.hypot(bx - px, by - py) <= hitTolMm;
}
