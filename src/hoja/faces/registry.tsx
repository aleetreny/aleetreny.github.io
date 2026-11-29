import { plateOf } from '../content/imposition';
import { entriesOnPlate } from '../content/model';
import { VERSO_FACE_DEFS } from '../poster/faces';
import { RECTO_FACES, type FaceId, type RectoFaceId } from '../sheet/ids';
import { RectoFace } from './RectoFace';
import type { FaceDef, FaceProps } from './types';

export const RECTO_FACE_DEFS = Object.fromEntries(
  RECTO_FACES.map((id, index) => {
    const plate = plateOf(id)!;
    const entries = entriesOnPlate(plate);
    return [id, {
      id, title: plate.title, section: plate.group, entries,
      Component: (props: FaceProps) => <RectoFace {...props} plate={plate} entries={entries} order={index + 1} />,
    } satisfies FaceDef];
  }),
) as Record<RectoFaceId, FaceDef>;

/** All 32 faces. The verso comes from the poster workstream. */
export const FACES: Record<FaceId, FaceDef> = { ...RECTO_FACE_DEFS, ...VERSO_FACE_DEFS };
