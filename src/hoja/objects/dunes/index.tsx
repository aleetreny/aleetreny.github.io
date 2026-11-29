import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { restingHeights } from './initial-bed';
import { advance, at, createBed, HEIGHT, WIDTH } from './model';

const { figure } = cardLayout('A7', true);
const FIELD_W = 84;
const FIELD_H = 42;
const tones = [PAPER, TINT.selectedSoft, TINT.blueSoft, TINT.blueSoft, INK.blue, INK.blue, TINT.blueHover, TINT.blueHover].map(
  (c) => [1, 3, 5].map((start) => parseInt(c.slice(start, start + 2), 16)),
);
const ROSE = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
// Cut the periodic survey through a low section of the deposited relief.
const VIEW_ORIGIN = { x: -12, y: 43 };

export default function Dunes({ lang, active, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bedRef = useRef<ReturnType<typeof createBed> | null>(null);
  const [direction, setDirection] = useState(2);
  const [running, setRunning] = useState(false);
  const [revision, redraw] = useState(0);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    if (!bedRef.current) {
      bedRef.current = createBed();
      restingHeights(bedRef.current.heights);
    }
    const bed = bedRef.current;
    const density = Math.min(12, Math.max(2, pxPerMm * window.devicePixelRatio));
    el.width = Math.round(FIELD_W * density);
    el.height = Math.round(FIELD_H * density);
    const small = document.createElement('canvas');
    small.width = WIDTH;
    small.height = HEIGHT;
    const ink = small.getContext('2d')!;
    const image = ink.createImageData(WIDTH, HEIGHT);
    const draw = () => {
      const { data } = image;
      const { heights } = bed;
      for (let y = 0, p = 0; y < HEIGHT; y += 1) {
        for (let x = 0; x < WIDTH; x += 1, p += 4) {
          const gx = x + VIEW_ORIGIN.x, gy = y + VIEW_ORIGIN.y;
          const west = heights[at(gx - 1, gy)], east = heights[at(gx + 1, gy)];
          const north = heights[at(gx, gy - 1)], south = heights[at(gx, gy + 1)];
          const z = (4 * heights[at(gx, gy)] + west + east + north + south) / 8;
          const slope = east - west + 0.7 * (south - north);
          const band = Math.floor((z - slope * 0.22) / 2);
          const [r, g, b] = tones[Math.max(0, Math.min(tones.length - 1, band))];
          data[p] = r;
          data[p + 1] = g;
          data[p + 2] = b;
          data[p + 3] = 255;
        }
      }
      ink.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(small, 0, 0, el.width, el.height);
    };
    draw();
    if (!active || !running || reducedMotion) return;
    let frame = 0;
    let count = 0;
    let sum = 0;
    const tick = () => {
      const start = performance.now();
      advance(bed, direction, 650);
      draw();
      sum += performance.now() - start;
      if (++count === 30) {
        el.dataset.frameMs = (sum / count).toFixed(3);
        count = sum = 0;
      }
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [active, direction, pxPerMm, reducedMotion, revision, running]);

  function wind(next: number) {
    if (!active) return;
    setDirection(next);
    setRunning(true);
    if (reducedMotion && bedRef.current) {
      advance(bedRef.current, next, 7_000);
      redraw((value) => value + 1);
    }
  }

  const label = tx({ es: 'Dirección del viento', en: 'Wind direction' }, lang);
  const degrees = String(direction * 45).padStart(3, '0');
  const style = { fontFamily: FONT.code, fontSize: pt(6) * MM, color: INK.navy };
  return (
    <Card size="A7" landscape code="S1·04" title={meta.name} lang={lang} legend={
      <span style={style}>θ {degrees}° &nbsp; / &nbsp; Δh 2 &nbsp; / &nbsp; WERNER 1995</span>
    }>
      <button
        type="button" data-action="wind" data-nodrag
        aria-label={tx(reducedMotion ? { es: 'Avanzar la arena', en: 'Step the sand' } : { es: 'Activar o parar el viento', en: 'Start or stop wind' }, lang)}
        aria-pressed={reducedMotion ? undefined : running}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => { if (reducedMotion || !running) wind(direction); else setRunning(false); }}
        style={{
          position: 'absolute', top: 3 * MM, left: 0, width: FIELD_W * MM, height: FIELD_H * MM, boxSizing: 'content-box',
          border: `${0.25 * MM}px solid ${INK.navy}`, padding: 0, background: PAPER, cursor: 'pointer',
        }}
      >
        <canvas ref={canvas} aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }} />
      </button>
      <button
        type="button" data-nodrag aria-label={`${label} · ${degrees}°`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          if (!event.detail) { wind((direction + 1) % 8); return; }
          const box = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - box.left - box.width / 2;
          const y = event.clientY - box.top - box.height / 2;
          wind((Math.round(Math.atan2(x, -y) / (Math.PI / 4)) + 8) % 8);
        }}
        onKeyDown={(event) => {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
          if (!step) return;
          event.preventDefault();
          event.stopPropagation();
          wind((direction + step + 8) % 8);
        }}
        style={{
          position: 'absolute', border: 0, padding: 0, top: 14 * MM, right: 0,
          background: PAPER, width: (figure.w - FIELD_W - 1) * MM, cursor: 'crosshair',
        }}
      >
        <svg viewBox="0 0 16 16" width="100%" aria-hidden="true" style={{ display: 'block' }}>
          <circle cx="8" cy="8" r="5.1" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
          {ROSE.map((point, i) => <path key={point} d="M8 3v1" transform={`rotate(${i * 45} 8 8)`} stroke={INK.navy} strokeWidth=".25" />)}
          <path d="M8 4.2 9.65 9.8 8 9 6.35 9.8Z" transform={`rotate(${direction * 45} 8 8)`}
            stroke={INK.navy} strokeWidth=".25" fill={running && !reducedMotion ? INK.lime : TINT.blueSoft} />
          <text x="8" y="2.3" fill={INK.navy} fontFamily={FONT.code} fontSize={pt(6)} textAnchor="middle">N</text>
          <text x="8" y="15.6" fill={INK.navy} fontFamily={FONT.code} fontSize={pt(6)} textAnchor="middle">{degrees}°</text>
        </svg>
      </button>
    </Card>
  );
}
