// Circular Ø 120 mm Fourier harmonic drawplate — footprint twin to `lorenz`.
//
// Displays live rotating epicycle circles (DFT phasors) tracing built-in
// mathematical contours (Square, Trefoil, Figure-8) or any closed loop the
// visitor sketches directly on the drafting dial.

import '../petri/instrument.css';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  SAMPLE_N,
  computeDft,
  energyCaptured,
  evaluateEpicycles,
  presetCurve,
  resampleClosed,
  type Point2,
  type ShapePreset,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const W = 120;
const CX = 60;
const CY = 52;
const DIAL_R = 34;

const PRESETS: readonly ShapePreset[] = ['square', 'trefoil', 'figure8'];

export default function FourierEpicycles({ lang, active: enabled, pxPerMm, reducedMotion }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useInstrumentActivity(canvasRef, enabled);
  const awake = useAwake('epicycles', active);

  const [preset, setPreset] = useState<ShapePreset>('square');
  const [samples, setSamples] = useState<Point2[]>(() => presetCurve('square', 25, SAMPLE_N));
  const [harmonicsCount, setHarmonicsCount] = useState(5);
  const [running, setRunning] = useState(true);
  const [customDrawn, setCustomDrawn] = useState(false);

  const phaseRef = useRef(0.18);
  const sketchRef = useRef<Point2[] | null>(null);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const harmonics = useMemo(() => computeDft(samples), [samples]);
  const energy = useMemo(() => energyCaptured(harmonics, harmonicsCount), [harmonics, harmonicsCount]);

  // Precompute reconstructed curve for current K so the full Fourier synthesis renders crisply.
  const synthCurve = useMemo(() => {
    const pts: Point2[] = [];
    const steps = 140;
    for (let i = 0; i <= steps; i += 1) {
      pts.push(evaluateEpicycles(harmonics, harmonicsCount, i / steps).tip);
    }
    return pts;
  }, [harmonics, harmonicsCount]);

  const draw = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
      const res = Math.round(W * scale);
      if (canvas.width !== res || canvas.height !== res) {
        canvas.width = res;
        canvas.height = res;
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, W, W);

      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, DIAL_R - 0.5, 0, Math.PI * 2);
      ctx.clip();

      // Subtle polar crosshair axes
      ctx.strokeStyle = TINT.line;
      ctx.lineWidth = 0.22;
      ctx.beginPath();
      ctx.moveTo(CX - DIAL_R, CY);
      ctx.lineTo(CX + DIAL_R, CY);
      ctx.moveTo(CX, CY - DIAL_R);
      ctx.lineTo(CX, CY + DIAL_R);
      ctx.stroke();

      // Live freehand sketch if pointer is currently drawing
      const sketch = sketchRef.current;
      if (sketch && sketch.length > 1) {
        ctx.beginPath();
        ctx.moveTo(CX + sketch[0].x, CY + sketch[0].y);
        for (let i = 1; i < sketch.length; i += 1) {
          ctx.lineTo(CX + sketch[i].x, CY + sketch[i].y);
        }
        ctx.strokeStyle = INK.blue;
        ctx.lineWidth = 0.5;
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Faint dotted original target contour
      ctx.save();
      ctx.setLineDash([0.8, 1.0]);
      ctx.beginPath();
      for (let i = 0; i < samples.length; i += 1) {
        const p = samples[i];
        if (i === 0) ctx.moveTo(CX + p.x, CY + p.y);
        else ctx.lineTo(CX + p.x, CY + p.y);
      }
      ctx.closePath();
      ctx.strokeStyle = TINT.muted;
      ctx.lineWidth = 0.24;
      ctx.stroke();
      ctx.restore();

      // Full K-harmonic Fourier synthesis contour
      ctx.beginPath();
      for (let i = 0; i < synthCurve.length; i += 1) {
        const p = synthCurve[i];
        if (i === 0) ctx.moveTo(CX + p.x, CY + p.y);
        else ctx.lineTo(CX + p.x, CY + p.y);
      }
      ctx.strokeStyle = INK.blue;
      ctx.lineWidth = 0.48;
      ctx.stroke();

      // Rotating epicycle circles & phasor arm chain
      const { joints, tip } = evaluateEpicycles(harmonics, harmonicsCount, t);
      for (let i = 0; i < joints.length - 1; i += 1) {
        const prev = joints[i];
        const next = joints[i + 1];
        const r = harmonics[i].amp;
        if (r > 0.35) {
          ctx.beginPath();
          ctx.arc(CX + prev.x, CY + prev.y, r, 0, Math.PI * 2);
          ctx.strokeStyle = TINT.fieldLine;
          ctx.lineWidth = 0.22;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(CX + prev.x, CY + prev.y);
        ctx.lineTo(CX + next.x, CY + next.y);
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.28;
        ctx.stroke();
      }

      // Single lime pen tip dot tracing the curve
      ctx.beginPath();
      ctx.arc(CX + tip.x, CY + tip.y, 1.35, 0, Math.PI * 2);
      ctx.fillStyle = INK.lime;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.28;
      ctx.stroke();

      ctx.restore();
      canvasPainted(canvas);
    },
    [harmonics, harmonicsCount, pxPerMm, samples, synthCurve],
  );

  useEffect(() => {
    draw(phaseRef.current);
  }, [draw]);

  useEffect(() => {
    if (!awake || reducedMotion || !running) return;
    let id = 0;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (!sketchRef.current) {
        phaseRef.current = (phaseRef.current + dt * 0.16) % 1;
        draw(phaseRef.current);
      }
      id = requestAmbientFrame(step);
    };
    id = requestAmbientFrame(step);
    return () => cancelAmbientFrame(id);
  }, [awake, draw, reducedMotion, running]);

  const toDialPoint = (e: PointerEvent<HTMLCanvasElement>): Point2 | null => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W - CX;
    const y = ((e.clientY - box.top) / box.height) * W - CY;
    if (Math.hypot(x, y) > DIAL_R) return null;
    return { x, y };
  };

  const cyclePreset = () => {
    const next = PRESETS[(PRESETS.indexOf(preset) + 1) % PRESETS.length];
    setPreset(next);
    setCustomDrawn(false);
    setSamples(presetCurve(next, 25, SAMPLE_N));
  };

  const shapeName = customDrawn
    ? label('Trazo', 'Sketch')
    : preset === 'square'
      ? label('Cuadrado', 'Square')
      : preset === 'trefoil'
        ? label('Trébol', 'Trefoil')
        : label('Ocho', 'Fig. 8');

  return (
    <div style={{ position: 'relative', width: W * MM, height: W * MM, color: INK.navy, borderRadius: '50%', boxShadow: BODY_BOX_SHADOW }}>
      {/* Machined circular harmonic plate backdrop */}
      <svg aria-hidden width={W * MM} height={W * MM} viewBox="0 0 120 120" style={{ display: 'block' }}>
        <g stroke={INK.navy} strokeWidth={0.25}>
          <circle cx={60} cy={60} r={59.875} fill={PAPER} />
          <circle cx={60} cy={60} r={56.5} fill="none" stroke={TINT.fieldLine} />
          <circle cx={CX} cy={CY} r={DIAL_R + 1.5} fill={TINT.paperSoft} stroke={TINT.fieldLine} />
          <circle cx={CX} cy={CY} r={DIAL_R} fill={PAPER} stroke={INK.navy} />
        </g>
        {/* 24 degree index ticks around the harmonic dial */}
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i * Math.PI) / 12;
          const r1 = DIAL_R;
          const r2 = DIAL_R + (i % 6 === 0 ? 2.4 : 1.3);
          return (
            <line
              key={i}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={i % 6 === 0 ? INK.navy : TINT.muted}
              strokeWidth={0.24}
            />
          );
        })}
        <text x={60} y={11.8} fill={INK.navy} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={pt(11)}>
          {tx(meta.name, lang)}
        </text>
        <text x={60} y={110.5} fill={TINT.muted} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(7.75)}>
          {`K ${String(harmonicsCount).padStart(2, '0')} · ${
            harmonicsCount < harmonics.length && energy >= 0.9995 && energy < 0.999999
              ? `${(energy * 100).toFixed(2)}%`
              : `${(energy * 100).toFixed(1)}%`
          } · ${shapeName}`}
        </text>
      </svg>

      {/* Interactive drafting canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="science-focus"
        tabIndex={0}
        aria-label={label(
          `Disco de Fourier con ${harmonicsCount} armónicos. Arrastra dentro del círculo para dibujar tu propio bucle cerrado.`,
          `Fourier dial with ${harmonicsCount} harmonics. Drag inside the circle to sketch your own closed loop.`,
        )}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0) return;
          const ptLocal = toDialPoint(e);
          if (!ptLocal) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          sketchRef.current = [ptLocal];
          draw(phaseRef.current);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId) || !sketchRef.current || sketchRef.current.length >= 512) return;
          const ptLocal = toDialPoint(e);
          if (!ptLocal) return;
          const last = sketchRef.current[sketchRef.current.length - 1];
          if (Math.hypot(ptLocal.x - last.x, ptLocal.y - last.y) >= 1.2) {
            sketchRef.current.push(ptLocal);
            draw(phaseRef.current);
          }
        }}
        onPointerUp={() => {
          const drawn = sketchRef.current;
          sketchRef.current = null;
          if (drawn && drawn.length >= 6) {
            setSamples(resampleClosed(drawn, SAMPLE_N));
            setCustomDrawn(true);
          } else {
            draw(phaseRef.current);
          }
        }}
        onPointerCancel={() => {
          sketchRef.current = null;
          draw(phaseRef.current);
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          cursor: 'crosshair',
          touchAction: 'none',
        }}
      />

      {/* Bottom chord control bar (height ≥ 6.2 mm = ≥ 26 px at 1280×720, text ≥ 7.75 pt) */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 19 * MM,
          right: 19 * MM,
          top: 90.5 * MM,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.8 * MM,
          background: PAPER,
          border: `${0.25 * MM}px solid ${INK.navy}`,
          padding: `${0.8 * MM}px ${2 * MM}px`,
        }}
      >
        <button
          type="button"
          className="science-tab"
          onClick={cyclePreset}
          style={{ minHeight: 6.2 * MM, fontSize: pt(7.75) * MM, cursor: 'pointer' }}
        >
          {shapeName}
        </button>

        <label style={{ display: 'flex', alignItems: 'center', gap: 1.2 * MM, fontFamily: FONT.code, fontSize: pt(7.75) * MM }}>
          <span>K</span>
          <input
            type="range"
            className="science-focus"
            aria-label={label('Número de armónicos K', 'Number of harmonics K')}
            min={1}
            max={SAMPLE_N}
            step={1}
            value={harmonicsCount}
            onChange={(e) => setHarmonicsCount(Number(e.target.value))}
            style={{ width: 22 * MM, margin: 0, minHeight: 6.2 * MM }}
          />
        </label>

        <button
          type="button"
          className="science-tab"
          aria-pressed={reducedMotion ? undefined : running}
            onClick={() => {
              if (!active) return;
              if (reducedMotion) {
                phaseRef.current = (phaseRef.current + 1 / 24) % 1;
                draw(phaseRef.current);
              } else setRunning((value) => !value);
            }}
          style={{ minHeight: 6.2 * MM, fontSize: pt(7.75) * MM, cursor: 'pointer' }}
        >
          {reducedMotion ? label('Avanzar', 'Step') : running ? label('Pausa', 'Pause') : label('Girar', 'Play')}
        </button>
      </div>
    </div>
  );
}
