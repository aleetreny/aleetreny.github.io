// What the UV lamp finds painted over the sheet, the poster and the table.
//
// Every layer is aria-hidden, pointer-events: none and display: none until
// an ancestor carries data-light="uv" (graffiti.css), so in daylight nothing
// is laid out and the marker fonts are never fetched. Marks that belong to a
// printed thing (a word, a photograph, a number) are placed once the lamp is
// on, by measuring that thing on the paper (measure.ts).

import { startTransition, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { tx, type Bi, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { DOODLES, type DoodleName } from './doodles';
import { keyOf, onBox, resolve, targetsOf, type At, type Hand, type MBox, type Piece, type TargetKey } from './kinds';
import { sameBoxes, scheduleMeasure, type Frame } from './measure';
import { FACE_GRAFFITI, NOTE_SPOTS } from './recipes';
import { POSTER_GRAFFITI } from './poster';
import { OBJECT_HANDS, OBJECT_TAGS, OBJECT_WORKS } from './table';
import './graffiti.css';

type Box = { x: number; y: number; w: number; h: number };
type Boxes = ReadonlyMap<TargetKey, MBox>;

const f = (n: number) => Number(n.toFixed(2));
const FACE_W = 210.25;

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
export const HANDS: Record<Hand, { scale: number; width: number; wobble: number; lift: number }> = {
  stencil: { scale: 1.12, width: 0.62, wobble: 0, lift: 0 },
  sign: { scale: 1, width: 0.58, wobble: 2, lift: 0.02 },
  hand: { scale: 1.32, width: 0.4, wobble: 7, lift: 0.07 },
  scrawl: { scale: 1.3, width: 0.46, wobble: 5, lift: 0.06 },
  spray: { scale: 1, width: 0.45, wobble: 4, lift: 0.05 },
  tag: { scale: 1.05, width: 0.5, wobble: 9, lift: 0.1 },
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

function doodle(name: DoodleName, w: number) {
  const scale = w / 100;
  const stroke = 0.35 + w * 0.018;
  return <g transform={`scale(${f(scale)})`} style={{ '--sw': f(stroke / scale) } as CSSProperties}>
    <Inked>{DOODLES[name]}</Inked>
  </g>;
}

/** A hand-drawn ring: a little more than one turn, wobbling as a marker does. */
function ringPath(rx: number, ry: number) {
  const points: string[] = [];
  const turns = 1.12;
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = -0.4 + (i / steps) * turns * Math.PI * 2;
    const wobble = 1 + 0.05 * Math.sin(3 * t + 0.7) + 0.04 * (i / steps);
    points.push(`${f(Math.cos(t) * rx * wobble)} ${f(Math.sin(t) * ry * wobble)}`);
  }
  return `M${points.join('L')}`;
}

const turned = (box: MBox, node: ReactNode) => box.turn
  ? <g transform={`rotate(${f(box.turn.deg)} ${f(box.turn.cx)} ${f(box.turn.cy)})`}>{node}</g>
  : node;

function arrowPath(from: At, to: At, bend: number, head: boolean, k: number) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const cx = (x0 + x1) / 2 - (dy / len) * bend;
  const cy = (y0 + y1) / 2 + (dx / len) * bend;
  const tl = Math.hypot(x1 - cx, y1 - cy) || 1;
  const ux = (x1 - cx) / tl;
  const uy = (y1 - cy) / tl;
  const size = Math.min(3.2 * k, len * 0.35);
  const wing = (sign: number) => {
    const a = sign * 0.5;
    const rx = ux * Math.cos(a) - uy * Math.sin(a);
    const ry = ux * Math.sin(a) + uy * Math.cos(a);
    return `M${f(x1)} ${f(y1)}l${f(-rx * size)} ${f(-ry * size)}`;
  };
  return `M${f(x0)} ${f(y0)}Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}${head ? wing(1) + wing(-1) : ''}`;
}

function tagText(text: string, size: number, hand: Hand, anchor: 'start' | 'middle' | 'end', drip?: boolean) {
  const lines = text.split('\n');
  return <>
    {drip && <Inked><path d={drips(lines.at(-1)!, size, anchor, HANDS[hand].width)} /></Inked>}
    <text className="uvg-tag" data-hand={hand} fontSize={f(size)} textAnchor={anchor}>
      {lines.map((line, i) => <Line key={i} line={line} index={i} size={size} hand={hand} />)}
    </text>
  </>;
}

/** The geometry of one piece, or null while (or if) its target is missing. */
function shape(piece: Piece, lang: Lang, k: number, boxes: Boxes): ReactNode | null {
  const sw = 0.5 * k;
  const line = (d: string, width = sw, dash?: boolean) =>
    <g style={{ '--sw': f(width) } as CSSProperties}><Inked><path className={dash ? 'd' : undefined} d={d} /></Inked></g>;
  const box = (target: Parameters<typeof keyOf>[0]) => boxes.get(keyOf(target));
  switch (piece.kind) {
    case 'doodle': {
      const at = resolve(piece.at, boxes);
      if (!at) return null;
      return <g transform={`translate(${f(at[0])} ${f(at[1])}) rotate(${piece.rot ?? 0})`}>{doodle(piece.doodle, piece.w)}</g>;
    }
    case 'tag': {
      const at = resolve(piece.at, boxes);
      if (!at) return null;
      const hand = piece.font ?? 'stencil';
      return <g transform={`translate(${f(at[0])} ${f(at[1])}) rotate(${piece.rot ?? 0})`}
        style={{ '--sw': f(piece.size * 0.09) } as CSSProperties}>
        {tagText(tx(piece.text, lang), piece.size * HANDS[hand].scale, hand, piece.anchor ?? 'start', piece.drip)}
      </g>;
    }
    case 'arrow': {
      const from = resolve(piece.from, boxes);
      const to = resolve(piece.to, boxes);
      if (!from || !to) return null;
      return line(arrowPath(from, to, piece.bend ?? 0, piece.head !== false, k), sw, piece.dash);
    }
    case 'ring': {
      const at = resolve(piece.at, boxes);
      if (!at) return null;
      return <g transform={`translate(${f(at[0])} ${f(at[1])}) rotate(${piece.rot ?? 0})`}>{line(ringPath(piece.rx, piece.ry), sw * 1.1)}</g>;
    }
    case 'loop': {
      const b = box(piece.around);
      if (!b) return null;
      const pad = piece.pad ?? 1.6;
      return turned(b, <g transform={`translate(${f(b.x + b.w / 2)} ${f(b.y + b.h / 2)}) rotate(${piece.rot ?? 0})`}>
        {line(ringPath(b.w / 2 + pad * 1.4, b.h / 2 + pad), sw * 1.1)}
      </g>);
    }
    case 'box': {
      const b = box(piece.around);
      if (!b) return null;
      const p = piece.pad ?? 1.2;
      const r = stream(piece.id);
      const j = () => f((r() - 0.5) * 1.1 * k);
      const [x0, y0, x1, y1] = [b.x - p, b.y - p, b.x + b.w + p, b.y + b.h + p];
      const d = `M${f(x0 - 1.4 * k)} ${f(y0) + j()}L${f(x1) + j()} ${f(y0) + j()}L${f(x1) + j()} ${f(y1) + j()}`
        + `L${f(x0) + j()} ${f(y1) + j()}L${f(x0) + j()} ${f(y0 - 1.8 * k)}`;
      return turned(b, line(d, sw * 1.05));
    }
    case 'brackets': {
      const b = box(piece.around);
      if (!b) return null;
      const p = piece.pad ?? 1.5;
      const [x0, y0, x1, y1] = [b.x - p, b.y - p, b.x + b.w + p, b.y + b.h + p];
      const l = Math.min(4 * k, (x1 - x0) / 4, (y1 - y0) / 3);
      const d = `M${f(x0)} ${f(y0 + l)}V${f(y0)}H${f(x0 + l)}M${f(x1 - l)} ${f(y0)}H${f(x1)}V${f(y0 + l)}`
        + `M${f(x1)} ${f(y1 - l)}V${f(y1)}H${f(x1 - l)}M${f(x0 + l)} ${f(y1)}H${f(x0)}V${f(y1 - l)}`;
      return turned(b, line(d, sw * 0.8));
    }
    case 'strike': {
      const b = box(piece.on);
      if (!b) return null;
      const [x0, x1] = [b.x - 0.8, b.x + b.w + 0.8];
      const style = piece.style ?? 'line';
      if (style === 'scribble') {
        const n = Math.max(3, Math.round(b.w / 1.7));
        const pts: string[] = [];
        for (let i = 0; i <= n; i++) pts.push(`${f(x0 + ((x1 - x0) * i) / n)} ${f(b.y + b.h * (i % 2 ? 0.28 : 0.74))}`);
        return turned(b, line(`M${pts.join('L')}`, sw * 0.75));
      }
      const one = `M${f(x0)} ${f(b.y + b.h * 0.58)}Q${f((x0 + x1) / 2)} ${f(b.y + b.h * 0.46)} ${f(x1)} ${f(b.y + b.h * 0.5)}`;
      const two = `M${f(x0 + 0.6)} ${f(b.y + b.h * 0.74)}Q${f((x0 + x1) / 2)} ${f(b.y + b.h * 0.64)} ${f(x1 - 0.4)} ${f(b.y + b.h * 0.68)}`;
      return turned(b, line(style === 'double' ? one + two : one, sw * 0.9));
    }
    case 'under': {
      const b = box(piece.on);
      if (!b) return null;
      const y = b.y + b.h + 0.5 * k;
      const wave = (y0: number) => {
        if (!piece.wave) return `M${f(b.x - 0.5)} ${f(y0)}Q${f(b.x + b.w / 2)} ${f(y0 + 0.9)} ${f(b.x + b.w + 0.8)} ${f(y0 - 0.3)}`;
        const n = Math.max(2, Math.round(b.w / (2.6 * k)));
        const step = b.w / n;
        let d = `M${f(b.x)} ${f(y0)}`;
        for (let i = 0; i < n; i++) d += `q${f(step / 2)} ${f((i % 2 ? 1 : -1) * 1.1 * k)} ${f(step)} 0`;
        return d;
      };
      return turned(b, line(wave(y) + (piece.twice ? wave(y + 1.3 * k) : ''), sw * 0.85));
    }
    case 'drips': {
      const b = box(piece.on);
      if (!b) return null;
      const r = stream(piece.id);
      const top = b.y + b.h * 0.8;
      let d = '';
      let blobs = '';
      for (let i = 0; i < piece.count; i++) {
        const x = b.x + b.w * ((i + 0.2 + r() * 0.6) / piece.count);
        const len = piece.len * (0.35 + r() * 0.65);
        d += `M${f(x)} ${f(top)}v${f(len)}`;
        blobs += `M${f(x)} ${f(top + len)}h.01`;
      }
      return turned(b, <g style={{ '--sw': f(sw * 1.3) } as CSSProperties}>
        <Inked><path d={d} /><path d={blobs} style={{ strokeWidth: 'calc(var(--sw) * 2.1)' }} /></Inked>
      </g>);
    }
    case 'gag': {
      const b = box(piece.on);
      if (!b) return null;
      const short = Math.min(b.w, b.h);
      return <>{piece.spots.map((spot, i) => {
        const [x, y] = onBox(b, spot.x, spot.y);
        const rot = (spot.rot ?? 0) + (b.turn?.deg ?? 0);
        return <g key={i} transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)})`}>{doodle(piece.doodle, spot.s * short)}</g>;
      })}</>;
    }
    case 'dim': {
      const a = resolve(piece.from, boxes);
      const b = resolve(piece.to, boxes);
      if (!a || !b) return null;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / len;
      const ny = (b[0] - a[0]) / len;
      const off = piece.off ?? 0;
      const [ax, ay, bx, by] = [a[0] + nx * off, a[1] + ny * off, b[0] + nx * off, b[1] + ny * off];
      const t = 1.4 * k;
      let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle < -90) angle += 180;
      const size = 2.9 * k;
      return <>
        {line(`M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}M${f(ax - nx * t)} ${f(ay - ny * t)}l${f(nx * t * 2)} ${f(ny * t * 2)}`
          + `M${f(bx - nx * t)} ${f(by - ny * t)}l${f(nx * t * 2)} ${f(ny * t * 2)}`, sw * 0.6)}
        <g transform={`translate(${f((ax + bx) / 2)} ${f((ay + by) / 2)}) rotate(${f(angle)}) translate(0 ${f(-1.1 * k)})`}
          style={{ '--sw': f(size * 0.09) } as CSSProperties}>
          {tagText(tx(piece.text, lang), size * HANDS.stencil.scale, 'stencil', 'middle')}
        </g>
      </>;
    }
    case 'route': {
      const pts = piece.through.map((ref) => resolve(ref, boxes));
      if (pts.some((p) => !p)) return null;
      const all = pts as At[];
      let d = `M${f(all[0][0])} ${f(all[0][1])}`;
      for (let i = 1; i < all.length; i++) {
        const [x0, y0] = all[i - 1];
        const [x1, y1] = all[i];
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const bend = piece.straight ? 0 : len * 0.18 * (i % 2 ? 1 : -1);
        d += `Q${f((x0 + x1) / 2 - ((y1 - y0) / len) * bend)} ${f((y0 + y1) / 2 + ((x1 - x0) / len) * bend)} ${f(x1)} ${f(y1)}`;
      }
      return line(d, sw * (piece.straight ? 0.7 : 0.8), true);
    }
  }
}

function render(piece: Piece, index: number, lang: Lang, k: number, boxes: Boxes): ReactNode {
  const drawn = shape(piece, lang, k, boxes);
  if (drawn === null) return null;
  return <g key={piece.id} data-uvg-box={piece.id} data-uvg-soft={piece.soft ? '' : undefined} data-tone={piece.tone}
    data-kind={piece.kind} style={{ '--i': index } as CSSProperties}>{drawn}</g>;
}

/** Measure the targets of `pieces` once the lamp is on, again when the
 *  fonts arrive and once the page has settled (arrivals), and whenever the
 *  language changes. */
function useBoxes(ref: RefObject<SVGSVGElement | null>, pieces: readonly Piece[], lang: Lang, frameOf: (root: HTMLElement) => Frame) {
  const [state, setState] = useState<{ boxes: Boxes; lang?: Lang }>({ boxes: new Map() });
  const frameRef = useRef(frameOf);
  useLayoutEffect(() => {
    frameRef.current = frameOf;
  });
  useLayoutEffect(() => {
    const targets = pieces.flatMap(targetsOf);
    if (!targets.length) return undefined;
    let live = true;
    const print = ref.current?.closest('.hoja-paper-face, .hoja-poster-overlay');
    let cancelScheduled: (() => void) | undefined;
    let timers: number[] = [];
    let observer: MutationObserver | undefined;
    const queueRun = () => {
      cancelScheduled?.();
      cancelScheduled = scheduleMeasure({
        read: () => {
          const root = ref.current?.parentElement;
          if (!live || !root || print?.hasAttribute('data-culled') || !root.offsetWidth) return null;
          return { root, targets, lang, frame: frameRef.current(root) };
        },
        deliver: (boxes) => {
          if (!live) return;
          startTransition(() => {
            setState((previous) => previous.lang === lang && sameBoxes(previous.boxes, boxes) ? previous : { boxes, lang });
          });
        },
      });
    };
    const measurePrint = () => {
      observer?.disconnect();
      // Coalesce onto the next animation frame across all visible faces so
      // toggling UV paints the lamp switch immediately and does one shared
      // layout pass instead of 16 interleaved thrashes.
      queueRun();
      const faceEl = ref.current?.parentElement;
      const recto = faceEl?.getAttribute('data-recto');
      const mayArrive = faceEl?.getAttribute('data-state') === 'focus'
        && recto !== 'A1' && recto !== 'B1' && recto !== 'A2';
      if (mayArrive) {
        timers = [window.setTimeout(queueRun, 450), window.setTimeout(queueRun, 1400)];
      }
      if (document.fonts && document.fonts.status !== 'loaded') {
        void document.fonts.ready.then(queueRun);
      }
    };
    if (print?.hasAttribute('data-culled')) {
      // The desktop keeps every warmed face mounted. Measure its hidden ink
      // when the renderer first unculls the face, not while it is off-table.
      observer = new MutationObserver(() => {
        if (!print.hasAttribute('data-culled')) measurePrint();
      });
      observer.observe(print, { attributeFilter: ['data-culled'] });
    } else measurePrint();
    return () => {
      live = false;
      cancelScheduled?.();
      observer?.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [ref, pieces, lang]);
  return state.lang === lang ? state.boxes : new Map<TargetKey, MBox>();
}

/** Which pieces could not find what they are drawn on (for checking). */
const missing = (pieces: readonly Piece[], boxes: Boxes) => pieces
  .filter((piece) => targetsOf(piece).some((target) => !boxes.has(keyOf(target))))
  .map(({ id }) => id).join(' ');

export function FaceGraffiti({ face, lang }: { face: RectoFaceId; lang: Lang }) {
  const pieces = FACE_GRAFFITI[face];
  const ref = useRef<SVGSVGElement>(null);
  const boxes = useBoxes(ref, pieces, lang, (root) => ({ scale: root.offsetWidth / FACE_W, x0: 0, y0: 0 }));
  if (!pieces?.length) return null;
  return <svg ref={ref} className="uvg" viewBox="0 0 210.25 297.25" aria-hidden="true" data-uvg={face}
    data-uvg-missing={boxes.size ? missing(pieces, boxes) || undefined : undefined}>
    {pieces.map((piece, i) => render(piece, i, lang, 1, boxes))}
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
  const ref = useRef<SVGSVGElement>(null);
  const boxes = useBoxes(ref, POSTER_GRAFFITI, lang, (root) => ({ scale: root.offsetWidth / crop.w, x0: crop.x, y0: crop.y }));
  const drawn = POSTER_GRAFFITI.map((piece, i) => render(piece, i, lang, 2.6, boxes));
  return <svg ref={ref} className="uvg" aria-hidden="true" data-uvg="poster"
    data-uvg-drawn={drawn.flatMap((node, i) => node ? [POSTER_GRAFFITI[i].id] : []).join(' ')}
    viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`}
    style={{ left: 0, top: 0, width: `calc(var(--mm) * ${crop.w})`, height: `calc(var(--mm) * ${crop.h})` }}>
    {drawn}
  </svg>;
}

/** What the night crew leaves round an object on the table: survey corners,
 *  its bay number and name in stencil underneath, a joke above, and for a
 *  few of them the tape and the sign of works in progress. */
export function ObjectTag({ kind, lang, index, size }: { kind: string; lang: Lang; index?: number; size?: { w: number; h: number } }) {
  const text: Bi | undefined = OBJECT_TAGS[kind];
  const works = OBJECT_WORKS[kind];
  const es = lang === 'es';
  return <>
    <i className="uvg-corners" aria-hidden="true" />
    {index !== undefined && <span className="uvg-bay" aria-hidden="true">
      {es ? 'PUESTO' : 'BAY'} {String(index).padStart(2, '0')} · {kind.toUpperCase()}{size ? ` · ${size.w}×${size.h}` : ''}
    </span>}
    {text && <span className="uvg-object" aria-hidden="true" data-uvg-box={`object-${kind}`}
      data-hand={OBJECT_HANDS[kind] ?? 'hand'}>{tx(text, lang)}</span>}
    {works && <>
      <i className="uvg-tape" aria-hidden="true" />
      <span className="uvg-works" aria-hidden="true">{es ? 'EN OBRAS' : 'UNDER REPAIR'} · {tx(works, lang)}</span>
    </>}
  </>;
}
