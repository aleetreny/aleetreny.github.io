import '../petri/instrument.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mulberry32 } from '../../../lib/world/rng';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { PLANK_BANDS, PLANK_OFFSET, PLANK_SPACING, dropNeedle, estimatePi, type Needle } from './model';

const { w, h } = cardLayout('A7', false).figure; // 66 × 80 mm
const BOARD_W = w;
const BOARD_H = 44;
const CHART_H = 16;
const MAX_VISIBLE_NEEDLES = 260;

type Experiment = {
  needles: Needle[];
  total: number;
  crossings: number;
  trace: number[];
};

function seedExperiment(ratio: number, count: number, seed: number): Experiment {
  const rng = mulberry32(seed);
  const needles: Needle[] = [];
  let crossings = 0;
  const trace: number[] = [];
  for (let i = 1; i <= count; i += 1) {
    const n = dropNeedle(BOARD_W, ratio, rng);
    if (n.crosses) crossings += 1;
    needles.push(n);
    const est = estimatePi(i, crossings, ratio);
    if (est !== null && (i <= 20 || i % 2 === 0)) trace.push(est);
  }
  return { needles: needles.slice(-MAX_VISIBLE_NEEDLES), total: count, crossings, trace: trace.slice(-80) };
}

export default function BuffonNeedle({ lang, pxPerMm }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rngRef = useRef(mulberry32(2718281));
  const [ratio, setRatio] = useState(0.85);
  const [exp, setExp] = useState<Experiment>(() => seedExperiment(0.85, 90, 314159));
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const piHat = estimatePi(exp.total, exp.crossings, ratio);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(BOARD_W * scale);
    const targetH = Math.round(BOARD_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // Parallel floor planks spaced t = 8 mm (lines at y = 6, 14, 22, 30, 38 mm)
    ctx.strokeStyle = TINT.fieldLine;
    ctx.lineWidth = 0.28;
    for (let i = 0; i <= PLANK_BANDS; i += 1) {
      const y = PLANK_OFFSET + i * PLANK_SPACING;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(BOARD_W, y);
      ctx.stroke();
    }

    // Needles (latest needle accented in lime, crossing in ultramarine, non-crossing in navy hairline)
    const count = exp.needles.length;
    for (let i = 0; i < count; i += 1) {
      const n = exp.needles[i];
      const isLast = i === count - 1;
      ctx.beginPath();
      ctx.moveTo(n.x1, n.y1);
      ctx.lineTo(n.x2, n.y2);
      if (isLast) {
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.strokeStyle = INK.lime;
        ctx.lineWidth = 0.45;
        ctx.stroke();
      } else {
        ctx.strokeStyle = n.crosses ? INK.blue : TINT.muted;
        ctx.lineWidth = n.crosses ? 0.34 : 0.22;
        ctx.stroke();
      }
    }

    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.25;
    ctx.strokeRect(0.125, 0.125, BOARD_W - 0.25, BOARD_H - 0.25);
    canvasPainted(canvas);
  }, [exp.needles, pxPerMm]);

  useEffect(() => {
    draw();
  }, [draw]);

  const drop = (nDrops: number) => {
    setExp((prev) => {
      const nextNeedles = [...prev.needles];
      let total = prev.total;
      let crossings = prev.crossings;
      const nextTrace = [...prev.trace];
      for (let i = 0; i < nDrops; i += 1) {
        const needle = dropNeedle(BOARD_W, ratio, rngRef.current);
        total += 1;
        if (needle.crosses) crossings += 1;
        nextNeedles.push(needle);
        const est = estimatePi(total, crossings, ratio);
        if (est !== null && (nDrops === 1 || i % 2 === 1 || i === nDrops - 1)) nextTrace.push(est);
      }
      return {
        needles: nextNeedles.slice(-MAX_VISIBLE_NEEDLES),
        total,
        crossings,
        trace: nextTrace.slice(-80),
      };
    });
  };

  const changeRatio = (next: number) => {
    setRatio(next);
    setExp(seedExperiment(next, 90, Math.round(next * 10000) + 314));
  };

  const reset = () => {
    setExp({ needles: [], total: 0, crossings: 0, trace: [] });
  };

  // Convergence sparkline mapping π̂ ∈ [2.2, 4.2]
  const chartY = (v: number) => 2 + ((4.2 - Math.max(2.2, Math.min(4.2, v))) / 2.0) * (CHART_H - 4);
  const piY = chartY(Math.PI);
  const tracePath = exp.trace
    .map((v, i) => {
      const x = 10 + (exp.trace.length > 1 ? (i / (exp.trace.length - 1)) * (BOARD_W - 12) : 0);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${chartY(v).toFixed(2)}`;
    })
    .join(' ');

  return (
    <Card
      size="A7"
      code="S3·10"
      title={meta.name}
      lang={lang}
      legend={
        <span style={{ fontFamily: FONT.code }}>
          π̂ = 2(L/t)N/C · L/t = {ratio.toFixed(2)}
        </span>
      }
    >
      <div
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <canvas
          ref={canvasRef}
          aria-label={label(
            `Tablero de Buffon: ${exp.crossings} cruces de ${exp.total} agujas`,
            `Buffon board: ${exp.crossings} crossings out of ${exp.total} needles`,
          )}
          style={{ width: BOARD_W * MM, height: BOARD_H * MM, display: 'block' }}
        />

        {/* Convergence trace toward π = 3.14159 */}
        <svg
          width={BOARD_W * MM}
          height={CHART_H * MM}
          viewBox={`0 0 ${BOARD_W} ${CHART_H}`}
          fontFamily={FONT.code}
          fontSize={pt(6.75)}
          aria-hidden="true"
        >
          <rect x={9.5} y={1} width={BOARD_W - 10} height={CHART_H - 2} fill={TINT.paperSoft} stroke={TINT.line} strokeWidth={0.22} />
          <line x1={9.5} y1={piY} x2={BOARD_W - 0.5} y2={piY} stroke={INK.navy} strokeWidth={0.25} strokeDasharray="1.1 0.8" />
          <text x={8.0} y={piY + 0.8} textAnchor="end" fill={INK.navy}>π</text>
          {tracePath && <path d={tracePath} fill="none" stroke={INK.blue} strokeWidth={0.42} />}
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <output className="science-reading" style={{ fontSize: pt(6.75) * MM }}>
            π̂ {piHat !== null ? piHat.toFixed(4) : '—'}
          </output>
          <span style={{ fontFamily: FONT.code, fontSize: pt(6.75) * MM, color: TINT.muted }}>
            {exp.crossings}/{exp.total}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.0 * MM }}>
          <button type="button" className="science-tab" onClick={() => drop(1)} style={{ minWidth: 5.5 * MM, minHeight: 5.5 * MM, fontSize: pt(6.75) * MM, cursor: 'pointer' }}>
            +1
          </button>
          <button type="button" className="science-tab" onClick={() => drop(50)} style={{ minWidth: 5.5 * MM, minHeight: 5.5 * MM, fontSize: pt(6.75) * MM, cursor: 'pointer' }}>
            +50
          </button>
          <input
            type="range"
            className="science-focus"
            aria-label={label('Relación aguja/espacio L/t', 'Needle to spacing ratio L/t')}
            min={0.4}
            max={1.0}
            step={0.05}
            value={ratio}
            onChange={(e) => changeRatio(Number(e.target.value))}
            style={{ width: 20 * MM, margin: 0, minHeight: 5.5 * MM }}
          />
          <button
            type="button"
            className="science-tab"
            aria-label={label('Reiniciar lanzamientos', 'Reset drops')}
            onClick={reset}
            style={{ minWidth: 5.5 * MM, minHeight: 5.5 * MM, fontSize: pt(6.75) * MM, cursor: 'pointer' }}
          >
            ↺
          </button>
        </div>
      </div>
    </Card>
  );
}
