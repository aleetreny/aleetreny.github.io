// The subset of the two untyped packages used by this poster.
// Coordinates and projected points are both [x, y] (longitude first).
declare module 'd3-geo' {
  type Pair = [number, number];
  export interface Projection {
    (point: Pair): Pair;
    invert(point: Pair): Pair;
    rotate(angles: Pair): this;
    center(point: Pair): this;
    parallels(angles: Pair): this;
    scale(value: number): this;
    translate(point: Pair): this;
    clipExtent(bounds: [Pair, Pair]): this;
    precision(value: number): this;
    fitExtent(extent: [Pair, Pair], object: object): this;
  }
  export type GeoProjection = Projection;

  export function geoConicConformal(): Projection;
  export function geoNaturalEarth1(): Projection;
  export function geoAzimuthalEqualArea(): Projection;
  export function geoDistance(a: Pair, b: Pair): number;
  export interface GeoPath {
    (geometry: object): string | null;
    digits(value: number): this;
  }
  export function geoPath(projection: Projection): GeoPath;
  export function geoGraticule(): {
    stepMajor(step: Pair): ReturnType<typeof geoGraticule>;
    stepMinor(step: Pair): ReturnType<typeof geoGraticule>;
    step(step: Pair): ReturnType<typeof geoGraticule>;
    extentMinor(extent: [Pair, Pair]): ReturnType<typeof geoGraticule>;
    (): object;
  };
}

declare module 'topojson-client' {
  export function feature(topology: object, object: object): object;
  export function mesh(topology: object, object: object, filter: (a: object, b: object) => boolean): object;
}
