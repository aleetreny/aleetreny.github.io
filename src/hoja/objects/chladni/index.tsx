import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { makeBed, MODES, vibrate } from './model';

const WIDTH = meta.size.w;
const STEPS = 150;
export default function ChladniPlate({ lang, active: enabled, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useInstrumentActivity(canvas, enabled);
  const bed = useRef<ReturnType<typeof makeBed> | null>(null);
  const bow = useRef<number | null>(null);
  const [mode, setMode] = useState(2);
  const [run, setRun] = useState(0);
  const resonance = MODES[mode];
  const resolution = Math.max(1, Math.round(WIDTH * Math.min(28, Math.max(4, pxPerMm * (window.devicePixelRatio || 1)))));

  const draw = useCallback((advance = 0) => {
    const start = performance.now();
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const sand = bed.current ??= makeBed();
    for (let i = 0; i < advance; i++) vibrate(sand);
    const scale = el.width / WIDTH;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = TINT.paperSoft;
    ctx.fillRect(0, 0, WIDTH, WIDTH);

    ctx.lineWidth = 0.25;
    ctx.strokeStyle = INK.navy;
    ctx.strokeRect(0.125, 0.125, WIDTH - 0.25, WIDTH - 0.25);
    ctx.strokeStyle = TINT.fieldLine;
    ctx.strokeRect(3, 3, WIDTH - 6, WIDTH - 6);

    ctx.beginPath();
    for (let at = 10; at < 100; at += 10) {
      const tick = at % 50 === 0 ? 2.1 : 1.1;
      ctx.moveTo(at, 3); ctx.lineTo(at, 3 + tick);
      ctx.moveTo(3, at); ctx.lineTo(3 + tick, at);
      ctx.moveTo(at, 97); ctx.lineTo(at, 97 - tick);
      ctx.moveTo(97, at); ctx.lineTo(97 - tick, at);
    }
    ctx.stroke();

    for (let layer = 0; layer < 2; layer++) {
      const size = layer === 0 ? 0.31 : 0.38;
      ctx.fillStyle = layer === 0 ? INK.navy : INK.blue;
      ctx.beginPath();
      for (let i = layer * 2; i < sand.grains.length; i += 4) {
        ctx.rect(sand.grains[i] * 94 + 3 - size / 2, sand.grains[i + 1] * 94 + 3 - size / 2, size, size);
      }
      ctx.fill();
    }
    performance.measure('hoja:s2:chladni', { start });
    performance.clearMeasures('hoja:s2:chladni');
    canvasPainted(el);
  }, []);

  useEffect(() => { draw(); }, [draw, resolution]);

  useEffect(() => {
    if (!active || reducedMotion || !run) return;
    let id = 0;
    let last = 0;
    const tick = (now: number) => {
      const sand = bed.current;
      if (!sand || sand.ticks >= STEPS) return;
      const steps = last ? Math.max(1, Math.min(3, Math.round((now - last) / (1000 / 60)))) : 1;
      last = now;
      draw(steps);
      if (sand.ticks < STEPS) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [active, draw, reducedMotion, run]);

  const excite = (index: number) => {
    const next = Math.max(0, Math.min(MODES.length - 1, index));
    const sand = bed.current ??= makeBed();
    sand.mode = next;
    sand.ticks = 0;
    setMode(next);
    if (reducedMotion) draw(32);
    else setRun((value) => value + 1);
  };

  const alongEdge = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
    const y = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
    const edges = [y, 1 - x, 1 - y, x];
    const closest = edges.indexOf(Math.min(...edges));
    if (edges[closest] > 0.1) return null;
    const perimeter = [x, 1 + y, 3 - x, 4 - y][closest];
    return Math.min(MODES.length - 1, Math.floor(perimeter / 4 * MODES.length));
  };

  return (
    <div style={{ position: 'relative', width: WIDTH * MM, height: WIDTH * MM, boxShadow: TABLE_SHADOW, color: INK.navy }}>
      <canvas
        ref={canvas}
        width={resolution}
        height={resolution}
        style={{ width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair' }} className="science-focus"
        tabIndex={0}
        aria-label={tx({
          es: 'Placa de latón. Arquea el borde con el puntero, cambia de modo con las flechas o haz vibrar con Intro.',
          en: 'Brass plate. Bow the edge with the pointer, change mode with arrow keys or vibrate with Enter.',
        }, lang)}
        data-nodrag
        onPointerDown={(event) => {
          if (!active || !event.isPrimary || event.button !== 0) return;
          event.stopPropagation();
          event.currentTarget.focus({ preventScroll: true });
          const edge = alongEdge(event);
          excite(edge ?? mode);
          if (edge === null) return;
          bow.current = edge;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!active || !event.isPrimary || bow.current === null) return;
          const edge = alongEdge(event);
          if (edge === null || edge === bow.current) return;
          bow.current = edge;
          excite(edge);
        }}
        onLostPointerCapture={() => { bow.current = null; }}
        onKeyDown={(event) => {
          if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
          if (event.key === 'ArrowRight' || event.key === 'ArrowUp') excite(mode + 1);
          else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') excite(mode - 1);
          else if (event.key === 'Enter' || event.key === ' ') excite(mode);
          else return;
          event.preventDefault();
          event.stopPropagation();
        }}
      />
      <div style={{
        position: 'absolute', left: 6 * MM, top: 6 * MM, padding: `0 ${MM}px`, background: TINT.paperSoft, pointerEvents: 'none',
      }}>
        <span style={{ font: `600 ${pt(11) * MM}px ${FONT.display}` }}>{tx(meta.name, lang)}</span>
        <br />
        <span style={{ font: `${pt(6.5) * MM}px ${FONT.text}` }}>
          {tx({ es: 'Modos cosenoidales', en: 'Cosine modes' }, lang)}
        </span>
      </div>
      <div data-nodrag style={{
        position: 'absolute', bottom: 6 * MM, left: 6 * MM, right: 6 * MM,
        background: PAPER, border: `${0.25 * MM}px solid ${INK.navy}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 * MM, padding: `${MM}px ${2 * MM}px`,
        fontSize: pt(6.5) * MM,
      }}>
        <output className="science-reading" style={{ fontSize: pt(6.5) * MM }}>
          {resonance.hz}{'\u2009'}Hz · ({resonance.n},{resonance.m}) {resonance.sign > 0 ? '+' : '−'}
        </output>
        <label style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          {tx({ es: 'Frecuencia', en: 'Frequency' }, lang)}
          <input className="science-focus" type="range" min={0} max={MODES.length - 1} step={1} value={mode}
            aria-valuetext={`${resonance.hz}\u2009Hz`}
            style={{ width: 22 * MM, margin: 0, accentColor: INK.blue }}
            onChange={(event) => excite(Number(event.target.value))} />
        </label>
        <button className="science-tab" type="button" style={{ cursor: 'pointer', fontSize: pt(6.5) * MM }} aria-label={tx({ es: 'Hacer vibrar la placa', en: 'Vibrate plate' }, lang)}
          onClick={() => excite(mode)}>{tx({ es: 'Vibrar', en: 'Vibrate' }, lang)}</button>
      </div>
    </div>
  );
}
