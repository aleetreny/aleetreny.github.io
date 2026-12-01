// What the UV lamp finds painted over the sheet, the poster and the table.
//
// Every layer is aria-hidden, pointer-events: none and display: none until
// an ancestor carries data-light="uv" (graffiti.css), so in daylight nothing
// is laid out and the marker fonts are never fetched.

import type { CSSProperties, ReactNode } from 'react';
import { tx, type Bi, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { DOODLES } from './doodles';
import { FACE_GRAFFITI, NOTE_SPOTS, OBJECT_HANDS, OBJECT_TAGS, POSTER_GRAFFITI, type Hand, type Piece } from './recipes';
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

/** A deterministic little random stream, seeded from the text it decorates. */
function stream(text: string) {
  let seed = [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 233280, 7);
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

/** How each hand sits: its scale against the nominal size, its average glyph
 *  width in ems (to place drips), and how unsteady the letters are. */
const HANDS: Record<Hand, { scale: number; width: number; wobble: number; lift: number }> = {
  hand: { scale: 1.32, width: 0.4, wobble: 7, lift: 0.07 },
  scrawl: { scale: 1.3, width: 0.46, wobble: 5, lift: 0.06 },
  spray: { scale: 1, width: 0.45, wobble: 4, lift: 0.05 },
  tag: { scale: 1.05, width: 0.5, wobble: 9, lift: 0.1 },
  stencil: { scale: 0.92, width: 0.6, wobble: 0, lift: 0 },
};

/** Drips under a sprayed tag: a run of paint that pooled at the bottom of a
 *  stroke. Deterministic, from the text itself. */
function drips(text: string, size: number, anchor: 'start' | 'middle' | 'end', em: number) {
  const width = text.length * size * em;
  const left = anchor === 'start' ? 0 : anchor === 'middle' ? -width / 2 : -width;
  const next = stream(text);
  const runs: string[] = [];
  const count = Math.max(1, Math.min(3, Math.round(text.length / 3)));
  for (let i = 0; i < count; i++) {
    const x = left + width * ((i + 0.4 + next() * 0.4) / count);
    const len = size * (0.35 + next() * 0.55);
    runs.push(`M${f(x)} ${f(size * 0.12)}v${f(len)}`);
  }
  return runs.join('');
}

/** One line of a hand-written tag: every letter a little rotated and a little
 *  off the baseline, as nobody writes on a wall in a straight line. */
function Line({ line, index, size, hand }: { line: string; index: number; size: number; hand: Hand }) {
  const { wobble, lift } = HANDS[hand];
  const first = index ? size * 1.08 : 0;
  if (!wobble) return <tspan x="0" dy={first}>{line}</tspan>;
  const next = stream(line + index);
  const chars = [...line];
  const rotate: string[] = [];
  const dy: string[] = [];
  let previous = 0;
  chars.forEach((_, i) => {
    rotate.push(String(f((next() - 0.5) * 2 * wobble)));
    const offset = (next() - 0.5) * 2 * lift * size;
    dy.push(String(f((i ? 0 : first) + offset - previous)));
    previous = offset;
  });
  return <tspan x="0" dy={dy.join(' ')} rotate={rotate.join(' ')}>{line}</tspan>;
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
    const hand = piece.font ?? 'hand';
    const size = piece.size * HANDS[hand].scale;
    const text = tx(piece.text, lang);
    const lines = text.split('\n');
    return <g key={piece.id} {...common} transform={`translate(${piece.at[0]} ${piece.at[1]}) rotate(${piece.rot ?? 0})`}
      style={{ '--sw': f(piece.size * 0.09) } as CSSProperties}>
      {piece.drip && <Inked><path d={drips(lines.at(-1)!, size, anchor, HANDS[hand].width)} /></Inked>}
      <text className="uvg-tag" data-hand={hand} fontSize={f(size)} textAnchor={anchor}>
        {lines.map((line, i) => <Line key={i} line={line} index={i} size={size} hand={hand} />)}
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
export function noteProps(face: RectoFaceId): { style?: CSSProperties; 'data-hand'?: Hand } {
  const spot = NOTE_SPOTS[face];
  if (!spot) return {};
  const mm = (n: number) => `calc(var(--mm) * ${n})`;
  return {
    'data-hand': spot.font,
    style: {
      left: mm(spot.x), top: mm(spot.y), width: mm(spot.w), bottom: 'auto', right: 'auto', maxWidth: 'none',
      fontSize: mm(spot.size), transform: `rotate(${spot.rot}deg)`,
    },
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
  return <span className="uvg-object" aria-hidden="true" data-uvg-box={`object-${kind}`}
    data-hand={OBJECT_HANDS[kind] ?? 'hand'}>{tx(text, lang)}</span>;
}

