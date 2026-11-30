import { geoGraticule, geoPath, type GeoProjection } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { INK } from '../tokens';
import { boxes, europeProjection, POSTER, worldProjection, type Box } from './landscape';

// One vector plate for the whole poster: coastlines, borders, graticules and
// frames. Every verso face shows its crop of the same decoded image, so the
// geography is drawn once. Text, marks and photographs stay live in the DOM.
// It is prepared after the first paint and only ever blocks the poster.

const rect = ({ x, y, w, h }: Box) => `x="${x}" y="${y}" width="${w}" height="${h}"`;
const LAND = '#e3e9f8';
const SEA = '#ffffff';

function map(projection: GeoProjection, box: Box, land: object, borders: object, step: number, detail: number) {
  const path = geoPath(projection.precision(detail));
  const graticule = geoGraticule().step([step, step]).extentMinor([[-180, -80], [180, 85]]);
  return `
    <rect ${rect(box)} fill="${SEA}" />
    <path d="${path(graticule())}" fill="none" stroke="${INK.blue}" stroke-width=".35" opacity=".22" />
    <path d="${path(land)}" fill="${LAND}" stroke="${INK.navy}" stroke-width=".45" stroke-linejoin="round" />
    <path d="${path(borders)}" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round" />
    <path d="${path(borders)}" fill="none" stroke="${INK.navy}" stroke-width=".3" opacity=".35" />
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

let prepared: Promise<void> | undefined;

export function preparePosterPlate() {
  prepared ??= (async () => {
    const response = await fetch(atlasUrl);
    if (!response.ok) throw new Error('Poster atlas unavailable');
    const atlas = await response.json() as { objects: { land: object; countries: object } };
    const land = feature(atlas as never, atlas.objects.land as never);
    const borders = mesh(atlas as never, atlas.objects.countries as never, (a, b) => a !== b);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POSTER.w} ${POSTER.h}" width="${POSTER.w * 4}" height="${POSTER.h * 4}">
      ${map(europeProjection, boxes.europe, land, borders, 10, 0.4)}
      ${map(worldProjection, boxes.world, land, borders, 30, 0.8)}
      ${europeOnWorld()}
    </svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = new Image();
    image.src = url;
    await image.decode();
    document.documentElement.style.setProperty('--hoja-poster-plate', `url("${url}")`);
  })();
  return prepared;
}
