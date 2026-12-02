import { geoGraticule, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { makeWorldProjection } from './plateGeometry';

export type Drawing = { land: string; borders: string; graticule: string };

export async function buildWorldDrawing(): Promise<Drawing> {
  const response = await fetch(atlasUrl);
  const atlas = await response.json();
  const path = geoPath(makeWorldProjection().precision(0.04));
  const land = feature(atlas as never, atlas.objects.land as never);
  const borders = mesh(atlas as never, atlas.objects.countries as never, (a, b) => a !== b);
  const graticule = geoGraticule().step([15, 15]).extentMinor([[-180, -80], [180, 85]])();
  return { land: path(land as never) ?? '', borders: path(borders as never) ?? '', graticule: path(graticule) ?? '' };
}
