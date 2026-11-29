// PLACEHOLDER. The poster workstream replaces this file: the verso is one A0
// poster cut into sixteen faces, E1–H4. Until then each verso face is blank
// with its code, so the engine and the face registry have something to show.

import { FONT, MM, SHEET, TINT } from '../tokens';
import { VERSO_FACES, type VersoFaceId } from '../sheet/ids';
import type { FaceDef, FaceProps } from '../faces/types';

function BlankVerso({ id }: FaceProps) {
  return (
    <div
      style={{
        width: SHEET.faceW * MM,
        height: SHEET.faceH * MM,
        background: '#fff',
        color: TINT.muted,
        fontFamily: FONT.code,
        fontSize: 4 * MM,
        padding: 14 * MM,
        boxSizing: 'border-box',
      }}
    >
      {id}
    </div>
  );
}

export const VERSO_FACE_DEFS = Object.fromEntries(
  VERSO_FACES.map((id): [VersoFaceId, FaceDef] => [id, { id, title: { es: id, en: id }, entries: [], Component: BlankVerso }]),
) as Record<VersoFaceId, FaceDef>;
