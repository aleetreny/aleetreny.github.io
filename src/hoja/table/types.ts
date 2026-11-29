// The table: the surface the sheet and every object lie on.
//
// Objects never talk to each other directly. Anything one object does to the
// world (the UV switch changing the light, the paint gun leaving ink, the die
// suggesting where to go) goes through this interface, which the shell
// provides. In a lab page a stub provides it (./stub.ts).
//
// Coordinates are table millimetres: origin at the sheet's top-left corner
// when the sheet lies fully open, recto up; x to the right, y down.

import type { FaceId } from '../sheet/ids';
import type { InkName } from '../tokens';

export type Light = 'day' | 'uv';

export type Vec2 = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

/** A vector description of what is on the table right now, for anything that
 *  wants to "see" it (the camera, the telescope): no pixels, only geometry. */
export type TableSnapshot = {
  /** Visible faces as quads in table mm, painter's order (first = lowest). */
  faces: Array<{ id: FaceId; quad: [Vec2, Vec2, Vec2, Vec2]; title: string; shade: number }>;
  /** Objects as their footprints in table mm. */
  objects: Array<{ kind: string; rect: Rect; label: string }>;
  /** The camera's view of the table in table mm. */
  view: Rect;
  light: Light;
};

export type Splat = { id: string; at: Vec2; r: number; ink: InkName; seed: number; face?: FaceId };

export type TableEvent =
  | { type: 'light'; light: Light }
  | { type: 'splat'; splat: Splat }
  | { type: 'shake'; strength: number }
  | { type: 'suggest'; target: { face?: FaceId; slug?: string } }
  | { type: 'custom'; name: string; detail?: unknown };

export type TableApi = {
  readonly light: Light;
  setLight(light: Light): void;
  /** Leave ink at a table point. The shell decides what it lands on (a face,
   *  an object, the bare table) and keeps it for the session. */
  splat(at: Vec2, ink: InkName, r: number): void;
  readonly splats: readonly Splat[];
  snapshot(): TableSnapshot;
  /** Ask the shell to take the visitor somewhere (a face, an entry). It may
   *  decline; it never teleports without the visitor having asked. */
  suggest(target: { face?: FaceId; slug?: string }): void;
  emit(event: TableEvent): void;
  on<T extends TableEvent['type']>(type: T, listener: (event: Extract<TableEvent, { type: T }>) => void): () => void;
};
