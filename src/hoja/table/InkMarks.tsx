import { INK, MM } from '../tokens';
import type { PlacedSplat, SplatSurface } from './services';

function blot(r: number, seed: number) {
  let state = seed;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const perimeter = Array.from({ length: 32 }, (_, i) => {
    const angle = i * Math.PI / 16;
    const d = r * (0.64 + random() * 0.56);
    return [Math.cos(angle) * d, Math.sin(angle) * d];
  });
  const points = perimeter.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L');
  const drops = Array.from({ length: 9 }, (_, i) => {
    const angle = (i + random()) * Math.PI * 2 / 9;
    const distance = r * (1.2 + random() * 0.52);
    return { cx: Math.cos(angle) * distance, cy: Math.sin(angle) * distance, r: r * (0.025 + random() * 0.075) };
  });
  return { points, drops };
}

export function InkMarks({
  marks, kind, id,
}: { marks: readonly PlacedSplat[]; kind: SplatSurface['kind']; id?: string }) {
  return marks.filter(({ surface }) => surface.kind === kind && (surface.kind === 'table' || surface.id === id))
    .map(({ id: key, surface: { at }, ink, r, seed }) => {
      const { points, drops } = blot(r, seed);
      return (
        <svg key={key} aria-hidden="true" className="hoja-splat"
          viewBox={`${-2 * r} ${-2 * r} ${4 * r} ${4 * r}`}
          style={{ left: (at.x - 2 * r) * MM, top: (at.y - 2 * r) * MM, width: 4 * r * MM, height: 4 * r * MM, color: INK[ink] }}>
          <path d={`M${points}Z`} fill="currentColor" />
          {drops.map((drop, i) => <circle key={i} {...drop} fill="currentColor" />)}
        </svg>
      );
    });
}
