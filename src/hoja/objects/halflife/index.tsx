// Shielded radioactive half-life & Carbon-14 decay chamber (120 × 98 mm).
//
// Asymmetric silhouette: horizontal cylindrical Geiger-Müller detector wand
// clipped along top edge above a chamfered sample & decay-curve console.
// 100 individual nuclei decay by pure quantum chance yet closely trace the
// deterministic exponential clock N(t) = 100 · 2^(-t / t_1/2).

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  ISOTOPES,
  MAX_HALF_LIVES,
  SAMPLE_SIZE,
  createSample,
  expectedCount,
  formatElapsedAge,
  stepSample,
  type IsotopeId,
} from './model';

const W = meta.size.w; // 120 mm
const H = meta.size.h; // 98 mm

const GRID = { x: 8, y: 24, w: 48, h: 48 };
const CHART = { x: 62, y: 24, w: 50, h: 48 };

function makeInitialSample() {
  const s = createSample(424219);
  // Pre-step 1.0 half-life so rest view immediately illustrates ~50% decay & curve fit!
  stepSample(s, 0.25, 0.5);
  stepSample(s, 0.25, 0.5);
  stepSample(s, 0.25, 0.5);
  stepSample(s, 0.25, 0.35);
  return s;
}

export default function HalfLifeChamber({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readoutRef = useRef<HTMLOutputElement | null>(null);
  const meterNeedleRef = useRef<SVGLineElement | null>(null);

  const [isotopeId, setIsotopeId] = useState<IsotopeId>('c14');
  const [running, setRunning] = useState(false);

  const sampleRef = useRef(makeInitialSample());
  const isotopeRef = useRef<IsotopeId>('c14');
  const cpmRef = useRef(0.35);
  const runCounterRef = useRef(1);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const syncDom = useCallback(() => {
    const s = sampleRef.current;
    const iso = ISOTOPES[isotopeRef.current];
    if (readoutRef.current) {
      const age = formatElapsedAge(s.tau, iso, lang);
      const text = `${iso.symbol} ${s.remaining}/${SAMPLE_SIZE} · ${s.tau.toFixed(2)}\u2009t½ · ${age}`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }
    if (meterNeedleRef.current) {
      // Sweep Geiger meter needle smoothly from -48° to +48°
      const deg = -48 + Math.min(1, cpmRef.current) * 96;
      meterNeedleRef.current.setAttribute('transform', `rotate(${deg.toFixed(1)} 95 11.6)`);
    }
  }, [lang]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(16, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const s = sampleRef.current;

    // 1. 10 × 10 radioactive nuclei sample bay (left half)
    ctx.fillStyle = isUv ? '#0b1636' : TINT.paperSoft;
    ctx.fillRect(GRID.x, GRID.y, GRID.w, GRID.h);
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.28;
    ctx.strokeRect(GRID.x, GRID.y, GRID.w, GRID.h);

    const cell = GRID.w / 10;
    for (let i = 0; i < SAMPLE_SIZE; i += 1) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const cx = GRID.x + (col + 0.5) * cell;
      const cy = GRID.y + (row + 0.5) * cell;
      const alive = s.alive[i] === 1;
      const flash = s.flash[i];

      if (flash > 0.04) {
        // Fresh beta/gamma recoil flash — single lime highlight in the chamber!
        ctx.beginPath();
        ctx.arc(cx, cy, 1.85 + (1 - flash) * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = INK.lime;
        ctx.globalAlpha = Math.min(1, flash * 1.15);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(cx, cy, alive ? 1.48 : 0.92, 0, Math.PI * 2);
      if (alive) {
        ctx.fillStyle = isUv ? TINT.blueSoft : INK.blue;
        ctx.fill();
        ctx.strokeStyle = isUv ? PAPER : INK.navy;
        ctx.lineWidth = 0.22;
        ctx.stroke();
      } else {
        // Decayed stable daughter nucleus
        ctx.fillStyle = isUv ? '#172959' : PAPER;
        ctx.fill();
        ctx.strokeStyle = isUv ? 'rgba(157, 180, 246, 0.35)' : TINT.fieldLine;
        ctx.lineWidth = 0.22;
        ctx.stroke();
      }
    }

    // 2. Live empirical vs theoretical exponential decay chart (right half)
    ctx.fillStyle = isUv ? '#0b1636' : PAPER;
    ctx.fillRect(CHART.x, CHART.y, CHART.w, CHART.h);
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.28;
    ctx.strokeRect(CHART.x, CHART.y, CHART.w, CHART.h);

    const toX = (tau: number) => CHART.x + (tau / MAX_HALF_LIVES) * CHART.w;
    const toY = (n: number) => CHART.y + CHART.h - (n / SAMPLE_SIZE) * CHART.h;

    // Grid lines at 1, 2, 3, 4 t½ and 50%, 25%
    ctx.strokeStyle = isUv ? 'rgba(157, 180, 246, 0.22)' : TINT.line;
    ctx.lineWidth = 0.2;
    for (const k of [1, 2, 3, 4]) {
      const gx = toX(k);
      ctx.beginPath();
      ctx.moveTo(gx, CHART.y);
      ctx.lineTo(gx, CHART.y + CHART.h);
      ctx.stroke();
    }
    for (const pct of [50, 25]) {
      const gy = toY(pct);
      ctx.beginPath();
      ctx.moveTo(CHART.x, gy);
      ctx.lineTo(CHART.x + CHART.w, gy);
      ctx.stroke();
    }

    // Smooth theoretical N(τ) = 100 · 2^(-τ) dashed curve
    ctx.save();
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.34;
    ctx.setLineDash([1.1, 0.9]);
    ctx.beginPath();
    for (let k = 0; k <= 45; k += 1) {
      const tau = (k / 45) * MAX_HALF_LIVES;
      const px = toX(tau);
      const py = toY(expectedCount(tau));
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Actual stochastic empirical survival curve
    if (s.history.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < s.history.length; i += 1) {
        const [tau, rem] = s.history[i];
        const px = toX(tau);
        const py = toY(rem);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = isUv ? PAPER : INK.blue;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    // Live endpoint bead on chart
    const ex = toX(s.tau);
    const ey = toY(s.remaining);
    ctx.beginPath();
    ctx.arc(ex, ey, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = INK.lime;
    ctx.fill();
    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.32;
    ctx.stroke();

    // Axis captions inside chart
    ctx.fillStyle = isUv ? TINT.blueSoft : TINT.muted;
    ctx.font = `${pt(6.2)}px ${FONT.code}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('100·2⁻ᵗ', CHART.x + CHART.w - 1.5, CHART.y + 1.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('50%', CHART.x + 1.2, toY(50) - 0.6);

    canvasPainted(canvas);
  }, [isUv, pxPerMm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  useEffect(() => {
    isotopeRef.current = isotopeId;
    syncDom();
    draw();
  }, [draw, isotopeId, isUv, pxPerMm, syncDom]);

  useEffect(() => {
    if (!active || !running || reducedMotion) {
      stopLoop();
      return;
    }
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      const s = sampleRef.current;

      // 1 half-life every ~2.4 seconds for crisp intuitive viewing
      const events = stepSample(s, dt * 0.42, dt * 2.4);
      cpmRef.current = Math.min(1, cpmRef.current * Math.exp(-4.5 * dt) + events * 0.24);
      syncDom();
      draw();

      if (s.tau >= MAX_HALF_LIVES || s.remaining === 0) {
        setRunning(false);
        stopLoop();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return stopLoop;
  }, [active, draw, reducedMotion, running, stopLoop, syncDom]);

  const resetSample = useCallback((startRunning = false) => {
    runCounterRef.current += 1;
    sampleRef.current = createSample(424219 + runCounterRef.current * 7919);
    cpmRef.current = 0.08;
    setRunning(startRunning && !reducedMotion);
    syncDom();
    draw();
  }, [draw, reducedMotion, syncDom]);

  const stepOneHalfLife = useCallback(() => {
    const s = sampleRef.current;
    if (s.tau >= MAX_HALF_LIVES || s.remaining === 0) {
      resetSample(false);
      return;
    }
    const events = stepSample(s, 1.0, 0.35);
    cpmRef.current = Math.min(1, 0.15 + events * 0.02);
    syncDom();
    draw();
  }, [draw, resetSample, syncDom]);

  const toggleRun = () => {
    if (!active) return;
    if (reducedMotion) {
      stepOneHalfLife();
      return;
    }
    if (!running && (sampleRef.current.tau >= MAX_HALF_LIVES || sampleRef.current.remaining === 0)) {
      resetSample(true);
      return;
    }
    setRunning((v) => !v);
  };

  const iso = ISOTOPES[isotopeId];

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        background: 'transparent',
        filter: BODY_SHADOW_FILTER,
        userSelect: 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Shielded Geiger-Müller probe wand + chamfered isotope console silhouette */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        {/* Protruding cylindrical Geiger-Müller detector probe clipped along top-left */}
        <rect x={8} y={2.5} width={52} height={9.6} rx={4.4} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.32} />
        {/* Geiger tube mica intake window ribs */}
        {[16, 20, 24, 28, 32, 36].map((gx) => (
          <line key={gx} x1={gx} y1={4.2} x2={gx} y2={10.4} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.35} />
        ))}
        {/* Probe coaxial neck connecting into main counter console */}
        <path d="M 60,7.3 L 71,7.3 L 71,13.5" fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={1.6} />

        {/* Mini analog Geiger CPM meter housing protruding top-right */}
        <path
          d="M 76,2 L 114,2 L 114,13.5 L 76,13.5 Z"
          fill={isUv ? '#0d1a3d' : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.3}
        />
        <path d="M 86.8,11.6 A 8.2,8.2 0 0 1 103.2,11.6" fill="none" stroke={isUv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.32} />
        <line ref={meterNeedleRef} x1={95} y1={11.6} x2={95} y2={4.6} stroke={isUv ? INK.lime : INK.blue} strokeWidth={0.42} strokeLinecap="round" transform="rotate(-12 95 11.6)" />
        <circle cx={95} cy={11.6} r={1.05} fill={isUv ? PAPER : INK.navy} />
        <text x={78.5} y={11.2} fontFamily={FONT.code} fontSize={pt(5.8)} fill={isUv ? TINT.blueSoft : TINT.muted}>CPM</text>

        {/* Main chamfered shielded instrument chassis */}
        <path
          d="M 6,13.5 L 114,13.5 L 118,18 L 118,93.5 L 114,97.5 L 6,97.5 L 2,93.5 L 2,18 Z"
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.34}
        />

        {/* Header title */}
        <text x={8} y={20.5} fontFamily={FONT.display} fontWeight={600} fontSize={pt(9.2)} fill={isUv ? PAPER : INK.navy}>
          {`${iso.symbol} → ${iso.daughter} · ${tx({ es: iso.labelEs, en: iso.labelEn }, lang).toUpperCase()}`}
        </text>
        <text x={112} y={76.8} textAnchor="end" fontFamily={FONT.code} fontSize={pt(6.2)} fill={isUv ? TINT.blueSoft : TINT.muted}>
          0 ··· 1 ··· 2 ··· 3 ··· 4 t½
        </text>
      </svg>

      {/* Live 100-atom decay grid + empirical/theoretical exponential curve canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {/* Live tabular count, half-life & radiocarbon age readout */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          left: 8 * MM,
          top: 74.0 * MM,
          fontFamily: FONT.code,
          fontSize: pt(7.4) * MM,
          color: isUv ? PAPER : INK.navy,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      />

      {/* Row 1: Isotope selector + Run / +1 t½ / Reset */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 8 * MM,
          right: 8 * MM,
          top: 80.5 * MM,
          display: 'grid',
          gridTemplateColumns: '0.7fr 0.7fr 0.7fr 1.05fr 0.95fr 0.85fr',
          gap: 1.5 * MM,
        }}
      >
        {(['c14', 'i131', 'k40'] as const).map((id) => (
          <button
            key={id}
            type="button"
            className="hl-tab"
            data-uv={isUv ? '' : undefined}
            aria-pressed={isotopeId === id}
            style={{ fontSize: pt(7.5) * MM }}
            onClick={() => {
              setIsotopeId(id);
              isotopeRef.current = id;
              syncDom();
            }}
          >
            {ISOTOPES[id].symbol}
          </button>
        ))}

        <button
          type="button"
          className="hl-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={reducedMotion ? undefined : running}
          style={{ fontSize: pt(7.5) * MM }}
          onClick={toggleRun}
        >
          {reducedMotion
            ? '+1\u2009t½'
            : running
              ? tx({ es: 'Pausar', en: 'Pause' }, lang)
              : tx({ es: 'Correr', en: 'Run' }, lang)}
        </button>

        <button
          type="button"
          className="hl-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: pt(7.5) * MM }}
          onClick={stepOneHalfLife}
        >
          +1{'\u2009'}t½
        </button>

        <button
          type="button"
          className="hl-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: pt(7.5) * MM }}
          onClick={() => resetSample(false)}
        >
          100%
        </button>
      </div>

      {/* Clickable sample chamber shortcut for fast +1 t½ or run toggle */}
      <div
        role="button"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: 'Cámara de cien átomos radiactivos. Pulsa o da a Espacio para avanzar una semivida.',
          en: 'Chamber of 100 radioactive nuclei. Click or press Space to advance one half-life.',
        }, lang)}
        onClick={stepOneHalfLife}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            stepOneHalfLife();
          } else if (e.key === 'r' || e.key === 'R') {
            e.preventDefault();
            resetSample(false);
          }
        }}
        style={{
          position: 'absolute',
          left: GRID.x * MM,
          top: GRID.y * MM,
          width: GRID.w * MM,
          height: GRID.h * MM,
          cursor: 'pointer',
          background: 'transparent',
        }}
      />
    </div>
  );
}
