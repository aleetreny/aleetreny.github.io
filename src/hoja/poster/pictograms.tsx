import { bi } from '../i18n';
import { mm } from '../tokens';

// Each scrap maps to a compass, index or annotation mark on this sheet.
// All eleven use the same 24-unit grid, two-unit strokes and square ends.
export const pictograms = {
  arrow: { name: bi('Este y Sudeste asiático', 'East and Southeast Asia'), path: 'M4 20L20 4M9 4h11v11' },
  coffee: { name: bi('Cardamomo', 'Cardamom'), path: 'M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M16 10h3a2 2 0 0 1 0 4h-3 M3 22h16 M8 3v2m4-2v2' },
  spiral: { name: bi('Europa y alrededores', 'Europe and surroundings'), path: 'M12 13h3V9H9v7h10V5H5v15h16' },
  bulb: { name: bi('Rick y Morty', 'Rick and Morty'), path: 'M9 18v-3a6 6 0 1 1 6 0v3z M9 21h6 M12 3V1 M4 6L2 4m18 2 2-2' },
  star: { name: bi('Golfo', 'Gulf'), path: 'M12 2l2.8 6.4 7 .7-5.2 4.8 1.6 7-6.2-3.6-6.2 3.6 1.6-7-5.2-4.8 7-.7z' },
  wave: { name: bi('Atlántico occidental', 'Western Atlantic'), path: 'M2 11q5-6 10 0t10 0 M2 17q5-6 10 0t10 0' },
  leaf: { name: bi('Sudamérica', 'South America'), path: 'M4 20c-5-12 5-17 16-17 0 11-4 19-16 17zm0 0L15 9' },
  bracket: { name: bi('Juvenocrático', 'Juvenocratic'), path: 'M8 3H4v18h4m8-18h4v18h-4' },
  circle: { name: bi('Fútbol', 'Football'), path: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM12 8l4 3-1.5 5h-5L8 11zM12 3v5m9 4-5-1m1 8-2.5-3M7 19l2.5-3M3 12l5-1' },
  cross: { name: bi('Fruta', 'Fruit'), path: 'M12 3v18M3 12h18' },
  die: { name: bi("Don't Panic", "Don't Panic"), path: 'M4 4h16v16H4z M8 8h.1m7.9 0h.1m-4.1 4h.1m-4.1 4h.1m7.9 0h.1' },
} as const;

export type PictogramKind = keyof typeof pictograms;

export function isPictogram(kind: string): kind is PictogramKind {
  return Object.hasOwn(pictograms, kind);
}

export function Pictogram({ kind, size = 7 }: { kind: PictogramKind; size?: number }) {
  return (
    <svg aria-hidden="true" width={mm(size)} height={mm(size)} viewBox="0 0 24 24" className="hp-pictogram">
      <path d={pictograms[kind].path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}
