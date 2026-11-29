// Mean astronomical coordinate transforms for the Málaga night sky.
//
// Formulas follow Jean Meeus, *Astronomical Algorithms* (2nd ed.):
// - Julian Date from UTC (Ch. 7)
// - Greenwich & Local Mean Sidereal Time (IAU 1982, Eq. 12.4)
// - Equatorial (RA, Dec) -> Horizontal (Alt, Az) (Ch. 13)
// - Azimuthal equidistant sky-dome projection with North up, East left
// - Low-precision J2000 Keplerian ephemeris for Saturn (JPL SSD)

export const MALAGA = {
  latDeg: 36.7213,
  lonDeg: -4.4214,
  label: '36°43′N 04°25′W',
} as const;

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export function normDeg(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

/** Julian Date from UTC, used as an approximation to UT1 for the chart. */
export function julianDate(date: Date): number {
  return date.getTime() / 86_400_000 + 2_440_587.5;
}

/**
 * Greenwich Mean Sidereal Time in degrees [0, 360), IAU 1982 / Meeus Eq. 12.4.
 */
export function gmstDegrees(jd: number): number {
  const d = jd - 2_451_545.0;
  const T = d / 36_525.0;
  const theta =
    280.46061837
    + 360.98564736629 * d
    + 0.000387933 * T * T
    - (T * T * T) / 38_710_000;
  return normDeg(theta);
}

/** Local Mean Sidereal Time in degrees [0, 360) for observer longitude (east +). */
export function lstDegrees(jd: number, lonDeg: number = MALAGA.lonDeg): number {
  return normDeg(gmstDegrees(jd) + lonDeg);
}

/** Format degrees (0..360) as sidereal HH:MM:SS. */
export function formatSiderealTime(lstDeg: number): string {
  const totalSec = Math.floor((normDeg(lstDeg) / 15) * 3600 + 0.5) % 86400;
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export type HorizontalCoords = {
  /** Altitude above the mathematical horizon, degrees [-90, 90]. */
  altDeg: number;
  /** Azimuth measured North = 0°, East = 90°, South = 180°, West = 270°. */
  azDeg: number;
};

/**
 * Transform equatorial (RA in decimal hours, Dec in degrees) to horizontal
 * (Altitude, Azimuth) for an observer at `latDeg` and Local Sidereal Time `lstDeg`.
 */
export function equatorialToHorizontal(
  raHours: number,
  decDeg: number,
  lstDeg: number,
  latDeg: number = MALAGA.latDeg,
): HorizontalCoords {
  const H = normDeg(lstDeg - raHours * 15) * DEG;
  const dec = decDeg * DEG;
  const lat = latDeg * DEG;

  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  // Singularity-free azimuth (North = 0°, East = 90°).
  const y = -Math.sin(H) * Math.cos(dec);
  const x = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H);
  const az = normDeg(Math.atan2(y, x) * RAD);

  return { altDeg: alt * RAD, azDeg: az };
}

/** IAU 1976 precession from mean J2000 to the mean equator and equinox of date. */
export function precessJ2000(raHours: number, decDeg: number, jd: number): { raHours: number; decDeg: number } {
  const t = (jd - 2_451_545) / 36_525;
  const arcsec = DEG / 3600;
  const zeta = t * (2306.2181 + t * (0.30188 + t * 0.017998)) * arcsec;
  const z = t * (2306.2181 + t * (1.09468 + t * 0.018203)) * arcsec;
  const theta = t * (2004.3109 + t * (-0.42665 - t * 0.041833)) * arcsec;
  const ra = raHours * 15 * DEG + zeta;
  const dec = decDeg * DEG;
  const a = Math.cos(dec) * Math.sin(ra);
  const b = Math.cos(theta) * Math.cos(dec) * Math.cos(ra) - Math.sin(theta) * Math.sin(dec);
  const c = Math.sin(theta) * Math.cos(dec) * Math.cos(ra) + Math.cos(theta) * Math.sin(dec);
  return { raHours: normDeg((Math.atan2(a, b) + z) * RAD) / 15, decDeg: Math.atan2(c, Math.hypot(a, b)) * RAD };
}

export type ProjectedPoint = {
  /** Normalized eyepiece x in [-1, 1] at edge of field (East left at zenith). */
  x: number;
  /** Normalized eyepiece y in [-1, 1] at edge of field (North up at zenith). */
  y: number;
  /** True when inside the circular field of view. */
  inFov: boolean;
  /** Angular separation from eyepiece axis, in degrees. */
  sepDeg: number;
};

/**
 * Azimuthal equidistant projection of a sky point (altDeg, azDeg) onto the
 * circular eyepiece aimed at (centerAltDeg, centerAzDeg) with total diameter `fovDeg`.
 * At (centerAltDeg = 90, centerAzDeg = 180, fovDeg = 180), this yields the
 * standard whole-sky planisphere: zenith at centre, North at top, East at left.
 */
export function projectSkyPoint(
  altDeg: number,
  azDeg: number,
  centerAltDeg: number,
  centerAzDeg: number,
  fovDeg: number,
): ProjectedPoint {
  const alt = altDeg * DEG;
  const az = azDeg * DEG;
  const alt0 = centerAltDeg * DEG;
  const az0 = centerAzDeg * DEG;
  const halfFov = Math.max(1, fovDeg / 2) * DEG;

  // ENU unit vectors (X=East, Y=North, Z=Up).
  const sx = Math.cos(alt) * Math.sin(az);
  const sy = Math.cos(alt) * Math.cos(az);
  const sz = Math.sin(alt);

  const u0x = Math.cos(alt0) * Math.sin(az0);
  const u0y = Math.cos(alt0) * Math.cos(az0);
  const u0z = Math.sin(alt0);

  // Tangent basis: `up` points toward higher altitude (or North at zenith, az0=180°).
  const upx = -Math.sin(alt0) * Math.sin(az0);
  const upy = -Math.sin(alt0) * Math.cos(az0);
  const upz = Math.cos(alt0);

  // `right` points toward increasing azimuth (West when looking South/Zenith).
  const rx = Math.cos(az0);
  const ry = -Math.sin(az0);

  const cosC = Math.max(-1, Math.min(1, sx * u0x + sy * u0y + sz * u0z));
  const c = Math.acos(cosC);
  const sinC = Math.sin(c);

  if (sinC < 1e-9) {
    return { x: 0, y: 0, inFov: cosC > 0, sepDeg: cosC > 0 ? 0 : 180 };
  }

  const dx = sx * rx + sy * ry;
  const dy = sx * upx + sy * upy + sz * upz;
  const scale = (c / sinC) / halfFov;
  const x = dx * scale;
  const y = -dy * scale;
  return { x, y, inFov: c <= halfFov + 1e-12, sepDeg: c * RAD };
}

/** Solve Kepler's equation E - e sin E = M (radians) via Newton-Raphson. */
function solveKepler(M: number, e: number): number {
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i += 1) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return E;
}

/**
 * Geometric J2000 equatorial coordinates of Saturn relative to the Earth–Moon
 * barycentre. Uses JPL SSD approximate planetary positions, Table 1 (1800–2050).
 */
export function saturnEquatorial(jd: number): { raHours: number; decDeg: number } {
  const T = (jd - 2_451_545.0) / 36_525.0;

  const helio = (el: {
    a: number; e: number; I: number; L: number; wbar: number; O: number;
  }) => {
    const w = (el.wbar - el.O) * DEG;
    const O = el.O * DEG;
    const I = el.I * DEG;
    const M = normDeg(el.L - el.wbar) * DEG;
    const E = solveKepler(M, el.e);
    const xp = el.a * (Math.cos(E) - el.e);
    const yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);

    const cosO = Math.cos(O);
    const sinO = Math.sin(O);
    const cosW = Math.cos(w);
    const sinW = Math.sin(w);
    const cosI = Math.cos(I);
    const sinI = Math.sin(I);

    const x = (cosW * cosO - sinW * sinO * cosI) * xp + (-sinW * cosO - cosW * sinO * cosI) * yp;
    const y = (cosW * sinO + sinW * cosO * cosI) * xp + (-sinW * sinO + cosW * cosO * cosI) * yp;
    const z = sinW * sinI * xp + cosW * sinI * yp;
    return { x, y, z };
  };

  const earth = helio({
    a: 1.00000261 + 0.00000562 * T,
    e: 0.01671123 - 0.00004392 * T,
    I: -0.00001531 - 0.01294668 * T,
    L: 100.46457166 + 35999.37244981 * T,
    wbar: 102.93768193 + 0.32327364 * T,
    O: 0,
  });

  const saturn = helio({
    a: 9.54149883 - 0.00003065 * T,
    e: 0.05550825 - 0.00032044 * T,
    I: 2.49424102 + 0.00451969 * T,
    L: 50.07571329 + 1222.11494724 * T,
    wbar: 92.86136063 + 0.54179478 * T,
    O: 113.63998702 - 0.25015002 * T,
  });

  // Geocentric ecliptic -> equatorial (mean obliquity ε = 23.439291°).
  const gx = saturn.x - earth.x;
  const gy = saturn.y - earth.y;
  const gz = saturn.z - earth.z;
  const eps = 23.43928 * DEG;

  const eqX = gx;
  const eqY = gy * Math.cos(eps) - gz * Math.sin(eps);
  const eqZ = gy * Math.sin(eps) + gz * Math.cos(eps);

  const dist = Math.hypot(eqX, eqY, eqZ) || 1;
  const raDeg = normDeg(Math.atan2(eqY, eqX) * RAD);
  const decDeg = Math.asin(Math.max(-1, Math.min(1, eqZ / dist))) * RAD;
  return { raHours: raDeg / 15, decDeg };
}
