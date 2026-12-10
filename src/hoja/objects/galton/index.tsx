import '../petri/instrument.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mulberry32 } from '../../../lib/world/rng';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { BINS, ROWS, binomialPmf, empiricalStats, gaussianDensity, sampleBeadPath } from './model';

const { w, h } = cardLayout('A7', false).figure; // 66 × 80 mm
const CANVAS_W = w;
const CANVAS_H = 66;
const STEP_X = 5.4;
const STEP_Y = 3.2;
const ORIGIN_X = CANVAS_W / 2;
const TOP_PIN_Y = 6.5;
const HIST_TOP = 41.5;
const HIST_BOT = 64.0;
const HIST_H = HIST_BOT - HIST_TOP;

type FallingBead = { path: number[]; progress: number; speed: number };

function initialBins(p: number, count: number, seed: number): number[] {
  const rng = mulberry32(seed);
  const bins = Array<number>(BINS).fill(0);
  for (let i = 0; i < count; i += 1) {
    const path = sampleBeadPath(p, rng);
    bins[path[ROWS]] += 1;
  }
  return bins;
}

const binCenterX = (k: number) => ORIGIN_X + (k - ROWS / 2) * STEP_X;
const pinPos = (row: number, col: number) => ({
  x: ORIGIN_X + (col - row / 2) * STEP_X,
  y: TOP_PIN_Y + row * STEP_Y,
});

const DEFAULT_BINS = initialBins(0.5, 140, 31415);

export default function GaltonBoard({ lang, active: enabled, pxPerMm, reducedMotion }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useInstrumentActivity(canvasRef, enabled);
  const rngRef = useRef(mulberry32(81911));
  const beadsRef = useRef<FallingBead[]>([]);
  const binsRef = useRef<number[]>([...DEFAULT_BINS]);

  const [bias, setBias] = useState(0.5);
  const [stats, setStats] = useState(() => empiricalStats(DEFAULT_BINS));
  const [animating, setAnimating] = useState(false);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const pmf = useMemo(() => binomialPmf(ROWS, bias), [bias]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(CANVAS_W * scale);
    const targetH = Math.round(CANVAS_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle paper background & outer hairline
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.strokeStyle = TINT.line;
    ctx.lineWidth = 0.25;
    ctx.strokeRect(0.125, 0.125, CANVAS_W - 0.25, CANVAS_H - 0.25);

    // Funnel entry guides at top
    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    ctx.moveTo(ORIGIN_X - 6.5, 0.8);
    ctx.lineTo(ORIGIN_X - 1.6, 4.4);
    ctx.moveTo(ORIGIN_X + 6.5, 0.8);
    ctx.lineTo(ORIGIN_X + 1.6, 4.4);
    ctx.stroke();

    // 10 rows of brass/navy triangular pins
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c <= r; c += 1) {
        const ptPos = pinPos(r, c);
        ctx.beginPath();
        ctx.arc(ptPos.x, ptPos.y, 0.58, 0, Math.PI * 2);
        ctx.fillStyle = TINT.paperSoft;
        ctx.fill();
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.24;
        ctx.stroke();
      }
    }

    // Bin divider rails
    ctx.strokeStyle = TINT.fieldLine;
    ctx.lineWidth = 0.2;
    for (let i = 0; i <= BINS; i += 1) {
      const x = ORIGIN_X + (i - BINS / 2) * STEP_X;
      ctx.beginPath();
      ctx.moveTo(x, HIST_TOP);
      ctx.lineTo(x, HIST_BOT);
      ctx.stroke();
    }
    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.moveTo(ORIGIN_X - (BINS / 2) * STEP_X, HIST_BOT);
    ctx.lineTo(ORIGIN_X + (BINS / 2) * STEP_X, HIST_BOT);
    ctx.stroke();

    // Histogram scale normalized by theoretical peak (or empirical peak if larger)
    const bins = binsRef.current;
    const total = bins.reduce((a, b) => a + b, 0);
    const maxTheoretical = Math.max(...pmf);
    const maxEmpirical = total > 0 ? Math.max(...bins) / total : 0;
    const scaleP = Math.max(maxTheoretical * 1.12, maxEmpirical * 1.06, 0.28);

    // Empirical stacked columns
    if (total > 0) {
      for (let k = 0; k < BINS; k += 1) {
        const prop = bins[k] / total;
        const barH = (prop / scaleP) * HIST_H;
        const cx = binCenterX(k);
        const bw = STEP_X * 0.72;
        ctx.fillStyle = TINT.blueSoft;
        ctx.fillRect(cx - bw / 2, HIST_BOT - barH, bw, barH);
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.22;
        ctx.strokeRect(cx - bw / 2, HIST_BOT - barH, bw, barH);
      }
    }

    // Exact continuous Gaussian envelope N(np, np(1-p))
    ctx.beginPath();
    const samples = 96;
    for (let i = 0; i <= samples; i += 1) {
      const kVal = (i / samples) * ROWS;
      const x = ORIGIN_X + (kVal - ROWS / 2) * STEP_X;
      const dens = gaussianDensity(kVal, ROWS, bias);
      const y = HIST_BOT - (dens / scaleP) * HIST_H;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = INK.blue;
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Exact binomial PMF ticks
    for (let k = 0; k < BINS; k += 1) {
      const cx = binCenterX(k);
      const y = HIST_BOT - (pmf[k] / scaleP) * HIST_H;
      ctx.beginPath();
      ctx.arc(cx, y, 0.62, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.28;
      ctx.stroke();
    }

    // Live falling beads (first active bead accented in lime)
    const beads = beadsRef.current;
    for (let i = 0; i < beads.length; i += 1) {
      const bead = beads[i];
      if (bead.progress < 0) continue;
      const rIdx = Math.min(ROWS - 1, Math.floor(bead.progress));
      const frac = bead.progress - rIdx;
      const r0 = bead.path[rIdx];
      const r1 = bead.path[rIdx + 1];
      const x0 = ORIGIN_X + (r0 - rIdx / 2) * STEP_X;
      const x1 = ORIGIN_X + (r1 - (rIdx + 1) / 2) * STEP_X;
      const y0 = TOP_PIN_Y + rIdx * STEP_Y;
      const y1 = TOP_PIN_Y + (rIdx + 1) * STEP_Y;
      // Parabolic hop off each pin
      const bx = x0 + (x1 - x0) * frac;
      const by = y0 + (y1 - y0) * frac - Math.sin(frac * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(bx, by, 0.92, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? INK.lime : INK.blue;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.24;
      ctx.stroke();
    }
    canvasPainted(canvas);
  }, [bias, pmf, pxPerMm]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    if (!active || reducedMotion || !animating) return;
    let rafId = 0;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.04, (now - last) / 1000) : 1 / 60;
      last = now;
      const beads = beadsRef.current;
      let landed = false;
      for (let i = beads.length - 1; i >= 0; i -= 1) {
        beads[i].progress += beads[i].speed * dt;
        if (beads[i].progress >= ROWS) {
          binsRef.current[beads[i].path[ROWS]] += 1;
          beads.splice(i, 1);
          landed = true;
        }
      }
      if (landed) setStats(empiricalStats(binsRef.current));
      draw();
      if (beads.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        setAnimating(false);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [active, animating, draw, reducedMotion]);

  const dropBatch = (count: number) => {
    if (!active) return;
    if (reducedMotion || beadsRef.current.length >= 150) {
      for (let i = 0; i < count; i += 1) {
        const path = sampleBeadPath(bias, rngRef.current);
        binsRef.current[path[ROWS]] += 1;
      }
      setStats(empiricalStats(binsRef.current));
      draw();
      return;
    }
    for (let i = 0; i < count; i += 1) {
      beadsRef.current.push({
        path: sampleBeadPath(bias, rngRef.current),
        progress: -i * 0.22,
        speed: 9.5 + (i % 3) * 0.45,
      });
    }
    setAnimating(true);
  };

  const changeBias = (next: number) => {
    setBias(next);
    beadsRef.current = [];
    setAnimating(false);
    binsRef.current = initialBins(next, 140, Math.round(next * 10000) + 77);
    setStats(empiricalStats(binsRef.current));
  };

  const reset = () => {
    beadsRef.current = [];
    setAnimating(false);
    binsRef.current = Array<number>(BINS).fill(0);
    setStats(empiricalStats(binsRef.current));
    draw();
  };

  return (
    <Card
      size="A7"
      code="S3·09"
      title={meta.name}
      lang={lang}
      legend={label(`Binomial(10, ${bias.toFixed(2)}) → N(${(ROWS * bias).toFixed(1)}, ${(ROWS * bias * (1 - bias)).toFixed(1)})`, `Binomial(10, ${bias.toFixed(2)}) → N(${(ROWS * bias).toFixed(1)}, ${(ROWS * bias * (1 - bias)).toFixed(1)})`)}
    >
      <div
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <canvas
          ref={canvasRef}
          aria-label={label(
            `Tablero de Galton con ${stats.total} bolas, media ${stats.mean.toFixed(2)}`,
            `Galton board with ${stats.total} beads, mean ${stats.mean.toFixed(2)}`,
          )}
          style={{ width: CANVAS_W * MM, height: CANVAS_H * MM, display: 'block' }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.2 * MM }}>
          <output className="science-reading" style={{ fontSize: pt(6.75) * MM }}>
            n {stats.total} · μ̂ {stats.total ? stats.mean.toFixed(2) : '—'}
          </output>
          <span style={{ fontFamily: FONT.code, fontSize: pt(6.75) * MM, color: INK.navy }}>
            p {bias.toFixed(2)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.2 * MM }}>
          <button
            type="button"
            className="science-tab"
            onClick={() => dropBatch(25)}
            style={{ minHeight: 5.5 * MM, fontSize: pt(6.75) * MM, cursor: 'pointer' }}
          >
            +25
          </button>

          <input
            type="range"
            className="science-focus"
            aria-label={label('Sesgo de rebote p', 'Bounce bias p')}
            min={0.25}
            max={0.75}
            step={0.05}
            value={bias}
            onChange={(e) => changeBias(Number(e.target.value))}
            style={{ width: 29 * MM, margin: 0, minHeight: 5.5 * MM }}
          />

          <button
            type="button"
            className="science-tab"
            aria-label={label('Vaciar casillas', 'Clear bins')}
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
