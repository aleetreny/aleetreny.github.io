import type { Rect } from './types';

export const DETAIL_ATTRIBUTE = 'data-table-detail';

/** The material envelope of an open object, in its own millimetres. */
export function objectDetail(root: HTMLElement): Rect | undefined {
  const raw = root.querySelector<HTMLElement>(`[${DETAIL_ATTRIBUTE}]`)?.getAttribute(DETAIL_ATTRIBUTE);
  if (!raw) return;
  const [x, y, w, h] = raw.split(' ').map(Number);
  return { x, y, w, h };
}
