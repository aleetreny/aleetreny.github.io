import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, LIGHT, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { advance, createSites, PITCH, WAVELENGTH_MM, type Magnet } from './model';

const DIAMETER = 70;
const POOL = 60;
const CENTRE = DIAMETER / 2;
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3],
};
const inks = [INK.navy, TINT.blueHover, INK.blue, TINT.blueSoft, TINT.paperSoft];

function coneStamps(density: number) {
  const size = Math.ceil(5.5 * density);
  const radius = PITCH * 0.25 * density;
  return Array.from({ length: 12 }, (_, index) => {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = size;
    const ctx = stamp.getContext('2d')!;
    const height = (index + 1) / 12;
    const slope = height * 2.35 / (PITCH * 0.25);
    const norm = Math.hypot(1, slope);
    const r = radius * (0.62 + 0.38 * (index + 1) / 12);
    const facets = 16;
    for (let i = 0; i < facets; i += 1) {
      const a = i * Math.PI * 2 / facets;
      const b = (i + 1) * Math.PI * 2 / facets;
      const middle = (a + b) / 2;
      const light = (slope * (LIGHT.x * Math.cos(middle) + LIGHT.y * Math.sin(middle)) + LIGHT.z) / norm;
      ctx.beginPath();
      ctx.moveTo(size / 2, size / 2);
      for (const angle of [a - 0.02, b + 0.02]) {
        ctx.lineTo(size / 2 + r * Math.cos(angle), size / 2 + r * Math.sin(angle));
      }
      ctx.fillStyle = inks[Math.max(0, Math.min(inks.length - 1, Math.floor((0.09 + Math.sqrt(height) * light) * inks.length)))];
      ctx.fill();
    }
    return stamp;
  });
}

export default function Ferrofluid({ active, lang, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef<Magnet | null>(null);
  const pinned = useRef(false);
  const [sites] = useState(createSites);
  const sample = useRef<(step?: boolean) => void>(() => {});
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const density = Math.min(13, Math.max(2, pxPerMm * window.devicePixelRatio));
    el.width = el.height = Math.round(POOL * density);
    const stamps = coneStamps(density);
    const toPixel = (mm: number) => (mm - (DIAMETER - POOL) / 2) * el.width / POOL;
    const draw = () => {
      ctx.fillStyle = INK.navy;
      ctx.fillRect(0, 0, el.width, el.height);
      for (const site of sites) {
        if (site.height < 0.09) continue;
        const image = stamps[Math.min(11, Math.floor(site.height * 5.1))];
        ctx.drawImage(image, toPixel(site.x) - image.width / 2, toPixel(site.y) - image.height / 2);
      }
      const magnet = target.current;
      if (!magnet) return;
      ctx.beginPath();
      ctx.arc(toPixel(magnet.x), toPixel(magnet.y), 3.05 * density, 0, Math.PI * 2);
      ctx.strokeStyle = INK.lime;
      ctx.lineWidth = 0.25 * density;
      ctx.stroke();
    };
    let id = 0;
    let visible = false;
    let last = 0;
    let count = 0;
    let sum = 0;
    const tick = (now: number) => {
      id = 0;
      const start = performance.now();
      const moving = advance(sites, target.current, last ? Math.min(0.034, (now - last) / 1000) : 1 / 60);
      draw();
      sum += performance.now() - start;
      if (++count === 12 || !moving) {
        if (sum > 0) el.dataset.frameMs = (sum / count).toFixed(3);
        count = sum = 0;
      }
      last = moving ? now : 0;
      if (moving) id = requestAnimationFrame(tick);
    };
    sample.current = (step) => {
      if (!active) return;
      if (reducedMotion && step) {
        const start = performance.now();
        advance(sites, target.current, target.current ? 0.28 : 1);
        draw();
        el.dataset.frameMs = (performance.now() - start).toFixed(3);
      } else if (!reducedMotion && visible && !id) id = requestAnimationFrame(tick);
    };
    draw();
    if (!active || reducedMotion) return;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(id);
      id = last = 0;
      if (visible && (target.current || sites.some((site) => site.height > 0))) id = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(id); };
  }, [active, pxPerMm, reducedMotion, sites]);

  function magnet(point: Magnet | null, step = false) {
    if (!active) return;
    const turning = Boolean(point) !== Boolean(target.current);
    target.current = point;
    if (turning) setOn(Boolean(point));
    sample.current(step);
  }

  function locate(event: { currentTarget: HTMLButtonElement; clientX: number; clientY: number }) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = 5 + (event.clientX - box.left) / box.width * POOL;
    const y = 5 + (event.clientY - box.top) / box.height * POOL;
    const r = Math.hypot(x - CENTRE, y - CENTRE);
    const k = Math.min(1, 28 / (r || 1));
    return { x: CENTRE + (x - CENTRE) * k, y: CENTRE + (y - CENTRE) * k };
  }

  return (
    <div style={{ position: 'relative', width: DIAMETER * MM, height: DIAMETER * MM, filter: BODY_SHADOW_FILTER }}>
      <svg viewBox="0 0 70 70" width={DIAMETER * MM} height={DIAMETER * MM} aria-hidden="true">
        <circle cx="35" cy="35" r="34.875" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="35" cy="35" r="33.35" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="35" cy="35" r="30.4" fill={INK.navy} stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button
        type="button" data-action="magnet" data-nodrag
        aria-label={tx({ es: 'Acercar o retirar el imán. Usa las flechas para moverlo.', en: 'Bring the magnet close or remove it. Use arrow keys to move it.' }, lang)}
        aria-pressed={on}
        onPointerDown={(event) => event.stopPropagation()}
        onPointerMove={(event) => {
          if (!reducedMotion && !pinned.current && event.pointerType !== 'touch') magnet(locate(event));
        }}
        onPointerLeave={() => { if (!pinned.current && !reducedMotion) magnet(null); }}
        onBlur={() => {
          if (!pinned.current) magnet(null, true);
        }}
        onKeyDown={(event) => {
          const delta = directions[event.key];
          if (event.key === 'Escape') { pinned.current = false; magnet(null, true); return; }
          if (!delta) return;
          event.preventDefault();
          event.stopPropagation();
          pinned.current = true;
          const point = target.current ?? { x: CENTRE, y: CENTRE };
          const x = point.x + delta[0], y = point.y + delta[1];
          if (Math.hypot(x - CENTRE, y - CENTRE) <= 28) magnet({ x, y }, true);
        }}
        onClick={(event) => {
          if (pinned.current) {
            pinned.current = false;
            magnet(null, true);
          } else {
            pinned.current = true;
            magnet(event.detail ? locate(event) : { x: CENTRE, y: CENTRE }, true);
          }
        }}
        style={{
          position: 'absolute', inset: 5 * MM, border: 0, padding: 0, borderRadius: '50%',
          overflow: 'hidden', background: INK.navy, cursor: 'crosshair',
        }}
      >
        <canvas ref={canvas} aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }} />
      </button>
      <svg viewBox="0 0 70 70" width={DIAMETER * MM} height={DIAMETER * MM} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <path d="M 7 30 A 28.5 28.5 0 0 1 27 7.6" fill="none" stroke={TINT.muted} strokeWidth=".25" />
        <path d="M 55 55 A 28.5 28.5 0 0 0 62 47" fill="none" stroke={TINT.muted} strokeWidth=".25" />
        <text x="35" y="13" textAnchor="middle" fill={PAPER} fontFamily={FONT.code} fontSize={pt(6)}>S1·05  /  ROSENSWEIG</text>
        <text x="35" y="57.5" textAnchor="middle" fill={PAPER} fontFamily={FONT.code} fontSize={pt(6)}>λ {WAVELENGTH_MM.toFixed(2)} mm</text>
        <path d={`M${35 - WAVELENGTH_MM / 2} 59.6 h${WAVELENGTH_MM}`} fill="none" stroke={PAPER} strokeWidth=".25" />
      </svg>
    </div>
  );
}
