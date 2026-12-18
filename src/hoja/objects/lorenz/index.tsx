import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { LYAPUNOV, trajectories } from './model';

const W = 120;
const DURATION = 24;
const SAMPLE_DT = 0.02;
const SAMPLE = trajectories(DURATION);
const LAST = SAMPLE.length - 1;
const AXIS = { x: 37, y: 84, w: 53, h: 15 };
const chartX = (time: number) => AXIS.x + AXIS.w * time / DURATION;
const chartY = (log: number) => AXIS.y + AXIS.h * (2 - log) / 6;
const xProjection = (x: number) => 60 + x * 1.22;
const zProjection = (z: number) => 69 - z * 0.86;

export default function LorenzCup({ lang, active: enabled, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useInstrumentActivity(canvas, enabled);
  const measurement = useRef<HTMLOutputElement>(null);
  const cursor = useRef(LAST);
  const [running, setRunning] = useState(false);
  const resolution = Math.max(1, Math.round(W * Math.min(28, Math.max(4, pxPerMm * (window.devicePixelRatio || 1)))));

  const draw = useCallback(() => {
    const begin = performance.now();
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const scale = el.width / W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, W);
    const end = cursor.current;
    const sample = SAMPLE[end];
    ctx.save();
    ctx.beginPath();
    ctx.arc(60, 46, 28.5, 0, 2 * Math.PI);
    ctx.clip();
    ctx.lineWidth = 0.25;
    ctx.lineJoin = 'round';
    for (const track of ['a', 'b'] as const) {
      const from = Math.max(0, end - (end === LAST ? 1100 : 540));
      const origin = SAMPLE[from][track];
      ctx.beginPath();
      ctx.moveTo(xProjection(origin[0]), zProjection(origin[2]));
      for (let i = from + 1; i <= end; i++) {
        const point = SAMPLE[i][track];
        ctx.lineTo(xProjection(point[0]), zProjection(point[2]));
      }
      ctx.strokeStyle = track === 'a' ? INK.navy : INK.blue;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(xProjection(sample[track][0]), zProjection(sample[track][2]), 0.9, 0, 2 * Math.PI);
      ctx.fillStyle = track === 'a' ? PAPER : TINT.blueSoft;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.lineWidth = 0.25;
    ctx.strokeStyle = INK.navy;
    ctx.strokeRect(AXIS.x, AXIS.y, AXIS.w, AXIS.h);
    ctx.fillStyle = TINT.muted;
    ctx.font = `${pt(7.5)}px ${FONT.code}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    for (const [value, label] of [[2, '10²'], [0, '10⁰'], [-3, '10⁻³']] as const) {
      const at = chartY(value);
      ctx.strokeStyle = TINT.fieldLine;
      ctx.beginPath();
      ctx.moveTo(AXIS.x, at);
      ctx.lineTo(AXIS.x + AXIS.w, at);
      ctx.stroke();
      ctx.fillText(label, AXIS.x - 1.5, at);
    }
    ctx.textAlign = 'center';
    ctx.fillText('0', AXIS.x, AXIS.y + AXIS.h + 2);
    ctx.fillText('24 t', AXIS.x + AXIS.w - 2, AXIS.y + AXIS.h + 2);
    ctx.beginPath();
    ctx.moveTo(chartX(0), chartY(-3));
    ctx.lineTo(chartX(5 * Math.LN10 / LYAPUNOV), chartY(2));
    ctx.setLineDash([0.9, 0.8]);
    ctx.strokeStyle = INK.navy;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(chartX(0), chartY(-3));
    for (let i = 1; i <= end; i++) ctx.lineTo(chartX(SAMPLE[i].t), chartY(Math.max(-4, Math.log10(SAMPLE[i].distance))));
    ctx.strokeStyle = INK.blue;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(chartX(sample.t), chartY(Math.max(-4, Math.log10(sample.distance))), 0.75, 0, 2 * Math.PI);
    ctx.fillStyle = INK.lime;
    ctx.fill();
    ctx.strokeStyle = INK.navy;
    ctx.stroke();

    if (measurement.current) {
      const reading = `t ${sample.t.toFixed(1)} · Δ ${sample.distance.toPrecision(3)}`;
      if (measurement.current.textContent !== reading) measurement.current.textContent = reading;
    }
    performance.measure('hoja:s2:lorenz', { start: begin });
    performance.clearMeasures('hoja:s2:lorenz');
    canvasPainted(el);
  }, []);

  useEffect(() => {
    draw();
    let current = true;
    void document.fonts.ready.then(() => { if (current) draw(); });
    return () => { current = false; };
  }, [draw, resolution, lang]);
  useEffect(() => {
    if (!running || !active || reducedMotion) return;
    let id = 0;
    let start: number | undefined;
    const offset = cursor.current;
    const frame = (now: number) => {
      start ??= now;
      const next = Math.min(LAST, offset + Math.floor((now - start) * 0.0032 / SAMPLE_DT));
      if (cursor.current !== next) {
        cursor.current = next;
        draw();
      }
      if (next < LAST) id = requestAnimationFrame(frame);
      else setRunning(false);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [active, draw, reducedMotion, running]);

  const activate = () => {
    if (!active) return;
    if (reducedMotion) {
      cursor.current = cursor.current >= LAST ? 50 : Math.min(LAST, cursor.current + 50);
      draw();
      return;
    }
    if (!running && cursor.current >= LAST) {
      cursor.current = 0;
      draw();
    }
    setRunning(!running);
  };

  const action = reducedMotion
    ? tx({ es: 'Avanzar 1 t', en: 'Step 1 t' }, lang)
    : running ? tx({ es: 'Pausar', en: 'Pause' }, lang)
      : tx({ es: 'Reproducir', en: 'Play' }, lang);
  return (
    <div style={{ position: 'relative', width: W * MM, height: W * MM, color: INK.navy, borderRadius: '50%', boxShadow: BODY_BOX_SHADOW }}>
      <svg aria-hidden width={W * MM} height={W * MM} viewBox="0 0 120 120" style={{ display: 'block' }}>
        <g stroke={INK.navy} strokeWidth="0.25">
          <circle cx="60" cy="60" r="59.875" fill={PAPER} />
          <circle cx="60" cy="60" r="56.5" fill="none" stroke={TINT.fieldLine} />
          <circle cx="60" cy="48" r="34" fill={TINT.paperSoft} stroke={TINT.fieldLine} />
          <path d="M 89 38 C 111 32, 112 60, 89 56 L 89 51 C 105 53, 104 38, 89 43 Z" fill={PAPER} />
          <circle cx="60" cy="46" r="32" fill={PAPER} />
          <circle cx="60" cy="46" r="29" fill={TINT.paperSoft} />
        </g>
        <text x="60" y="11.6" fill={INK.navy} textAnchor="middle" fontFamily={FONT.display} fontWeight="600" fontSize={pt(11)}>
          {tx(meta.name, lang)}
        </text>
        <text x="32" y="80" fill={INK.navy} fontFamily={FONT.text} fontSize={pt(7.5)}>
          {tx({ es: 'Distancia entre trayectorias', en: 'Trajectory separation' }, lang)}
        </text>
        <text x="90" y="80" textAnchor="end" fill={INK.navy} fontFamily={FONT.code} fontSize={pt(7.5)}>– – λ 0.906</text>
      </svg>
      <canvas ref={canvas} width={resolution} height={resolution}
        data-exhibit-canvas-font={pt(7.5) * resolution / W} aria-hidden style={{
        position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none',
      }} />
      <button className="science-tab" type="button" aria-label={`${action} · ${tx(meta.name, lang)}`} data-nodrag onClick={activate} aria-pressed={reducedMotion ? undefined : running}
        onPointerDown={(event) => event.stopPropagation()}
        style={{
          position: 'absolute', top: 66 * MM, left: 48 * MM, width: 24 * MM, minHeight: 5.8 * MM, fontSize: pt(7.5) * MM, cursor: 'pointer',
        }}>
        {action}
      </button>
      <output className="science-reading" ref={measurement} aria-live="off" aria-label={tx({ es: 'Tiempo y separación', en: 'Time and separation' }, lang)}
        style={{
          position: 'absolute', bottom: 10 * MM, left: 0, width: '100%', textAlign: 'center', fontSize: pt(7.5) * MM,
          pointerEvents: 'none',
        }} />
    </div>
  );
}
