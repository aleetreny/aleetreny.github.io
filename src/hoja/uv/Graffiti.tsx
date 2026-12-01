// What the UV lamp finds painted over the sheet, the poster and the table.
//
// Every layer is aria-hidden, pointer-events: none and display: none until
// an ancestor carries data-light="uv" (graffiti.css), so in daylight nothing
// is laid out and the marker fonts are never fetched.

import type { CSSProperties, ReactNode } from 'react';
import { tx, type Bi, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { DOODLES } from './doodles';
import { FACE_GRAFFITI, NOTE_SPOTS, OBJECT_TAGS, POSTER_GRAFFITI, type Piece } from './recipes';
import './graffiti.css';

type Box = { x: number; y: number; w: number; h: number };

const f = (n: number) => Number(n.toFixed(2));

/** Two passes of the same strokes: a navy outline, then the glowing ink. */
function Inked({ children }: { children: ReactNode }) {
  return <>
    <g className="uvg-under">{children}</g>
    <g className="uvg-ink">{children}</g>
  </>;
}

/** Drips under a sprayed tag: a run of paint that pooled at the bottom of a
 *  stroke. Deterministic, from the text itself. */
function drips(text: string, size: number, anchor: 'start' | 'middle' | 'end') {
  const width = text.length * size * 0.56;
  const left = anchor === 'start' ? 0 : anchor === 'middle' ? -width / 2 : -width;
  let seed = [...text].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const next = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const runs: string[] = [];
  const count = Math.max(1, Math.min(3, Math.round(text.length / 3)));
  for (let i = 0; i < count; i++) {
    const x = left + width * ((i + 0.4 + next() * 0.4) / count);
    const len = size * (0.35 + next() * 0.55);
    runs.push(`M${f(x)} ${f(size * 0.12)}v${f(len)}`);
  }
  return runs.join('');
}

function render(piece: Piece, lang: Lang, k: number): ReactNode {
  const common = {
    'data-uvg-box': piece.id,
    'data-uvg-soft': piece.soft ? '' : undefined,
    'data-tone': piece.tone,
  };
  const sw = 0.5 * k;
  if (piece.kind === 'doodle') {
    const scale = piece.w / 100;
    const stroke = 0.35 + piece.w * 0.018;
    return <g key={piece.id} {...common} transform={`translate(${piece.at[0]} ${piece.at[1]}) rotate(${piece.rot ?? 0})`}>
      <g transform={`scale(${f(scale)})`} style={{ '--sw': f(stroke / scale) } as CSSProperties}>
        <Inked>{DOODLES[piece.doodle]}</Inked>
      </g>
    </g>;
  }
  if (piece.kind === 'tag') {
    const anchor = piece.anchor ?? 'start';
    const text = tx(piece.text, lang);
    const lines = text.split('\n');
    return <g key={piece.id} {...common} transform={`translate(${piece.at[0]} ${piece.at[1]}) rotate(${piece.rot ?? 0})`}
      style={{ '--sw': f(piece.size * 0.09) } as CSSProperties}>
      {piece.drip && <Inked><path d={drips(lines.at(-1)!, piece.size, anchor)} /></Inked>}
      <text className={piece.font === 'spray' ? 'uvg-tag uvg-spray' : 'uvg-tag'} fontSize={piece.size} textAnchor={anchor}>
        {lines.map((line, i) => <tspan key={i} x="0" dy={i ? piece.size * 1.05 : 0}>{line}</tspan>)}
      </text>
    </g>;
  }
  if (piece.kind === 'arrow') {
    const [x0, y0] = piece.from;
    const [x1, y1] = piece.to;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const bend = piece.bend ?? 0;
    const cx = (x0 + x1) / 2 - (dy / len) * bend;
    const cy = (y0 + y1) / 2 + (dx / len) * bend;
    const tx0 = x1 - cx;
    const ty0 = y1 - cy;
    const tl = Math.hypot(tx0, ty0) || 1;
    const ux = tx0 / tl;
    const uy = ty0 / tl;
    const head = Math.min(3.2 * k, len * 0.35);
    const wing = (sign: number) => {
      const a = sign * 0.5;
      const rx = ux * Math.cos(a) - uy * Math.sin(a);
      const ry = ux * Math.sin(a) + uy * Math.cos(a);
      return `M${f(x1)} ${f(y1)}l${f(-rx * head)} ${f(-ry * head)}`;
    };
    const d = `M${f(x0)} ${f(y0)}Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}${piece.head === false ? '' : wing(1) + wing(-1)}`;
    return <g key={piece.id} {...common} style={{ '--sw': f(sw) } as CSSProperties}>
      <Inked><path className={piece.dash ? 'd' : undefined} d={d} /></Inked>
    </g>;
  }
  // A hand-drawn ring: a little more than one turn, wobbling as a marker does.
  const points: string[] = [];
  const turns = 1.12;
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = -0.4 + (i / steps) * turns * Math.PI * 2;
    const wobble = 1 + 0.05 * Math.sin(3 * t + 0.7) + 0.04 * (i / steps);
    points.push(`${f(Math.cos(t) * piece.rx * wobble)} ${f(Math.sin(t) * piece.ry * wobble)}`);
  }
  return <g key={piece.id} {...common} transform={`translate(${piece.at[0]} ${piece.at[1]}) rotate(${piece.rot ?? 0})`}
    style={{ '--sw': f(sw * 1.1) } as CSSProperties}>
    <Inked><path d={`M${points.join('L')}`} /></Inked>
  </g>;
}

export function FaceGraffiti({ face, lang }: { face: RectoFaceId; lang: Lang }) {
  const pieces = FACE_GRAFFITI[face];
  if (!pieces?.length) return null;
  return <svg className="uvg" viewBox="0 0 210.25 297.25" aria-hidden="true" data-uvg={face}>
    {pieces.map((piece) => render(piece, lang, 1))}
  </svg>;
}

/** The note written on the face in invisible ink, where its face has room. */
export function noteStyle(face: RectoFaceId): CSSProperties | undefined {
  const spot = NOTE_SPOTS[face];
  if (!spot) return undefined;
  const mm = (n: number) => `calc(var(--mm) * ${n})`;
  return {
    left: mm(spot.x), top: mm(spot.y), width: mm(spot.w), bottom: 'auto', right: 'auto', maxWidth: 'none',
    fontSize: mm(spot.size), transform: `rotate(${spot.rot}deg)`,
  };
}

/** The poster's graffiti, cut to whatever part of the poster is printed here. */
export function PosterGraffiti({ lang, crop }: { lang: Lang; crop: Box }) {
  return <svg className="uvg" aria-hidden="true" data-uvg="poster"
    viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`}
    style={{ left: 0, top: 0, width: `calc(var(--mm) * ${crop.w})`, height: `calc(var(--mm) * ${crop.h})` }}>
    {POSTER_GRAFFITI.map((piece) => render(piece, lang, 2.6))}
  </svg>;
}

export function ObjectTag({ kind, lang }: { kind: string; lang: Lang }) {
  const text: Bi | undefined = OBJECT_TAGS[kind];
  if (!text) return null;
  return <span className="uvg-object" aria-hidden="true" data-uvg-box={`object-${kind}`}>{tx(text, lang)}</span>;
}

