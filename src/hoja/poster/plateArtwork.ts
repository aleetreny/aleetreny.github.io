import { geoGraticule, geoPath, type GeoProjection } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { INK } from '../tokens';
import { boxes, europeProjection, POSTER, worldProjection, type Box } from './plateGeometry';

const rect = ({ x, y, w, h }: Box) => `x="${x}" y="${y}" width="${w}" height="${h}"`;
const LAND = '#e3e9f8';
const SEA = '#ffffff';

function map(id: string, projection: GeoProjection, box: Box, land: object, borders: object, step: number, detail: number) {
  const path = geoPath(projection.precision(detail));
  const graticule = geoGraticule().step([step, step]).extentMinor([[-180, -80], [180, 85]]);
  const bordersPath = path(borders);
  return `
    <rect ${rect(box)} fill="${SEA}" />
    <path d="${path(graticule())}" fill="none" stroke="${INK.blue}" stroke-width=".35" opacity=".22" />
    <path d="${path(land)}" fill="${LAND}" stroke="${INK.navy}" stroke-width=".45" stroke-linejoin="round" />
    <defs><path id="${id}" d="${bordersPath}" /></defs>
    <use href="#${id}" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round" />
    <use href="#${id}" fill="none" stroke="${INK.navy}" stroke-width=".3" opacity=".35" />
    <rect ${rect(box)} fill="none" stroke="${INK.navy}" stroke-width=".6" />`;
}

function europeOnWorld() {
  const path = geoPath(worldProjection);
  const ring: [number, number][] = [];
  for (let lon = -28; lon <= 47; lon += 1) ring.push([lon, 34]);
  for (let lat = 34; lat <= 71; lat += 1) ring.push([47, lat]);
  for (let lon = 47; lon >= -28; lon -= 1) ring.push([lon, 71]);
  for (let lat = 71; lat >= 34; lat -= 1) ring.push([-28, lat]);
  return `<path d="${path({ type: 'Polygon', coordinates: [ring.reverse()] })}" fill="${INK.blue}" fill-opacity=".06" stroke="${INK.blue}" stroke-width=".8" stroke-dasharray="3 2" />`;
}

export type PosterAtlas = { objects: { land: object; countries: object } };

/** The downloadable map artwork is generated offline from the same
 *  projections that place stamps and the world explorer. */
export function buildPosterSvg(atlas: PosterAtlas, density = 4) {
  const land = feature(atlas as never, atlas.objects.land as never);
  const borders = mesh(atlas as never, atlas.objects.countries as never, (a, b) => a !== b);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POSTER.w} ${POSTER.h}" width="${POSTER.w * density}" height="${POSTER.h * density}">
    ${map('europe-borders', europeProjection, boxes.europe, land, borders, 10, 0.4)}
    ${map('world-borders', worldProjection, boxes.world, land, borders, 30, 0.8)}
    ${europeOnWorld()}
  </svg>`;
}
