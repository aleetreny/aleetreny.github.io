import '../petri/instrument.css';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { restingHeights } from './initial-bed';
import { inkTones } from '../petri/ink';
import { advance, at, createBed, HEIGHT, rake, STONE_RADIUS, WIDTH } from './model';

const { figure } = cardLayout('A7', true);
const FIELD_W = 84;
const FIELD_H = 42;
const tones = inkTones([PAPER, TINT.paperSoft, TINT.blueSoft, INK.blue, INK.navy]);
const ROSE = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
// Cut the periodic survey through a low section of the deposited relief.
const VIEW_ORIGIN = { x: -12, y: 43 };

export default function Dunes({ lang, active, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bedRef = useRef<ReturnType<typeof createBed> | null>(null);
  const [stone, setStone] = useState({ x: 40, y: 71 });
  const stoneRef = useRef(stone);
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
    const density = Math.min(26, Math.max(4, pxPerMm * window.devicePixelRatio));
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
          const diagonal = heights[at(gx - 1, gy - 1)] + heights[at(gx + 1, gy - 1)]
            + heights[at(gx - 1, gy + 1)] + heights[at(gx + 1, gy + 1)];
          const z = (4 * heights[at(gx, gy)] + 2 * (west + east + north + south) + diagonal) / 16;
          const slope = east - west + 0.7 * (south - north);
          const band = Math.round((z - slope * 0.15) * 18);
          const [r, g, b] = tones[Math.max(0, Math.min(255, band))];
          data[p] = r;
          data[p + 1] = g;
          data[p + 2] = b;
          data[p + 3] = 255;
        }
      }
      ink.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 0, 0, el.width, el.height);
      canvasPainted(el);
    };
    draw();
    if (!active || !running || reducedMotion) return;
    let frame = 0;
    let count = 0;
    let sum = 0;
    const tick = () => {
      const start = performance.now();
      advance(bed, direction, 650, stoneRef.current);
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
      advance(bedRef.current, next, 7_000, stoneRef.current);
      redraw((value) => value + 1);
    }
  }

  function moveStone(x: number, y: number) {
    if (!active) return;
    const next = {
      x: VIEW_ORIGIN.x + Math.max(STONE_RADIUS, Math.min(WIDTH - STONE_RADIUS, x)),
      y: VIEW_ORIGIN.y + Math.max(STONE_RADIUS, Math.min(HEIGHT - STONE_RADIUS, y)),
    };
    stoneRef.current = next;
    setStone(next);
  }

  function aimStone(event: PointerEvent<HTMLButtonElement>) {
    const box = canvas.current?.getBoundingClientRect();
    if (!box) return;
    moveStone(Math.round((event.clientX - box.left) / box.width * WIDTH),
      Math.round((event.clientY - box.top) / box.height * HEIGHT));
  }

  const screenX = (stone.x - VIEW_ORIGIN.x) * FIELD_W / WIDTH;
  const screenY = (stone.y - VIEW_ORIGIN.y) * FIELD_H / HEIGHT;
  const label = tx({ es: 'Dirección del viento', en: 'Wind direction' }, lang);
  const degrees = String(direction * 45).padStart(3, '0');
  return (
    <Card size="A7" landscape code="S1·04" title={meta.name} lang={lang} legend={
      <span className="science-reading">θ {degrees}° · Δh 2 · {tx({ es: 'SEGÚN WERNER', en: 'AFTER WERNER' }, lang)} 1995</span>
    }>
      <button className="science-focus"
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
      <button className="science-focus" type="button" data-nodrag data-action="stone"
        aria-label={tx({ es: 'Mover la piedra con el puntero o las flechas', en: 'Move the stone with the pointer or arrow keys' }, lang)}
        onPointerDown={(event) => {
          if (!active || event.button !== 0) return;
          event.stopPropagation();
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) aimStone(event);
        }}
        onKeyDown={(event) => {
          const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
          const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
          if (!dx && !dy) return;
          event.preventDefault();
          event.stopPropagation();
          moveStone(stone.x - VIEW_ORIGIN.x + dx * 2, stone.y - VIEW_ORIGIN.y + dy * 2);
        }}
        style={{ position: 'absolute', left: screenX * MM, top: (3 + screenY) * MM, width: 6 * MM, height: 6 * MM,
          transform: 'translate(-50%, -50%)', padding: 0, background: 'transparent', border: 0, touchAction: 'none', cursor: 'grab' }}>
        <svg viewBox="0 0 6 6" width="100%" aria-hidden="true" style={{ display: 'block' }}>
          <path d="M.4 3.7 1 1.7 3.4 .65 5.4 1.6 5.65 3.6 4.2 5.3 1.6 5.1Z" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
          <path d="M.4 3.7 2.2 3 3.4 .65M2.2 3 4.2 5.3 5.65 3.6Z" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        </svg>
      </button>
      <button className="science-tab" type="button" data-nodrag data-action="rake"
        style={{ position: 'absolute', top: 33 * MM, right: 0, width: (figure.w - FIELD_W - 1) * MM, paddingInline: 0, cursor: 'pointer' }}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => {
          if (!active || !bedRef.current) return;
          setRunning(false);
          rake(bedRef.current);
          redraw((value) => value + 1);
        }}>
        {tx({ es: 'Rastrillo', en: 'Rake' }, lang)}
      </button>
      <button className="science-focus"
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
          <text x="8" y="2.3" fill={INK.navy} fontFamily={FONT.code} fontSize={pt(6.5)} textAnchor="middle">N</text>
          <text x="8" y="15.6" fill={TINT.muted} fontFamily={FONT.code} fontSize={pt(6.5)} textAnchor="middle">{degrees}°</text>
        </svg>
      </button>
    </Card>
  );
}
