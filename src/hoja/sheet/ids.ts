// How the 32 faces of the sheet are named.
//
// The sheet is a 4 × 4 grid of panels. Each panel has two faces: the recto
// (side A, "lo profesional") and the verso (side B, "lo demás").
//
// Recto faces are named as on a map seen from the recto: columns A–D from left
// to right, rows 1–4 from top to bottom. The sheet turns over about its
// vertical axis, so seen from the verso the columns run the other way; verso
// faces are named E–H from left to right *as seen from the verso*. The back of
// recto A1 is therefore H1, and the back of D4 is E4.
//
// `col` and `row` below are always the panel's position seen from the recto,
// 0-based. That is the one coordinate system the engine works in.

export type Side = 'recto' | 'verso';

const RECTO_COLS = ['A', 'B', 'C', 'D'] as const;
const VERSO_COLS = ['E', 'F', 'G', 'H'] as const;
type RectoCol = (typeof RECTO_COLS)[number];
type VersoCol = (typeof VERSO_COLS)[number];
type Row = '1' | '2' | '3' | '4';

export type RectoFaceId = `${RectoCol}${Row}`;
export type VersoFaceId = `${VersoCol}${Row}`;
export type FaceId = RectoFaceId | VersoFaceId;

export type Cell = { side: Side; col: number; row: number };

export function faceId(side: Side, col: number, row: number): FaceId {
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || col > 3 || row < 0 || row > 3) {
    throw new RangeError(`No panel at col ${col}, row ${row}`);
  }
  const letter = side === 'recto' ? RECTO_COLS[col] : VERSO_COLS[3 - col];
  return `${letter}${row + 1}` as FaceId;
}

export function cellOf(id: FaceId): Cell {
  const letter = id[0];
  const row = Number(id[1]) - 1;
  const recto = RECTO_COLS.indexOf(letter as RectoCol);
  if (recto >= 0) return { side: 'recto', col: recto, row };
  const verso = VERSO_COLS.indexOf(letter as VersoCol);
  if (verso >= 0) return { side: 'verso', col: 3 - verso, row };
  throw new RangeError(`Not a face: ${id}`);
}

/** The face printed on the other side of the same panel. */
export function backOf(id: FaceId): FaceId {
  const { side, col, row } = cellOf(id);
  return faceId(side === 'recto' ? 'verso' : 'recto', col, row);
}

export const RECTO_FACES: RectoFaceId[] = [0, 1, 2, 3].flatMap((row) =>
  [0, 1, 2, 3].map((col) => faceId('recto', col, row) as RectoFaceId));
export const VERSO_FACES: VersoFaceId[] = [0, 1, 2, 3].flatMap((row) =>
  [0, 1, 2, 3].map((col) => faceId('verso', 3 - col, row) as VersoFaceId));
export const ALL_FACES: FaceId[] = [...RECTO_FACES, ...VERSO_FACES];

export function isFaceId(value: unknown): value is FaceId {
  return typeof value === 'string' && /^[A-H][1-4]$/.test(value);
}
