// The contract every object on the table honours.
//
// An object lives in its own folder, src/hoja/objects/<kind>/, with two files:
//
//   meta.ts    export const meta: ObjectMeta   (loaded eagerly: it is data)
//   index.tsx  export default function (props: ObjectProps) (loaded lazily)
//
// Nothing else is registered anywhere: ./registry.ts finds both by glob. An
// object may keep any other files it wants inside its own folder, and may
// import from src/hoja/tokens.ts, src/hoja/i18n.ts, src/hoja/table/types.ts and
// src/hoja/objects/kit/* (shared drawing helpers), never from another object.

import type { Bi, Lang } from '../i18n';
import type { TableApi } from '../table/types';

export type ClusterId = 'S1' | 'S2' | 'S3' | 'T1' | 'T2' | 'T3';

/** A dimension line drawn on hover, technical-drawing style, in object mm. */
export type Dimension =
  | { kind: 'linear'; from: [number, number]; to: [number, number]; offset: number; label: string }
  | { kind: 'diameter'; centre: [number, number]; r: number; angle: number; label: string; offset?: number }
  | { kind: 'radius'; centre: [number, number]; r: number; angle: number; label: string; offset?: number };

export type ObjectMeta = {
  kind: string;
  cluster: ClusterId;
  name: Bi;
  /** One line: what happens when you touch it. Shown on its table label. */
  caption: Bi;
  /** The exhibit card: what the thing is (and the idea behind it), and how to use it. */
  info: { what: Bi; how: Bi };
  /** Footprint at rest, in millimetres, seen from above. */
  size: { w: number; h: number };
  /** `real`: drawn at the true size of the real thing (a 1 € coin is
   *  Ø 23.25 mm). `card`: an instrument printed on an ISO card (A6–A8). */
  scale: 'real' | 'card';
  /** What the hover drawing measures. At least one per object. */
  dims: Dimension[];
  /** Runs a simulation: loaded late, paused whenever `active` is false. */
  heavy?: boolean;
  /** Reacts to the UV light (shows invisible ink, fluoresces). */
  uv?: boolean;
  /** Its whole use is one press (a switch, a toss): it works where it lies,
   *  without being brought close first. */
  direct?: boolean;
};

export type ObjectProps = {
  lang: Lang;
  /** False when off screen or behind the sheet: stop every loop. */
  active: boolean;
  /** CSS pixels per millimetre at the current zoom, for canvas resolution.
   *  Layout is in world units (1 mm = MM px, see tokens.ts); the camera
   *  scales it, so never size the DOM with this. */
  pxPerMm: number;
  reducedMotion: boolean;
  table: TableApi;
};

export type ObjectModule = { default: (props: ObjectProps) => React.ReactNode };
