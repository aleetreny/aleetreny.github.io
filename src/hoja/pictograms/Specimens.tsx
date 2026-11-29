import type { ReactNode } from 'react';
import { Die, Leaf, Star } from './index';

const experiments: Record<string, ReactNode> = {
  'lab-l1': <path d="M1 15h7l3-4 4 6 3-15 3 24 4-11h10m-30 9h26" />,
  'lab-flows': <path d="M2 4c13 0 11 10 32 6M2 11c15 2 15 8 32 5M2 18c14 5 18 7 32 4M7 1c-4 7-4 17 0 25M17 5c-2 7-1 13 2 20M28 8l2 16" />,
  'lab-grayscott': <path d="M2 10C2 3 9 0 12 5s7 7 10 3 11-4 12 3-4 13-10 10-8 8-16 5S1 17 6 17s5-8 1-8zm10 8 3 3m10-7 3 2" />,
  'lab-epidemic': <path d="M7 3h21v21H7zM14 3v21M21 3v21M7 10h21M7 17h21m-12-5 3 3m0-3-3 3M23 5l3 3m0-3-3 3" />,
  'lab-kepler': <><ellipse cx="18" cy="14" rx="17" ry="7" transform="rotate(-26 18 14)" /><ellipse cx="18" cy="14" rx="10" ry="4" transform="rotate(-26 18 14)" /><circle cx="18" cy="14" r="2" /><circle cx="28" cy="7" r="2" fill="currentColor" /></>,
  'lab-particles': <><path d="M3 19 12 10 22 13 32 4M3 19l11 5 8-11 10 8M12 10l2 14" />{[[3, 19], [12, 10], [22, 13], [32, 4], [32, 21], [14, 24]].map(([x, y]) => <circle key={x + ',' + y} cx={x} cy={y} r="1.8" fill="var(--paper)" />)}</>,
  'lab-ica': <path d="M1 14q4-13 8 0t8 0m3-6q4-8 8 0t7 0M20 22l3-6 4 9 3-10 5 5M15 13h4" />,
  'lab-cancer': <path d="M8 2v23m5-20v20m5-23v23m5-20v20m5-23v23M6 7h4m1 10h4m1-7h4m1 11h4m1-16h4" />,
  'lab-physarum': <path d="M2 22 11 17 16 9 24 11 33 4M11 17l9 7 4-13 10 10M16 9 9 3m11 21 14-3M3 11l8 6" />,
  'lab-beans': <path d="M3 16c-5-7 6-13 12-7s-4 16-9 12c-2-2 2-4-3-5zm17-5c5-10 17-2 13 6s-14 8-12 2c1-3-4-3-1-8z" />,
};

export function ExperimentGlyph({ slug }: { slug: string }) {
  return <svg viewBox="0 0 36 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.15">
    {experiments[slug]}
  </svg>;
}

const cabinet: Record<string, ReactNode> = {
  garden: <Leaf size={15} />,
  telescope: <Star size={15} />,
  racket: <svg aria-hidden="true" viewBox="0 0 36 28" fill="none" stroke="currentColor">
    <ellipse cx="22" cy="9" rx="7" ry="9" transform="rotate(38 22 9)" /><path d="m17 16-9 10-2-2 9-10m3-11 10 10M15 7l10 10M18 14l9-10" />
  </svg>,
  genome: <Die size={15} />,
  apocalypse: <svg aria-hidden="true" viewBox="0 0 36 28" fill="none" stroke="currentColor">
    <path d="M4 3h26v22H4zM10 3v22M14 8h11m-11 5h11m-11 5h11M2 8h5M2 14h5M2 20h5" />
  </svg>,
};

export function CabinetGlyph({ slug }: { slug: string }) {
  return <div className="hf-cabinet-glyph">{cabinet[slug]}</div>;
}
