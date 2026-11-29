import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { CELLS, FIELD, SPEED, streamline, trackLength, WALL } from './model';

const DIAMETER = 45;
const readable = { fontFamily: FONT.code, color: INK.navy, fontSize: pt(6) * MM, lineHeight: 1 };

export default function Chloroplast({ lang, active, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const seconds = useRef(0);
  const [open, setOpen] = useState(false);
  const [revision, redraw] = useState(0);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !open) return;
    el.width = el.height = Math.min(920, Math.max(90, Math.round(DIAMETER * pxPerMm * window.devicePixelRatio)));
    const scale = el.width / FIELD;
    const wallLayer = document.createElement('canvas');
    wallLayer.width = wallLayer.height = el.width;
    const walls = wallLayer.getContext('2d')!;
    walls.setTransform(scale, 0, 0, scale, 0, 0);
    walls.fillStyle = TINT.fieldLine;
    walls.fillRect(0, 0, FIELD, FIELD);
    for (const { x, y, w, h } of CELLS) {
      walls.beginPath();
      walls.roundRect(x + WALL / 2, y + WALL / 2, w - WALL, h - WALL, 5);
      walls.fillStyle = TINT.paperSoft;
      walls.fill();
      walls.lineWidth = WALL;
      walls.strokeStyle = TINT.muted;
      walls.stroke();
      walls.beginPath();
      walls.roundRect(x + 17, y + 17, w - 34, h - 34, 11);
      walls.fillStyle = PAPER;
      walls.fill();
      walls.lineWidth = 0.9;
      walls.strokeStyle = TINT.fieldLine;
      walls.stroke();
    }
    const visible = CELLS.flatMap((cell) => cell.plastids.map((p) => {
      const w = cell.w - p.inset * 2;
      const h = cell.h - p.inset * 2;
      const radius = Math.min(14, h * 0.45);
      return { ...p, w, h, radius, x: cell.x + p.inset, y: cell.y + p.inset, rate: cell.rotation * SPEED / trackLength(w, h, radius) };
    }));
    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(wallLayer, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      for (const tone of [true, false]) {
        ctx.beginPath();
        for (const p of visible) {
          if (p.tone !== tone) continue;
          const phase = p.phase + p.rate * seconds.current;
          const point = streamline(p.w, p.h, p.radius, phase);
          const x = p.x + point.x, y = p.y + point.y;
          if (Math.hypot(x - FIELD / 2, y - FIELD / 2) > FIELD / 2 + 4) continue;
          ctx.moveTo(x + p.width * Math.cos(point.angle), y + p.width * Math.sin(point.angle));
          ctx.ellipse(x, y, p.width, 1.8, point.angle, 0, Math.PI * 2);
        }
        ctx.fillStyle = tone ? TINT.blueHover : TINT.blueSoft;
        ctx.fill();
      }
    };
    draw();
    if (!active || reducedMotion) return;
    let id = 0;
    let last = 0;
    let count = 0;
    let sum = 0;
    const tick = (now: number) => {
      const start = performance.now();
      seconds.current += last ? Math.min(0.04, (now - last) / 1000) : 0;
      last = now;
      draw();
      sum += performance.now() - start;
      if (++count === 30) {
        el.dataset.frameMs = (sum / count).toFixed(3);
        count = sum = 0;
      }
      id = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      last = 0;
      if (entry.isIntersecting) id = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(id); };
  }, [active, open, pxPerMm, reducedMotion, revision]);

  return (
    <div style={{ width: 75 * MM, height: 25 * MM, position: 'relative', boxShadow: TABLE_SHADOW, borderRadius: 0.65 * MM }}>
      <svg viewBox="0 0 75 25" width={75 * MM} height={25 * MM} aria-hidden="true" style={{ display: 'block' }}>
        <rect x=".125" y=".125" width="74.75" height="24.75" rx=".65" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <path d="M1 23.8V1.2H73.8 M73.8 1.2V23.8H1" fill="none" stroke={PAPER} strokeWidth=".25" />
        <path d="M25 .4v24.2H1V.4Z" fill={PAPER} />
        <path d="M25 .4v24.2" stroke={TINT.fieldLine} strokeWidth=".25" />
        <text x="3" y="5.8" fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}>S1·03</text>
        <text x="3" y="12.2" fontFamily={FONT.text} fontStyle="italic" fontSize={pt(9)} fill={INK.navy}>Elodea sp.</text>
        <text x="3" y="18.4" fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}>{SPEED.toFixed(1)} µm/s</text>
        <rect x="41" y="1.5" width="22" height="22" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <rect x="41.65" y="2.15" width="20.7" height="20.7" fill={TINT.paperSoft} stroke={TINT.fieldLine} strokeWidth=".25" />
        <path d="M44.6 17.2 Q48 8 59.4 6.6 Q59.5 15.3 44.6 17.2Z" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
        <path d="m44.2 18 13.6-9.8m-10.6 7.2 1.1-4m2 2 4.1-.3m-1.1-1.9 1.1-3" fill="none" stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button
        type="button" data-nodrag data-action="eyepiece"
        aria-expanded={open}
        aria-label={tx(open ? { es: 'Cerrar ocular', en: 'Close eyepiece' } : { es: 'Abrir ocular', en: 'Open eyepiece' }, lang)}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => { if (active) setOpen(!open); }}
        style={{
          ...readable, position: 'absolute', width: (open ? 20 : 22) * MM, height: (open ? 4.8 : 22) * MM,
          left: (open ? 26 : 41) * MM, top: (open ? 20 : 1.5) * MM, border: open ? `${0.25 * MM}px solid ${INK.navy}` : 0,
          background: open ? INK.lime : 'transparent', padding: 0, cursor: 'pointer', zIndex: 1,
        }}
      >{open ? tx({ es: 'CERRAR', en: 'CLOSE' }, lang) : null}</button>
      {open && (
        <div style={{
          position: 'absolute', top: -23 * MM, left: 29.5 * MM, width: DIAMETER * MM, height: DIAMETER * MM,
          borderRadius: '50%', border: `${0.25 * MM}px solid ${INK.navy}`, background: PAPER,
          boxShadow: TABLE_SHADOW, overflow: 'hidden',
        }}>
          <canvas ref={canvas} aria-label={tx({ es: 'Vista del tejido de elodea', en: 'View of Elodea leaf tissue' }, lang)} role="img"
            style={{ width: '100%', height: '100%', display: 'block' }} />
          <svg viewBox="0 0 45 45" width="100%" height="100%" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <circle cx="22.5" cy="22.5" r="21.75" stroke={PAPER} strokeWidth=".25" fill="none" />
            <rect x="17" y="34.7" width="11" height="5" fill={PAPER} />
            <path d="M19.375 36h6.25 m-6.25-.5v1 m6.25-1v1" strokeWidth=".25" stroke={INK.navy} />
            <text x="22.5" y="38.7" textAnchor="middle" fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}>50 µm</text>
          </svg>
          {reducedMotion && (
            <button type="button" data-nodrag data-action="step-eye"
              aria-label={tx({ es: 'Avanzar la corriente celular', en: 'Step cytoplasmic streaming' }, lang)}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => { if (active) { seconds.current += 4; redraw((value) => value + 1); } }}
              style={{ ...readable, position: 'absolute', top: '9%', left: '33%', width: '34%', height: 5 * MM, background: PAPER, border: `${0.25 * MM}px solid ${INK.navy}`, cursor: 'pointer' }}
            >{tx({ es: 'AVANZAR', en: 'STEP' }, lang)}</button>
          )}
        </div>
      )}
    </div>
  );
}
