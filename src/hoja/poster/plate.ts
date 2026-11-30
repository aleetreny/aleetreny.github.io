import { geoGraticule, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { INK, SHEET } from '../tokens';
import { boxAt, clearOfCrease } from './geometry';
import { maps, regions } from './geography';
import { frame, nearestEdge, stampTiles } from './layout';

const n = (value: number) => value.toFixed(3);
const rect = ({ x, y, w, h }: typeof frame) => `x="${x}" y="${y}" width="${w}" height="${h}"`;

const drawMaps = (land: object, borders: object) => regions.map((region) => {
  const { projection, frame, step } = maps[region];
  const path = geoPath(projection);
  const graticule = geoGraticule().stepMajor([step, step]).stepMinor([step, step]);
  return `
    <path d="${path(land)}" fill="url(#dots)" />
    <path d="${path(borders)}" fill="none" stroke="${INK.blue}" stroke-width=".23" opacity=".48" />
    <path d="${path(graticule())}" fill="none" stroke="${INK.navy}" stroke-width=".21" opacity=".30" />
    <rect ${rect(frame)} fill="none" stroke="${INK.navy}" stroke-width=".25" />
  `;
}).join('');

const leaders = stampTiles.map(({ origin, point, label }) => {
  const end = nearestEdge(label, point);
  const originVisible = clearOfCrease(boxAt(origin, 1.8));
  const offset = Math.hypot(origin[0] - point[0], origin[1] - point[1]) > 0.1;
  const mapTie = `M${origin.map(n).join(',')}L${point.map(n).join(',')}`;
  const labelTie = `M${point.map(n).join(',')}L${end.map(n).join(',')}`;
  return `
    <path d="${mapTie}${labelTie}" fill="none" stroke="white" stroke-width="1" opacity=".85" />
    ${offset ? `<path d="${mapTie}" fill="none" stroke="${INK.navy}" stroke-width=".28" stroke-dasharray="1.5 1.1" />` : ''}
    <path d="${labelTie}" fill="none" stroke="${INK.navy}" stroke-width=".26" />
    ${originVisible && offset ? `<circle cx="${n(origin[0])}" cy="${n(origin[1])}" r=".7" fill="${INK.navy}" />` : ''}
  `;
}).join('');

// One vector plate, shared by the 16 background crops. There is no duplicate
// geographic SVG in the DOM. All text, controls, and photos remain live.
const artwork = (geography: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.w} ${SHEET.h}">
  <defs>
    <pattern id="dots" width="1.4" height="1.4" patternUnits="userSpaceOnUse">
      <circle cx=".7" cy=".7" r=".36" fill="${INK.blue}" opacity=".78" />
    </pattern>
  </defs>
  ${geography}
  <rect ${rect(frame)} fill="none" stroke="${INK.navy}" stroke-width=".3" />
  ${leaders}
</svg>`;

export async function preparePosterPlate() {
  const response = await fetch(atlasUrl);
  if (!response.ok) throw new Error('Poster atlas unavailable');
  const atlas = await response.json() as { objects: { land: object; countries: object } };
  const land = feature(atlas, atlas.objects.land);
  const borders = mesh(atlas, atlas.objects.countries, (a, b) => a !== b);
  const svg = artwork(drawMaps(land, borders));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  // Decode before showing the first face. Every crop then shares one image.
  const image = new Image();
  image.src = url;
  await image.decode();
  document.documentElement.style.setProperty('--hoja-poster-plate', `url("${url}")`);
}
