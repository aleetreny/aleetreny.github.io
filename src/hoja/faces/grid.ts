import type { CSSProperties } from 'react';
import { FACE_GRID, SHEET, TYPE_PT, pt } from '../tokens';

const points = Object.fromEntries(TYPE_PT.map((size) => [`--hf-pt-${size * 10}`, `calc(var(--mm) * ${pt(size)})`]));
const { margin, columns, gutter, baseline } = FACE_GRID;

export const faceGrid = {
  ...points,
  '--hf-b': `calc(var(--mm) * ${baseline})`,
  '--hf-left': `calc(var(--mm) * ${margin.left})`,
  '--hf-right': `calc(var(--mm) * ${margin.right})`,
  '--hf-gutter': `calc(var(--mm) * ${gutter})`,
  '--hf-columns': columns,
  '--hf-width': `calc(var(--mm) * ${SHEET.faceW})`,
  '--hf-height': `calc(var(--mm) * ${SHEET.faceH})`,
} as CSSProperties;
