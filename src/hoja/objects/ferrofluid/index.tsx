import '../petri/instrument.css';
import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, LIGHT, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { advance, createSites, PITCH, WAVELENGTH_MM, type Magnet } from './model';

const DIAMETER = 70;
const POOL = 60;
const CENTRE = DIAMETER / 2;
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3],
};
/** Orthographic view of the cone relief from slightly off the surface normal.
 *  The flanks roll into the bath at their base and the tip rises out of it. */
function coneStamps(density: number) {
  const size = Math.ceil(13 * density);
  const lightAngle = Math.atan2(LIGHT.y, LIGHT.x);
  return Array.from({ length: 24 }, (_, index) => {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = size;
    const ctx = stamp.getContext('2d')!;
    ctx.setTransform(density, 0, 0, density, size / 2, size / 2);
    const height = (index + 1) / 24;
    const radius = PITCH * (0.18 + height * 0.23);
    const apex = -height * 4.2;
    const lightX = Math.cos(lightAngle) * radius;
    const lightY = Math.sin(lightAngle) * radius * 0.42;
    const meniscus = ctx.createRadialGradient(lightX * 0.3, lightY * 0.3, 0, 0, 0, radius);
    meniscus.addColorStop(0, INK.navy);
    meniscus.addColorStop(0.58, TINT.blueHover);
    meniscus.addColorStop(0.87, TINT.blueHover);
    meniscus.addColorStop(1, `${INK.navy}00`);
    ctx.save();
    ctx.scale(1, 0.54);
    ctx.fillStyle = meniscus;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();

    const flank = ctx.createLinearGradient(lightX, lightY, -lightX, -lightY);
    flank.addColorStop(0, INK.navy);
    flank.addColorStop(0.27, TINT.blueHover);
    flank.addColorStop(0.46, TINT.blueSoft);
    flank.addColorStop(0.63, INK.blue);
    flank.addColorStop(1, INK.navy);
    ctx.fillStyle = flank;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.bezierCurveTo(-radius * .43, -.02, -.15, apex * .84, 0, apex);
    ctx.bezierCurveTo(.19, apex * .86, radius * .53, -.02, radius, 0);
    ctx.bezierCurveTo(radius * .53, radius * .57, -radius * .62, radius * .58, -radius, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-radius * .16, apex * .69);
    ctx.quadraticCurveTo(-radius * .24, apex * .38, -radius * .48, radius * .15);
    ctx.strokeStyle = TINT.blueSoft;
    ctx.lineWidth = 0.25;
    ctx.globalAlpha = LIGHT.z * height;
    ctx.stroke();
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
    const density = Math.min(26, Math.max(4, pxPerMm * window.devicePixelRatio));
    el.width = el.height = Math.round(POOL * density);
    const stamps = coneStamps(density);
    const toPixel = (mm: number) => (mm - (DIAMETER - POOL) / 2) * el.width / POOL;
    const draw = () => {
      const magnet = target.current;
      ctx.fillStyle = INK.navy;
      ctx.fillRect(0, 0, el.width, el.height);
      ctx.beginPath();
      ctx.ellipse(el.width / 2, el.height / 2, el.width * .478, el.height * .478, 0, 0, 2 * Math.PI);
      ctx.strokeStyle = TINT.blueHover;
      ctx.lineWidth = 0.25 * density;
      ctx.stroke();
      if (magnet) {
        const x = toPixel(magnet.x), y = toPixel(magnet.y);
        const bath = ctx.createRadialGradient(x, y, 0, x, y, 24 * density);
        bath.addColorStop(0, `${TINT.blueHover}b0`);
        bath.addColorStop(1, `${TINT.blueHover}00`);
        ctx.fillStyle = bath;
        ctx.fillRect(0, 0, el.width, el.height);
      }
      for (const site of sites) {
        if (site.height < 0.08) continue;
        const image = stamps[Math.min(stamps.length - 1, Math.floor(site.height * 9.9))];
        // Illustrative inward lean of the elevated relief. The underlying
        // wavelength and base-site lattice stay fixed.
        const lean = site.height * 0.052;
        const x = site.x + (magnet ? (magnet.x - site.x) * lean : 0);
        const y = site.y + (magnet ? (magnet.y - site.y) * lean : 0);
        ctx.drawImage(image, toPixel(x) - image.width / 2, toPixel(y) - image.height / 2);
      }
      if (magnet) {
        ctx.beginPath();
        ctx.arc(toPixel(magnet.x), toPixel(magnet.y), 3.05 * density, 0, Math.PI * 2);
        ctx.strokeStyle = INK.lime;
        ctx.lineWidth = 0.25 * density;
        ctx.stroke();
      }
      canvasPainted(el);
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
    <div style={{ position: 'relative', width: DIAMETER * MM, height: DIAMETER * MM, borderRadius: '50%', boxShadow: BODY_BOX_SHADOW }}>
      <svg viewBox="0 0 70 70" width={DIAMETER * MM} height={DIAMETER * MM} style={{ display: 'block' }} aria-hidden="true">
        <circle cx="35" cy="35" r="34.875" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="35" cy="35" r="33.35" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="35" cy="35" r="30.4" fill={INK.navy} stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button className="science-focus"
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
        <path d="M 7 30 A 28.5 28.5 0 0 1 27 7.6" fill="none" stroke={TINT.blueSoft} strokeWidth=".25" />
        <path d="M 55 55 A 28.5 28.5 0 0 0 62 47" fill="none" stroke={TINT.blueSoft} strokeWidth=".25" />
        <text x="35" y="13" textAnchor="middle" fill={PAPER} fontFamily={FONT.code} fontSize={pt(6)}>S1·05  /  ROSENSWEIG</text>
        <text x="35" y="57.5" textAnchor="middle" fill={TINT.blueSoft} fontFamily={FONT.code} fontSize={pt(5.5)}>λ {WAVELENGTH_MM.toFixed(2)}{'\u2009'}mm</text>
        <path d={`M${35 - WAVELENGTH_MM / 2} 59.6 h${WAVELENGTH_MM}`} fill="none" stroke={PAPER} strokeWidth=".25" />
      </svg>
    </div>
  );
}
