// Local type augmentation for the orthographic globe helpers in d3-geo v3.
declare module 'd3-geo' {
  export interface Projection {
    clipAngle(angle: number): this;
    rotate(angles: [number, number] | [number, number, number]): this;
  }
  export function geoOrthographic(): Projection;
  export function geoInterpolate(a: [number, number], b: [number, number]): (t: number) => [number, number];
  export function geoPath(
    projection: Projection,
    context?: CanvasRenderingContext2D | null,
  ): (geometry: object) => string | null;
}
