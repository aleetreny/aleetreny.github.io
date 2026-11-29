import { INK, LIGHT, MM, PAPER } from '../tokens';
import { wear } from './crease';
import type { Point } from './geometry';

export type CreaseMarkProps = { from: Point; to: Point; folds: number; light?: Point };

/** Use inside an SVG whose user coordinates represent world CSS pixels. */
export function CreaseMark({ from, to, folds, light = LIGHT }: CreaseMarkProps) {
  const amount = wear(folds);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (!amount || !length) return null;
  const nx = (from.y - to.y) / length;
  const ny = (to.x - from.x) / length;
  const sign = nx * light.x + ny * light.y >= 0 ? 1 : -1;
  const width = 0.16 + 0.14 * amount;
  const dx = sign * nx * 0.14;
  const dy = sign * ny * 0.14;
  return (
    <g fill="none" pointerEvents="none" aria-hidden="true" strokeLinecap="round" strokeWidth={width * MM}>
      <line x1={(from.x - dx) * MM} y1={(from.y - dy) * MM} x2={(to.x - dx) * MM} y2={(to.y - dy) * MM}
        stroke={INK.navy} opacity={0.34 * amount} />
      <line x1={(from.x + dx) * MM} y1={(from.y + dy) * MM} x2={(to.x + dx) * MM} y2={(to.y + dy) * MM}
        stroke={PAPER} opacity={0.9 * amount} />
    </g>
  );
}
