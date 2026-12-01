// Exact 2D Keplerian orbital solver for the four inner planets plus Earth's Moon.
// Solves Kepler's equation M = E - e sin(E) via Newton-Raphson iteration and computes
// geocentric apparent longitude and retrograde motion for Mars.

export type PlanetId = 'mercury' | 'venus' | 'earth' | 'mars';

export type PlanetElements = {
  id: PlanetId;
  nameEs: string;
  nameEn: string;
  symbol: string;
  /** Sidereal orbital period in Earth days. */
  periodDays: number;
  /** Semi-major axis in AU. */
  aAu: number;
  /** Visual orbital semi-major radius in mm on the orrery dial (compressed gently for readability). */
  displayR: number;
  /** Orbital eccentricity. */
  e: number;
  /** Longitude of perihelion in radians. */
  perihelionRad: number;
  /** Initial mean anomaly at day 0 in radians. */
  m0Rad: number;
  /** Planet body radius in mm. */
  bodyR: number;
};

export const INNER_PLANETS: readonly PlanetElements[] = [
  {
    id: 'mercury',
    nameEs: 'Mercurio',
    nameEn: 'Mercury',
    symbol: '☿',
    periodDays: 87.969,
    aAu: 0.3871,
    displayR: 11.5,
    e: 0.2056,
    perihelionRad: 1.35,
    m0Rad: 0.4,
    bodyR: 1.35,
  },
  {
    id: 'venus',
    nameEs: 'Venus',
    nameEn: 'Venus',
    symbol: '♀',
    periodDays: 224.701,
    aAu: 0.7233,
    displayR: 18.5,
    e: 0.0068,
    perihelionRad: 2.29,
    m0Rad: 1.15,
    bodyR: 1.9,
  },
  {
    id: 'earth',
    nameEs: 'Tierra',
    nameEn: 'Earth',
    symbol: '⊕',
    periodDays: 365.256,
    aAu: 1.0,
    displayR: 25.8,
    e: 0.0167,
    perihelionRad: 1.79,
    m0Rad: 0.15,
    bodyR: 2.15,
  },
  {
    id: 'mars',
    nameEs: 'Marte',
    nameEn: 'Mars',
    symbol: '♂',
    periodDays: 686.98,
    aAu: 1.5237,
    displayR: 34.0,
    e: 0.0934,
    perihelionRad: 5.86,
    m0Rad: -0.35,
    bodyR: 1.75,
  },
];

export const MOON_PERIOD_DAYS = 27.3217;

/** Solve Kepler's equation M = E - e sin(E) for eccentric anomaly E in radians. */
export function solveKepler(meanAnomaly: number, e: number): number {
  const m = ((meanAnomaly % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let E = e < 0.8 ? m : Math.PI;
  for (let i = 0; i < 8; i++) {
    const f = E - e * Math.sin(E) - m;
    const fp = 1 - e * Math.cos(E);
    const step = f / fp;
    E -= step;
    if (Math.abs(step) < 1e-9) break;
  }
  return E;
}

/** Heliocentric planar position (x, y) in mm (scaled by `displayR`) and AU at `day`. */
export function planetPosition(planet: PlanetElements, day: number): {
  x: number;
  y: number;
  auX: number;
  auY: number;
  trueAnomaly: number;
} {
  const meanAnomaly = planet.m0Rad + (2 * Math.PI * day) / planet.periodDays;
  const E = solveKepler(meanAnomaly, planet.e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sqrtOneMinusESq = Math.sqrt(1 - planet.e * planet.e);
  const localX = cosE - planet.e;
  const localY = sqrtOneMinusESq * sinE;
  const trueAnomaly = Math.atan2(localY, localX);

  // Rotate by perihelion longitude (counterclockwise in astro coords -> minus y in SVG)
  const cosW = Math.cos(planet.perihelionRad);
  const sinW = Math.sin(planet.perihelionRad);
  const rx = localX * cosW - localY * sinW;
  const ry = localX * sinW + localY * cosW;

  return {
    x: rx * planet.displayR,
    y: -ry * planet.displayR,
    auX: rx * planet.aAu,
    auY: -ry * planet.aAu,
    trueAnomaly,
  };
}

/** True geocentric ecliptic longitude of Mars as seen from Earth (in radians, CCW positive). */
export function marsGeocentricLongitude(day: number): number {
  const earth = planetPosition(INNER_PLANETS[2], day);
  const mars = planetPosition(INNER_PLANETS[3], day);
  // Note SVG y is flipped, so astro y = -auY
  return Math.atan2(-(mars.auY - earth.auY), mars.auX - earth.auX);
}

/** True if Mars is currently in apparent retrograde motion (geocentric longitude decreasing). */
export function isMarsRetrograde(day: number): boolean {
  const dt = 0.5;
  const a1 = marsGeocentricLongitude(day - dt);
  const a2 = marsGeocentricLongitude(day + dt);
  let diff = a2 - a1;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return diff < 0;
}

/** Precompute an orbit ellipse contour in display mm for crisp drawing. */
export function orbitContour(planet: PlanetElements, steps = 96): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const day = (i / steps) * planet.periodDays;
    const p = planetPosition(planet, day);
    pts.push({ x: p.x, y: p.y });
  }
  return pts;
}
