// The world map, taken off the poster and laid out large: zoom with the wheel,
// a pinch or the buttons, drag to move, and press a disc to read its stamp.
// It draws the same vector plate the poster uses, so it stays sharp at any
// zoom, and keeps the discs a constant size on screen so they never merge.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { createPortal } from 'react-dom';
import { tx, bi, type Lang } from '../i18n';
import { imageSource } from '../content/model';
import { boxes, placeMarks, type PlaceMark } from './landscape';
import type { Drawing } from './worldDrawing';
import './explorer.css';
export type { Drawing } from './worldDrawing';

const MIN = 1;
const MAX = 28;
const box = boxes.world;

type View = { k: number; x: number; y: number };
/** The world drawn finely once, in poster millimetres, for any zoom. */
let drawing: Promise<Drawing> | undefined;
export function drawWorld() {
  drawing ??= new Promise<Drawing>((resolve, reject) => {
    const worker = new Worker(new URL('./worldDrawing.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<{ drawing: Drawing } | { error: string }>) => {
      worker.terminate();
      if ('drawing' in data) resolve(data.drawing);
      else reject(new Error(data.error));
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message));
    };
  }).catch(async () => {
    const { buildWorldDrawing } = await import('./worldDrawing');
    return buildWorldDrawing();
  }).catch((error: unknown) => {
    drawing = undefined;
    throw error;
  });
  return drawing;
}

const label = (mark: PlaceMark, lang: Lang) => tx(mark.name, lang);

/** A disc opens its city's photograph here, over the map; `onRead` is kept
 *  for callers but the explorer no longer hands a city back to the page. */
export function WorldExplorer({ lang, onClose }: { lang: Lang; onRead?: (slug: string) => void; onClose: () => void }) {
  const frame = useRef<HTMLDivElement | null>(null);
  const plateRef = useRef<HTMLDivElement | null>(null);
  const marksRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const viewRef = useRef<View>({ k: 1, x: NaN, y: NaN });
  // Committed vector raster scale: pan/zoom runs purely on GPU transforms in
  // rAF without React re-renders, then re-commits the crisp SVG box on settle.
  const [rasterK, setRasterK] = useState(1);
  const rasterKRef = useRef(1);
  const rafRef = useRef(0);
  const settleRef = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number } | null>(null);
  const [world, setWorld] = useState<Drawing | null>(null);
  useEffect(() => { let live = true; void drawWorld().then((d) => { if (live) setWorld(d); }); return () => { live = false; }; }, []);

  // At k = 1 the map covers the whole frame, so nothing floats in white.
  const base = Math.max(size.w / box.w, size.h / box.h);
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

  const paintDom = useCallback(() => {
    rafRef.current = 0;
    const plate = plateRef.current;
    const marks = marksRef.current;
    if (!plate || !size.w || !size.h) return;
    const shown = clamp(viewRef.current);
    viewRef.current = shown;
    const ratio = shown.k / rasterKRef.current;
    plate.style.transform = Math.abs(ratio - 1) < 1e-4
      ? `translate3d(${shown.x.toFixed(2)}px,${shown.y.toFixed(2)}px,0)`
      : `translate3d(${shown.x.toFixed(2)}px,${shown.y.toFixed(2)}px,0) scale(${ratio.toFixed(6)})`;
    if (marks) {
      const scale = base * shown.k;
      const children = marks.children;
      for (let i = 0; i < placeMarks.length; i++) {
        const el = children[i] as HTMLElement | undefined;
        if (!el) continue;
        const mark = placeMarks[i];
        const mx = shown.x + (mark.world.x - box.x) * scale;
        const my = shown.y + (mark.world.y - box.y) * scale;
        el.style.transform = `translate3d(${mx.toFixed(2)}px,${my.toFixed(2)}px,0)`;
      }
    }
  }, [base, clamp, size.h, size.w]);

  const schedulePaint = useCallback((zoomed: boolean) => {
    plateRef.current?.toggleAttribute('data-gesturing', true);
    if (!rafRef.current) rafRef.current = requestAnimationFrame(paintDom);
    window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => {
      plateRef.current?.toggleAttribute('data-gesturing', false);
      if (zoomed || Math.abs(viewRef.current.k / rasterKRef.current - 1) > 0.01) {
        const nextK = viewRef.current.k;
        rasterKRef.current = nextK;
        setRasterK(nextK);
      }
    }, 140);
  }, [paintDom]);

  const setViewDirect = useCallback((updater: (current: View) => View, zoomed = false) => {
    const current = clamp(viewRef.current);
    viewRef.current = clamp(updater(current));
    schedulePaint(zoomed);
  }, [clamp, schedulePaint]);

  const zoomAt = useCallback((px: number, py: number, factor: number) => setViewDirect((current) => {
    const k = Math.min(MAX, Math.max(MIN, current.k * factor));
    const ratio = k / current.k;
    return { k, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio };
  }, true), [setViewDirect]);

  useLayoutEffect(() => {
    rasterKRef.current = rasterK;
    paintDom();
  }, [paintDom, rasterK, size]);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    window.clearTimeout(settleRef.current);
  }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [open, setOpen] = useState<PlaceMark | null>(null);
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);

  // While it is open the explorer owns the keyboard: Escape closes it, the
  // arrows pan, + and − zoom; nothing reaches the page underneath.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const pan = 80;
      const moves: Record<string, [number, number]> = { ArrowLeft: [pan, 0], ArrowRight: [-pan, 0], ArrowUp: [0, pan], ArrowDown: [0, -pan] };
      if (event.key === 'Tab') return;
      event.stopPropagation();
      if (event.key === 'Escape') { if (openRef.current) setOpen(null); else onClose(); }
      else if (event.key === '+' || event.key === '=') zoomAt(size.w / 2, size.h / 2, 1.5);
      else if (event.key === '-') zoomAt(size.w / 2, size.h / 2, 1 / 1.5);
      else if (moves[event.key]) setViewDirect((current) => ({ ...current, x: current.x + moves[event.key][0], y: current.y + moves[event.key][1] }));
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
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: viewRef.current.k };
      drag.current = null;
    } else {
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    }
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const rect = event.currentTarget.getBoundingClientRect();
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = pinch.current.k * (d / pinch.current.d);
      zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, target / viewRef.current.k);
      return;
    }
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start.x = event.clientX;
    start.y = event.clientY;
    start.moved ||= Math.abs(dx) + Math.abs(dy) > 2;
    setViewDirect((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (drag.current?.id === event.pointerId) drag.current = null;
  };

  const plateScale = base * rasterK;

  return createPortal(
    <div className="hp-explorer" data-nodrag role="dialog" aria-modal="true" aria-label={tx(bi('El mundo, en grande', 'The world, up close'), lang)}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="hp-explorer-panel">
        <header>
          <h2>{tx(bi('El mundo', 'The world'), lang)} <code>{placeMarks.length}</code></h2>
          <p>{tx(bi('Rueda o pellizca para acercar · arrastra para moverte · pasa por un punto para ver dónde es y púlsalo para ver su foto',
            'Scroll or pinch to zoom · drag to move · hover a disc to see where it is, press it to see its photo'), lang)}</p>
          <div className="hp-explorer-zoom">
            <button type="button" onClick={() => zoomAt(size.w / 2, size.h / 2, 1 / 1.6)} aria-label={tx(bi('Alejar', 'Zoom out'), lang)}>−</button>
            <button type="button" className="hp-explorer-reset" onClick={() => {
              viewRef.current = { k: 1, x: NaN, y: NaN };
              schedulePaint(true);
            }}
              title={tx(bi('Volver a ver el mundo entero', 'Back to the whole world'), lang)}>{tx(bi('Mundo entero', 'Whole world'), lang)}</button>
            <button type="button" onClick={() => zoomAt(size.w / 2, size.h / 2, 1.6)} aria-label={tx(bi('Acercar', 'Zoom in'), lang)}>+</button>
            <button type="button" className="hp-explorer-close" onClick={onClose} aria-label={tx(bi('Cerrar', 'Close'), lang)}>×</button>
          </div>
        </header>
        <div className="hp-explorer-frame" ref={frame} onWheel={onWheel}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          {size.w > 0 && <>
            <div className="hp-explorer-plate" ref={plateRef} style={{ width: box.w * plateScale, height: box.h * plateScale }}>
              {world && <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} width="100%" height="100%" aria-hidden="true">
                <path className="hp-explorer-graticule" d={world.graticule} vectorEffect="non-scaling-stroke" />
                <path className="hp-explorer-land" d={world.land} vectorEffect="non-scaling-stroke" />
                <path className="hp-explorer-borders" d={world.borders} vectorEffect="non-scaling-stroke" />
              </svg>}
            </div>
            <div className="hp-explorer-marks" ref={marksRef}>
              {placeMarks.map((mark) => {
                const place = label(mark, lang);
                return <button key={mark.key} type="button" className="hp-explorer-mark"
                  data-open={open?.key === mark.key ? '' : undefined}
                  aria-label={place}
                  onClick={() => setOpen(mark)}>
                  <span><b>{place}</b></span>
                </button>;
              })}
            </div>
          </>}
          {open && <figure className="hp-explorer-card" key={open.key} lang={lang}
            onPointerDown={(event) => event.stopPropagation()} onWheel={(event) => event.stopPropagation()}>
            <img src={imageSource(open.photo, 'large')} alt={tx(open.name, lang)} decoding="async" />
            <figcaption>
              <code>{open.code} · {tx(open.country, lang)}</code>
              <strong>{tx(open.name, lang)}</strong>
            </figcaption>
            <button type="button" className="hp-explorer-card-close" onClick={() => setOpen(null)}
              aria-label={tx(bi('Cerrar la foto', 'Close the photo'), lang)}>×</button>
          </figure>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
