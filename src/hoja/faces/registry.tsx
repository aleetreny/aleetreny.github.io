// PLACEHOLDER for the recto. The faces workstream replaces the recto part of
// this file with the real faces (see src/hoja/content/imposition.ts); the
// verso always comes from the poster workstream. Until then every recto face
// is a numbered blank so the engine has something to fold.

import { FONT, INK, MM, SHEET, TINT } from '../tokens';
import { RECTO_FACES, cellOf, type FaceId, type RectoFaceId } from '../sheet/ids';
import { VERSO_FACE_DEFS } from '../poster/faces';
import type { FaceDef, FaceProps } from './types';

function Blank({ id }: FaceProps) {
  const { side } = cellOf(id);
  return (
    <div
      style={{
        width: SHEET.faceW * MM,
        height: SHEET.faceH * MM,
        boxSizing: 'border-box',
        padding: 14 * MM,
        background: '#fff',
        color: INK.navy,
        fontFamily: FONT.display,
        border: `${0.25 * MM}px solid ${TINT.line}`,
      }}
    >
      <div style={{ fontSize: 60 * MM, lineHeight: 1, fontWeight: 600 }}>{id}</div>
      <div style={{ fontFamily: FONT.code, fontSize: 3 * MM, color: TINT.muted }}>{side}</div>
    </div>
  );
}

const RECTO = Object.fromEntries(
  RECTO_FACES.map((id): [RectoFaceId, FaceDef] => [id, { id, title: { es: id, en: id }, entries: [], Component: Blank }]),
) as Record<RectoFaceId, FaceDef>;

/** All 32 faces. The verso always comes from src/hoja/poster/faces.tsx. */
export const FACES: Record<FaceId, FaceDef> = { ...RECTO, ...VERSO_FACE_DEFS };
