import { geoAzimuthalEqualArea, geoConicConformal, geoDistance, type Projection } from 'd3-geo';
import { bi } from '../i18n';
import type { Region } from './data';
import { type Box, type Point } from './geometry';
import { SHEET } from '../tokens';

export type LonLat = [longitude: number, latitude: number];

function clip(projection: Projection, { x, y, w, h }: Box) {
  return projection.clipExtent([[x, y], [x + w, y + h]]).precision(0.18);
}

const mainFrame = { x: 22, y: 150, w: 797, h: 548 };
const mapCenter: LonLat = [13, 52];

// 46 stamps cluster in Europe and its Atlantic and Caucasus margins. The
// Lambert conformal conic keeps local angles and limits scale distortion
// between the 42° and 60° parallels. Four separately centered azimuthal
// equal-area insets keep the other clusters on the sheet at usable scales.
const europe = clip(geoConicConformal().parallels([42, 60]).rotate([-mapCenter[0], 0])
  .center([0, mapCenter[1]]).scale(795).translate([451, 416]), mainFrame);

function inset(col: number, center: LonLat, scale: number, title: ReturnType<typeof bi>, km: number) {
  const x = col * SHEET.faceW + (col === 0 ? 22 : 9);
  const right = (col + 1) * SHEET.faceW - (col === 3 ? 22 : 9);
  const frame = { x, y: 736, w: right - x, h: 134 };
  const projection = clip(geoAzimuthalEqualArea()
    .rotate([-center[0], -center[1]]).scale(scale).translate([x + frame.w / 2, 802]), frame);
  return { frame, projection, center, title, km, step: 10 };
}

export const maps = {
  europe: { frame: mainFrame, projection: europe, center: mapCenter, title: bi('Europa y alrededores', 'Europe and surroundings'), km: 500, step: 10 },
  north: inset(0, [-77, 28], 189, bi('Atlántico occidental', 'Western Atlantic'), 1000),
  south: inset(1, [-55, -37], 188, bi('Sudamérica', 'South America'), 1000),
  gulf: inset(2, [53, 25], 560, bi('Golfo Pérsico', 'Persian Gulf'), 250),
  east: inset(3, [120, 26], 163, bi('Este y Sudeste asiático', 'East and Southeast Asia'), 1000),
} satisfies Record<Region, { frame: Box; projection: Projection; center: LonLat; title: ReturnType<typeof bi>; step: number; km: number }>;

export const regions = Object.keys(maps) as Region[];
export const insetRegions = regions.filter((region) => region !== 'europe');

const EARTH_RADIUS_KM = 6371.0088;

export function groundDistance(region: Region, length: number): number {
  const { center, projection } = maps[region];
  const [x, y] = projection(center);
  return EARTH_RADIUS_KM * geoDistance(projection.invert([x - length / 2, y]), projection.invert([x + length / 2, y]));
}

/** Length in poster mm of a horizontal ground segment at the map center. */
function measureScale(region: Region) {
  let min = 0;
  let max = maps[region].frame.w;
  for (let i = 0; i < 32; i++) {
    const mid = (min + max) / 2;
    if (groundDistance(region, mid) < maps[region].km) min = mid;
    else max = mid;
  }
  return (min + max) / 2;
}

const scales = Object.fromEntries(regions.map((region) => [region, measureScale(region)]));
export const scaleLength = (region: Region): number => scales[region];

export function showCoordinate(value: number, axis: 'lon' | 'lat', lang: 'es' | 'en') {
  const negative = axis === 'lat' ? 'S' : lang === 'es' ? 'O' : 'W';
  const positive = axis === 'lat' ? 'N' : 'E';
  return value === 0 ? '0°' : `${Math.abs(value)}°${value < 0 ? negative : positive}`;
}

export type DegreeMark = { point: Point; value: number; axis: 'lon' | 'lat' };

// Intersections with the label lines just inside the north and west edges.
function intersect(lo: number, hi: number, target: number, dimension: 0 | 1, at: (value: number) => Point) {
  const increasing = at(hi)[dimension] > at(lo)[dimension];
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if ((at(mid)[dimension] < target) === increasing) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2);
}

export const degreeMarks: DegreeMark[] = [
  ...[-30, -20, -10, 0, 10, 20, 30, 40, 50].map((value) => ({
    point: intersect(20, 85, mainFrame.y + 9, 1, (lat) => europe([value, lat])),
    value, axis: 'lon' as const,
  })),
  ...[40, 50, 60].map((value) => ({
    point: intersect(-70, 13, mainFrame.x + 15, 0, (lon) => europe([lon, value])),
    value, axis: 'lat' as const,
  })),
];
