import { geoGraticule, geoPath, type GeoProjection } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { INK } from '../tokens';
import { boxes, europeProjection, POSTER, worldProjection, type Box } from './plateGeometry';

const rect = ({ x, y, w, h }: Box) => `x="${x}" y="${y}" width="${w}" height="${h}"`;
const LAND = '#e3e9f8';
const SEA = '#ffffff';

/** Remove zero-length segments produced when sub-0.1mm coastline vertices
 *  collapse onto the same rounded coordinate. */
function dedupePath(d: string | null): string {
  if (!d) return '';
  return d.replace(/([ML][^MLZ]+)(?:L([^MLZ]+))+/g, (seg) => {
    const parts = seg.split(/(?=[ML])/);
    const out = [parts[0]];
    let prev = parts[0].slice(1);
    for (let i = 1; i < parts.length; i++) {
      const coord = parts[i].slice(1);
      if (coord !== prev) {
        out.push(parts[i]);
        prev = coord;
      }
    }
    return out.join('');
  });
}

function map(id: string, projection: GeoProjection, box: Box, land: object, borders: object, step: number, detail: number) {
  // 0.1 mm precision in the 1189x841 poster coordinate space is sub-pixel even
  // under the loupe, while cutting plate.svg size dramatically.
  const path = geoPath(projection.precision(detail)).digits(1);
  const graticule = geoGraticule().step([step, step]).extentMinor([[-180, -80], [180, 85]]);
  const bordersPath = dedupePath(path(borders));
  return `
    <rect ${rect(box)} fill="${SEA}" />
    <path d="${dedupePath(path(graticule()))}" fill="none" stroke="${INK.blue}" stroke-width=".35" opacity=".22" />
    <path d="${dedupePath(path(land))}" fill="${LAND}" stroke="${INK.navy}" stroke-width=".45" stroke-linejoin="round" />
    <defs><path id="${id}" d="${bordersPath}" /></defs>
    <use href="#${id}" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round" />
    <use href="#${id}" fill="none" stroke="${INK.navy}" stroke-width=".3" opacity=".35" />
    <rect ${rect(box)} fill="none" stroke="${INK.navy}" stroke-width=".6" />`;
}

function europeOnWorld() {
  const path = geoPath(worldProjection).digits(1);
  const ring: [number, number][] = [];
  for (let lon = -28; lon <= 47; lon += 1) ring.push([lon, 34]);
  for (let lat = 34; lat <= 71; lat += 1) ring.push([47, lat]);
  for (let lon = 47; lon >= -28; lon -= 1) ring.push([lon, 71]);
  for (let lat = 71; lat >= 34; lat -= 1) ring.push([-28, lat]);
  return `<path d="${dedupePath(path({ type: 'Polygon', coordinates: [ring.reverse()] }))}" fill="${INK.blue}" fill-opacity=".06" stroke="${INK.blue}" stroke-width=".8" stroke-dasharray="3 2" />`;
}

export type PosterAtlas = { objects: { land: object; countries: object } };

/** The downloadable map artwork is generated offline from the same
 *  projections that place stamps and the world explorer. The large Europe map
 *  uses the 50m atlas; the compact 301x138 mm world inset uses the optional
 *  110m atlas (the full-screen WorldExplorer keeps 50m for deep zoom). */
export function buildPosterSvg(atlas: PosterAtlas, density = 4, worldAtlas: PosterAtlas = atlas) {
  const europeLand = feature(atlas as never, atlas.objects.land as never);
  const europeBorders = mesh(atlas as never, atlas.objects.countries as never, (a, b) => a !== b);
  const worldLand = feature(worldAtlas as never, worldAtlas.objects.land as never);
  const worldBorders = mesh(worldAtlas as never, worldAtlas.objects.countries as never, (a, b) => a !== b);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POSTER.w} ${POSTER.h}" width="${POSTER.w * density}" height="${POSTER.h * density}">
    ${map('europe-borders', europeProjection, boxes.europe, europeLand, europeBorders, 10, 0.4)}
    ${map('world-borders', worldProjection, boxes.world, worldLand, worldBorders, 30, 0.8)}
    ${europeOnWorld()}
  </svg>`;
}
