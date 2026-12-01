// Spherical geometry and navigation calculations from Málaga (AGP) to
// destinations in Alejandro's travel passport. Compares exact great-circle
// geodesics against flat-map (Mercator rhumb / loxodrome) paths.

import { geoDistance, geoInterpolate } from 'd3-geo';

export const EARTH_RADIUS_KM = 6371.0088;
export const CRUISE_KMH = 870;
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export type LonLat = [number, number];

export const MALAGA: { code: string; coords: LonLat; es: string; en: string } = {
  code: 'AGP',
  coords: [-4.4214, 36.7213],
  es: 'Málaga',
  en: 'Málaga',
};

export type DestinationId =
  | 'tokyo'
  | 'asuncion'
  | 'miami'
  | 'reykjavik'
  | 'istanbul'
  | 'stockholm';

export type Destination = {
  id: DestinationId;
  code: string;
  es: string;
  en: string;
  coords: LonLat;
};

export const DESTINATIONS: readonly Destination[] = [
  { id: 'tokyo', code: 'TYO', es: 'Tokio', en: 'Tokyo', coords: [139.69, 35.69] },
  { id: 'asuncion', code: 'ASU', es: 'Asunción', en: 'Asunción', coords: [-57.58, -25.26] },
  { id: 'miami', code: 'MIA', es: 'Miami', en: 'Miami', coords: [-80.19, 25.77] },
  { id: 'reykjavik', code: 'KEF', es: 'Reikiavik', en: 'Reykjavík', coords: [-21.9, 64.15] },
  { id: 'istanbul', code: 'IST', es: 'Estambul', en: 'Istanbul', coords: [28.98, 41.01] },
  { id: 'stockholm', code: 'ARN', es: 'Estocolmo', en: 'Stockholm', coords: [18.07, 59.33] },
];

export type RouteMetrics = {
  geodesicKm: number;
  rhumbKm: number;
  savedKm: number;
  initialBearingDeg: number;
  maxLatDeg: number;
  flightHours: number;
  midpoint: LonLat;
  geodesicPoints: LonLat[];
  rhumbPoints: LonLat[];
};

export function greatCircleKm(a: LonLat, b: LonLat): number {
  return geoDistance(a, b) * EARTH_RADIUS_KM;
}

export function initialBearingDeg(a: LonLat, b: LonLat): number {
  const lon1 = a[0] * DEG;
  const lat1 = a[1] * DEG;
  const lon2 = b[0] * DEG;
  const lat2 = b[1] * DEG;
  const dLon = lon2 - lon1;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * RAD) + 360) % 360;
}

/** Exact Mercator loxodrome (constant-bearing straight line on a flat map) distance in km. */
export function rhumbLineKm(a: LonLat, b: LonLat): number {
  const lat1 = a[1] * DEG;
  const lat2 = b[1] * DEG;
  const dLat = lat2 - lat1;
  let dLon = Math.abs(b[0] - a[0]) * DEG;
  if (dLon > Math.PI) dLon = 2 * Math.PI - dLon;

  const dPsi = Math.log(Math.tan(Math.PI / 4 + lat2 / 2) / Math.tan(Math.PI / 4 + lat1 / 2));
  const q = Math.abs(dPsi) > 1e-10 ? dLat / dPsi : Math.cos(lat1);
  return Math.hypot(dLat, q * dLon) * EARTH_RADIUS_KM;
}

/** Sample Mercator straight line in lon/lat space (shortest longitudinal direction). */
export function sampleRhumbLine(a: LonLat, b: LonLat, segments = 48): LonLat[] {
  let dLon = b[0] - a[0];
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;

  const mercY = (latDeg: number) => Math.log(Math.tan(Math.PI / 4 + (latDeg * DEG) / 2));
  const invMercY = (y: number) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * RAD;
  const y1 = mercY(a[1]);
  const y2 = mercY(b[1]);

  const pts: LonLat[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let lon = a[0] + dLon * t;
    if (lon > 180) lon -= 360;
    if (lon < -180) lon += 360;
    const lat = invMercY(y1 + (y2 - y1) * t);
    pts.push([lon, lat]);
  }
  return pts;
}

export function computeRoute(dest: Destination, segments = 64): RouteMetrics {
  const a = MALAGA.coords;
  const b = dest.coords;
  const geodesicKm = greatCircleKm(a, b);
  const rhumbKm = Math.max(geodesicKm, rhumbLineKm(a, b));
  const savedKm = Math.max(0, rhumbKm - geodesicKm);
  const interp = geoInterpolate(a, b);

  const geodesicPoints: LonLat[] = [];
  let maxLatDeg = -90;
  for (let i = 0; i <= segments; i++) {
    const pt = interp(i / segments) as LonLat;
    geodesicPoints.push(pt);
    if (pt[1] > maxLatDeg) maxLatDeg = pt[1];
  }

  return {
    geodesicKm,
    rhumbKm,
    savedKm,
    initialBearingDeg: initialBearingDeg(a, b),
    maxLatDeg,
    flightHours: geodesicKm / CRUISE_KMH,
    midpoint: interp(0.5) as LonLat,
    geodesicPoints,
    rhumbPoints: sampleRhumbLine(a, b, 48),
  };
}

export function wrapLon(lon: number): number {
  let v = ((lon + 180) % 360 + 360) % 360 - 180;
  if (v === -180) v = 180;
  return v;
}

export function clampLat(lat: number): number {
  return Math.max(-72, Math.min(72, lat));
}
