import '../petri/instrument.css';
import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { CELLS, FIELD, NOMINAL_LAMP, streamline, streamingSpeed, trackLength, WALL } from './model';

const DIAMETER = 45;
const lensBorder = `${0.25 * MM}px solid ${INK.navy}`;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export default function Chloroplast({ lang, active, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const distance = useRef(0);
  const lampRef = useRef(NOMINAL_LAMP);
  const drawRef = useRef<(() => void) | null>(null);
  const lensButton = useRef<HTMLButtonElement>(null);
  const [lamp, setLamp] = useState(NOMINAL_LAMP);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    lampRef.current = lamp;
    drawRef.current?.();
  }, [lamp]);

  useEffect(() => {
    if (!open) return;
    const tile = lensButton.current?.closest('[data-table-object][data-exhibited]');
    if (!tile) return;
    const observer = new MutationObserver(() => {
      if (!tile.hasAttribute('data-exhibited')) setOpen(false);
    });
    observer.observe(tile, { attributes: true, attributeFilter: ['data-exhibited'] });
    return () => observer.disconnect();
  }, [open]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !open) {
      drawRef.current = null;
      return;
    }
    el.width = el.height = Math.min(2048, Math.max(180, Math.round(DIAMETER * Math.max(4, pxPerMm * window.devicePixelRatio))));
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
      return { ...p, w, h, radius, x: cell.x + p.inset, y: cell.y + p.inset, rate: cell.rotation / trackLength(w, h, radius) };
    }));
    const draw = () => {
      const level = clamp01(lampRef.current);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(wallLayer, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      // Condenser illumination behind plastids: warm lime spotlight above nominal lamp.
      const glow = clamp01((level - 0.35) / 0.65);
      if (glow > 0) {
        const beam = ctx.createRadialGradient(FIELD / 2, FIELD / 2, FIELD * 0.04, FIELD / 2, FIELD / 2, FIELD * 0.52);
        beam.addColorStop(0, `rgba(218, 239, 55, ${(glow * 0.46).toFixed(3)})`);
        beam.addColorStop(0.55, `rgba(237, 245, 168, ${(glow * 0.34).toFixed(3)})`);
        beam.addColorStop(1, 'rgba(237, 245, 168, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(0, 0, FIELD, FIELD);
      }

      for (const tone of [true, false]) {
        ctx.beginPath();
        for (const p of visible) {
          if (p.tone !== tone) continue;
          const phase = p.phase + p.rate * distance.current;
          const point = streamline(p.w, p.h, p.radius, phase);
          const x = p.x + point.x, y = p.y + point.y;
          if (Math.hypot(x - FIELD / 2, y - FIELD / 2) > FIELD / 2 + 4) continue;
          ctx.moveTo(x + p.width * Math.cos(point.angle), y + p.width * Math.sin(point.angle));
          ctx.ellipse(x, y, p.width, 1.8, point.angle, 0, Math.PI * 2);
        }
        ctx.fillStyle = tone ? (level > 0.65 ? INK.blue : TINT.blueHover) : TINT.blueSoft;
        ctx.fill();
      }

      // Darkness & optical vignette: deep navy shadow when the lamp is turned down.
      const dim = 1 - level;
      const centerShade = Math.pow(clamp01((0.65 - level) / 0.65), 1.4) * 0.66;
      const edgeShade = 0.04 + Math.pow(dim, 1.35) * 0.86;
      const vignette = ctx.createRadialGradient(FIELD / 2, FIELD / 2, FIELD * 0.08, FIELD / 2, FIELD / 2, FIELD * 0.52);
      vignette.addColorStop(0, `rgba(23, 41, 89, ${centerShade.toFixed(3)})`);
      vignette.addColorStop(0.68, `rgba(23, 41, 89, ${(centerShade + (edgeShade - centerShade) * 0.5).toFixed(3)})`);
      vignette.addColorStop(1, `rgba(23, 41, 89, ${edgeShade.toFixed(3)})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, FIELD, FIELD);
      canvasPainted(el);
    };
    drawRef.current = draw;
    draw();
    if (!active || reducedMotion) return () => { drawRef.current = null; };
    let id = 0;
    let last = 0;
    let count = 0;
    let sum = 0;
    const tick = (now: number) => {
      const start = performance.now();
      distance.current += last ? streamingSpeed(lampRef.current) * Math.min(0.04, (now - last) / 1000) : 0;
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
    return () => { drawRef.current = null; observer.disconnect(); cancelAnimationFrame(id); };
  }, [active, open, pxPerMm, reducedMotion]);

  return (
    <div data-table-detail={open ? '0 0 134 68' : undefined}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        lensButton.current?.focus();
      }}
      style={{ width: 75 * MM, height: 25 * MM, position: 'relative', boxShadow: TABLE_SHADOW, borderRadius: 0.65 * MM }}>
      <svg viewBox="0 0 75 25" width={75 * MM} height={25 * MM} aria-hidden="true" style={{ display: 'block' }}>
        <rect x=".125" y=".125" width="74.75" height="24.75" rx=".65" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <path d="M1 23.8V1.2H73.8 M73.8 1.2V23.8H1" fill="none" stroke={PAPER} strokeWidth=".25" />
        <path d="M25 .4v24.2H1V.4Z" fill={PAPER} />
        <path d="M25 .4v24.2" stroke={TINT.fieldLine} strokeWidth=".25" />
        <text x="3" y="5.8" fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}>S1·03</text>
        <text x="3" y="12.2" fontFamily={FONT.text} fontStyle="italic" fontSize={pt(9)} fill={INK.navy}>Elodea sp.</text>
        <text x="3" y="18.4" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>{streamingSpeed(lamp).toFixed(1)}{'\u2009'}µm/s</text>
        <rect x="41" y="1.5" width="22" height="22" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <rect x="41.65" y="2.15" width="20.7" height="20.7" fill={TINT.paperSoft} stroke={TINT.fieldLine} strokeWidth=".25" />
        <path d="M44.6 17.2 Q48 8 59.4 6.6 Q59.5 15.3 44.6 17.2Z" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
        <path d="m44.2 18 13.6-9.8m-10.6 7.2 1.1-4m2 2 4.1-.3m-1.1-1.9 1.1-3" fill="none" stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button className="science-focus"
        ref={lensButton} type="button" data-nodrag data-action="eyepiece"
        aria-expanded={open}
        aria-label={tx(open ? { es: 'Cerrar ocular', en: 'Close eyepiece' } : { es: 'Abrir ocular', en: 'Open eyepiece' }, lang)}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => { if (active) setOpen(!open); }}
        style={{
          position: 'absolute', width: 22 * MM, height: 22 * MM, left: 41 * MM, top: 1.5 * MM,
          outlineColor: INK.blue, border: open ? lensBorder : 0, background: 'transparent', padding: 0,
          cursor: open ? 'zoom-out' : 'zoom-in',
        }}
      />
      {open && (
        <div role="group" aria-label={tx({ es: 'Ocular de elodea', en: 'Elodea eyepiece' }, lang)}
          data-eyepiece onPointerDown={(event) => event.stopPropagation()}
          style={{
            position: 'absolute', top: 0, left: 82 * MM, width: 52 * MM, zIndex: 1,
            padding: 3 * MM, background: PAPER, border: lensBorder, boxShadow: TABLE_SHADOW,
          }}>
          <svg viewBox="0 0 20 8" width={20 * MM} height={8 * MM} aria-hidden="true"
            style={{ position: 'absolute', left: -20 * MM, top: 9 * MM, pointerEvents: 'none' }}>
            <path d="M1 3.5H9l4 2h7" fill="none" stroke={INK.navy} strokeWidth=".25" />
          </svg>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 * MM }}>
            <span style={{ font: `600 ${pt(7.5) * MM}px ${FONT.display}` }}>
              {tx({ es: 'OCULAR', en: 'EYEPIECE' }, lang)}
            </span>
            <button className="science-tab" type="button" data-nodrag
              onClick={() => { setOpen(false); lensButton.current?.focus(); }} style={{ cursor: 'pointer' }}>
              {tx({ es: 'Cerrar', en: 'Close' }, lang)}
            </button>
          </div>
          <div style={{ position: 'relative', width: DIAMETER * MM, height: DIAMETER * MM }}>
            <canvas ref={canvas} aria-label={tx({ es: 'Vista del tejido de elodea', en: 'View of Elodea leaf tissue' }, lang)} role="img"
              style={{ width: '100%', height: '100%', display: 'block', borderRadius: '50%' }} />
            <svg viewBox="0 0 45 45" width="100%" height="100%" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <circle cx="22.5" cy="22.5" r="22.375" stroke={INK.navy} strokeWidth=".25" fill="none" />
              <rect x="17" y="35.6" width="11" height="5" fill={PAPER} />
              <path d="M19.375 37h6.25 m-6.25-.5v1 m6.25-1v1" strokeWidth=".25" stroke={INK.navy} />
              <text x="22.5" y="39.8" textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>50{'\u2009'}µm</text>
            </svg>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.4 * MM,
            marginTop: 2 * MM, fontSize: pt(6) * MM }}>
            <span style={{ flexShrink: 0 }}>{tx({ es: 'Lámpara', en: 'Lamp' }, lang)}</span>
            <input className="science-focus" type="range" data-nodrag min={0} max={1} step={0.05} value={lamp}
              aria-valuetext={`${Math.round(lamp * 100)}%`}
              style={{ flex: 1, minWidth: 0, margin: 0 }} onChange={(event) => setLamp(Number(event.target.value))} />
            <output className="science-reading" style={{ flexShrink: 0, minWidth: 11.5 * MM, textAlign: 'right' }}>
              {streamingSpeed(lamp).toFixed(1)}{'\u2009'}µm/s
            </output>
          </label>
          {reducedMotion && (
            <button className="science-tab" type="button" data-nodrag data-action="step-eye"
              onClick={() => { if (active) { distance.current += streamingSpeed(lamp) * 4; drawRef.current?.(); } }}
              style={{ marginTop: 2 * MM, cursor: 'pointer' }}>
              {tx({ es: 'Avanzar', en: 'Step' }, lang)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
