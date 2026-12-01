// The world map, taken off the poster and laid out large: zoom with the wheel,
// a pinch or the buttons, drag to move, and press a disc to read its stamp.
// It draws the same vector plate the poster uses, so it stays sharp at any
// zoom, and keeps the discs a constant size on screen so they never merge.

import { geoGraticule, geoPath } from 'd3-geo';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type WheelEvent } from 'react';
import { createPortal } from 'react-dom';
import { feature, mesh } from 'topojson-client';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { makeWorldProjection } from './plateGeometry';
import { tx, bi, type Lang } from '../i18n';
import { boxes, placeMarks, type PlaceMark } from './landscape';

const MIN = 1;
const MAX = 28;
const box = boxes.world;

type View = { k: number; x: number; y: number };
export type Drawing = { land: string; borders: string; graticule: string };

/** The world drawn finely once, in poster millimetres, for any zoom. */
let drawing: Promise<Drawing> | undefined;
export function drawWorld() {
  drawing ??= fetch(atlasUrl).then((response) => response.json()).then((atlas) => {
    const path = geoPath(makeWorldProjection().precision(0.04));
    const land = feature(atlas as never, atlas.objects.land as never);
    const borders = mesh(atlas as never, atlas.objects.countries as never, (a, b) => a !== b);
    const graticule = geoGraticule().step([15, 15]).extentMinor([[-180, -80], [180, 85]])();
    return { land: path(land as never) ?? '', borders: path(borders as never) ?? '', graticule: path(graticule) ?? '' };
  });
  return drawing;
}

function label(mark: PlaceMark, lang: Lang) {
  const name = tx(mark.name, lang);
  const country = tx(mark.stamps[0].place, lang);
  const years = [...new Set(mark.stamps.map(({ year }) => year))].sort().join(', ');
  return { place: name === country ? name : `${name}, ${country}`, years };
}

export function WorldExplorer({ lang, onRead, onClose }: { lang: Lang; onRead: (slug: string) => void; onClose: () => void }) {
  const frame = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ k: 1, x: NaN, y: NaN });
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number } | null>(null);
  const [world, setWorld] = useState<Drawing | null>(null);
  useEffect(() => { let live = true; void drawWorld().then((d) => { if (live) setWorld(d); }); return () => { live = false; }; }, []);

  // At k = 1 the map covers the whole frame, so nothing floats in white.
  const base = Math.max(size.w / box.w, size.h / box.h);
  const scale = base * view.k;
  const clamp = useCallback((next: View): View => {
    const k = Math.min(MAX, Math.max(MIN, next.k));
    const w = box.w * base * k;
    const h = box.h * base * k;
    // Smaller than the frame: centred. Larger: no white beyond its edges.
    // NaN asks for the centre: the opening view and "whole world".
    const x = w <= size.w || Number.isNaN(next.x) ? (size.w - w) / 2 : Math.min(0, Math.max(size.w - w, next.x));
    const y = h <= size.h || Number.isNaN(next.y) ? (size.h - h) / 2 : Math.min(0, Math.max(size.h - h, next.y));
    return { k, x, y };
  }, [base, size]);

  const zoomAt = useCallback((px: number, py: number, factor: number) => setView((stored) => {
    const current = clamp(stored);
    const k = Math.min(MAX, Math.max(MIN, current.k * factor));
    const ratio = k / current.k;
    return clamp({ k, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio });
  }), [clamp]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);


  // While it is open the explorer owns the keyboard: Escape closes it, the
  // arrows pan, + and − zoom; nothing reaches the page underneath.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const pan = 80;
      const moves: Record<string, [number, number]> = { ArrowLeft: [pan, 0], ArrowRight: [-pan, 0], ArrowUp: [0, pan], ArrowDown: [0, -pan] };
      if (event.key === 'Tab') return;
      event.stopPropagation();
      if (event.key === 'Escape') onClose();
      else if (event.key === '+' || event.key === '=') zoomAt(size.w / 2, size.h / 2, 1.5);
      else if (event.key === '-') zoomAt(size.w / 2, size.h / 2, 1 / 1.5);
      else if (moves[event.key]) setView((stored) => { const current = clamp(stored); return clamp({ ...current, x: current.x + moves[event.key][0], y: current.y + moves[event.key][1] }); });
      else if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.key !== 'Enter' && event.key !== ' ') event.preventDefault();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, []);


  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    zoomAt(event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY * 0.0022));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k };
      drag.current = null;
    } else {
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    }
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const rect = event.currentTarget.getBoundingClientRect();
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = pinch.current.k * (d / pinch.current.d);
      zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, target / view.k);
      return;
    }
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start.x = event.clientX;
    start.y = event.clientY;
    start.moved ||= Math.abs(dx) + Math.abs(dy) > 2;
    setView((stored) => { const current = clamp(stored); return clamp({ ...current, x: current.x + dx, y: current.y + dy }); });
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (drag.current?.id === event.pointerId) drag.current = null;
  };

  const shown = clamp(view);
  const plate: CSSProperties = {
    width: box.w * scale,
    height: box.h * scale,
    transform: `translate(${shown.x}px, ${shown.y}px)`,
  };

  return createPortal(
    <div className="hp-explorer" data-nodrag role="dialog" aria-modal="true" aria-label={tx(bi('El mundo, en grande', 'The world, up close'), lang)}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="hp-explorer-panel">
        <header>
          <h2>{tx(bi('El mundo', 'The world'), lang)} <code>{placeMarks.length}</code></h2>
          <p>{tx(bi('Rueda o pellizca para acercar · arrastra para moverte · pasa por un punto para ver dónde es y púlsalo para ver su sello',
            'Scroll or pinch to zoom · drag to move · hover a disc to see where it is, press it to see its stamp'), lang)}</p>
          <div className="hp-explorer-zoom">
            <button type="button" onClick={() => zoomAt(size.w / 2, size.h / 2, 1 / 1.6)} aria-label={tx(bi('Alejar', 'Zoom out'), lang)}>−</button>
            <button type="button" className="hp-explorer-reset" onClick={() => setView({ k: 1, x: NaN, y: NaN })}
              title={tx(bi('Volver a ver el mundo entero', 'Back to the whole world'), lang)}>{tx(bi('Mundo entero', 'Whole world'), lang)}</button>
            <button type="button" onClick={() => zoomAt(size.w / 2, size.h / 2, 1.6)} aria-label={tx(bi('Acercar', 'Zoom in'), lang)}>+</button>
            <button type="button" className="hp-explorer-close" onClick={onClose} aria-label={tx(bi('Cerrar', 'Close'), lang)}>×</button>
          </div>
        </header>
        <div className="hp-explorer-frame" ref={frame} onWheel={onWheel}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          {size.w > 0 && <div className="hp-explorer-plate" style={plate}>
            {world && <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} width="100%" height="100%" aria-hidden="true">
              <path className="hp-explorer-graticule" d={world.graticule} vectorEffect="non-scaling-stroke" />
              <path className="hp-explorer-land" d={world.land} vectorEffect="non-scaling-stroke" />
              <path className="hp-explorer-borders" d={world.borders} vectorEffect="non-scaling-stroke" />
            </svg>}
            {placeMarks.map((mark) => {
              const { place, years } = label(mark, lang);
              const recent = mark.stamps.some(({ year }) => year >= '2026');
              return <button key={mark.key} type="button" className="hp-explorer-mark" data-recent={recent ? '' : undefined}
                style={{ left: (mark.world.x - box.x) * scale, top: (mark.world.y - box.y) * scale }}
                aria-label={`${place} · ${years}`}
                onClick={() => { onClose(); onRead(mark.slug); }}>
                <span><b>{place}</b> {years}</span>
              </button>;
            })}
          </div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
