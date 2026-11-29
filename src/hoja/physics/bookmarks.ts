import { ALL_FACES, type FaceId } from '../sheet/ids';
import { CORNERS, type Corner } from './dogEarMath';
import type { Point } from './geometry';

export type Bookmark = { faceId: FaceId; corner: Corner; target: Point };
export type CreaseRecord = { folds: number; target: Point };
export type FoldRecord = { bookmark: Bookmark | null; creases: Partial<Record<Corner, CreaseRecord>> };

const prefix = 'hoja.dog-ear.v1.';
const session = new Map<FaceId, FoldRecord>();

function isPoint(value: unknown): value is Point {
  return typeof value === 'object' && value !== null && 'x' in value && 'y' in value
    && typeof value.x === 'number' && typeof value.y === 'number'
    && Number.isFinite(value.x) && Number.isFinite(value.y);
}

export function loadFolds(faceId: FaceId): FoldRecord {
  try {
    const raw = session.get(faceId) ?? JSON.parse(window.localStorage.getItem(prefix + faceId) ?? 'null');
    const bookmark = CORNERS.includes(raw?.bookmark?.corner) && isPoint(raw.bookmark.target)
      ? { faceId, corner: raw.bookmark.corner as Corner, target: raw.bookmark.target }
      : null;
    const creases: FoldRecord['creases'] = {};
    for (const corner of CORNERS) {
      const crease = raw?.creases?.[corner];
      if (Number.isSafeInteger(crease?.folds) && crease.folds > 0 && isPoint(crease.target)) creases[corner] = crease;
    }
    return { bookmark, creases };
  } catch {
    return { bookmark: null, creases: {} };
  }
}

export function saveFolds(faceId: FaceId, record: FoldRecord) {
  try {
    window.localStorage.setItem(prefix + faceId, JSON.stringify(record));
    session.delete(faceId);
  } catch {
    // A blocked storage jar still leaves this session's fold usable.
    session.set(faceId, record);
  }
}

export function listBookmarks(): Bookmark[] {
  return ALL_FACES.flatMap((faceId) => {
    const { bookmark } = loadFolds(faceId);
    return bookmark ? [bookmark] : [];
  });
}
