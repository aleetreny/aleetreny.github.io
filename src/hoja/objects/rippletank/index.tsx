// Laboratory glass 2D ripple tank with overhanging machined oscillator bridge (118 × 98 mm).
// Solves the real 2D damped wave equation in flat Float32Arrays, upsampled smoothly with
// bilinear interpolation from a three-ink LUT so zero raster blocks appear at any zoom.

import '../kit/object-style.css';
import './rippletank.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  DIPPER_LEFT_X,
  DIPPER_MID_X,
  DIPPER_RIGHT_X,
  DIPPER_ROW,
  GRID_H,
  GRID_W,
  SLIT_ROW,
  clearRippleGrid,
  createRippleGrid,
  dropSplash,
  isSlitBarrier,
  stepRippleGrid,
  type TankMode,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';
import { useLazyRef } from '../kit/useLazyRef';

const W = meta.size.w; // 118 mm
const H = meta.size.h; // 98 mm
const TANK = { x: 7, y: 15, w: 104, h: 61 };

function hexRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function buildPaletteLut(stops: readonly string[]): Uint8Array {
  const rgbs = stops.map(hexRgb);
  const lut = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (rgbs.length - 1);
    const idx = Math.min(rgbs.length - 2, Math.floor(t));
    const f = t - idx;
    const a = rgbs[idx];
    const b = rgbs[idx + 1];
    lut[i * 4] = Math.round(a[0] + (b[0] - a[0]) * f);
    lut[i * 4 + 1] = Math.round(a[1] + (b[1] - a[1]) * f);
    lut[i * 4 + 2] = Math.round(a[2] + (b[2] - a[2]) * f);
    lut[i * 4 + 3] = 255;
  }
  return lut;
}

// Strict three-ink + allowed tints ramps (zero off-palette hues)
const DAY_LUT = buildPaletteLut([INK.navy, INK.blue, TINT.blueSoft, TINT.paperSoft, PAPER, TINT.limePale]);
const UV_LUT = buildPaletteLut(['#0b1636', INK.navy, INK.blue, TINT.blueSoft, INK.lime]);

function makeWarmedGrid(mode: TankMode, freq: number, steps = 120) {
  const g = createRippleGrid();
  for (let i = 0; i < steps; i++) stepRippleGrid(g, mode, freq);
  return g;
}

export default function RippleTank({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData } | null>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !hostActive) return;
    let visible = true;
    const sync = () => setInView(visible && !document.hidden);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [hostActive]);
  const active = hostActive && inView;
  const awake = useAwake('rippletank', active);

  const [mode, setMode] = useState<TankMode>('two');
  const [freq, setFreq] = useState(0.34);
  const [running, setRunning] = useState(true);

  const gridRef = useLazyRef(() => makeWarmedGrid('two', 0.34, reducedMotion ? 120 : 20));
  const warmupLeftRef = useRef(reducedMotion ? 0 : 100);
  const modeRef = useRef<TankMode>('two');
  const freqRef = useRef(0.34);
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);
  const draggingRef = useRef(false);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { freqRef.current = freq; }, [freq]);
  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);

  const label = useCallback((es: string, en: string) => tx(bi(es, en), lang), [lang]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(24, Math.max(4, pxRef.current * dpr));
    const targetW = Math.round(TANK.w * scale);
    const targetH = Math.round(TANK.h * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    if (!offscreenRef.current) {
      const oc = document.createElement('canvas');
      oc.width = GRID_W;
      oc.height = GRID_H;
      const octx = oc.getContext('2d')!;
      const img = octx.createImageData(GRID_W, GRID_H);
      offscreenRef.current = { canvas: oc, ctx: octx, img };
    }

    const { canvas: oc, ctx: octx, img } = offscreenRef.current;
    const pixels = img.data;
    const grid = gridRef.current;
    const curMode = modeRef.current;
    const uv = uvRef.current;
    const lut = uv ? UV_LUT : DAY_LUT;
    const barrierRgb = uv ? hexRgb(PAPER) : hexRgb(INK.navy);

    // Map 2D wave field u[i] into three-ink LUT (zero allocations)
    const u = grid.curr;
    for (let y = 0; y < GRID_H; y++) {
      const row = y * GRID_W;
      for (let x = 0; x < GRID_W; x++) {
        const idx = row + x;
        const p4 = idx * 4;
        if (curMode === 'slit' && isSlitBarrier(x, y)) {
          pixels[p4] = barrierRgb[0];
          pixels[p4 + 1] = barrierRgb[1];
          pixels[p4 + 2] = barrierRgb[2];
          pixels[p4 + 3] = 255;
        } else {
          // Crisp caustic contrast so crests & interference nodes read cleanly
          const v = Math.tanh(u[idx] * 1.85);
          const lutIdx = Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255))) * 4;
          pixels[p4] = lut[lutIdx];
          pixels[p4 + 1] = lut[lutIdx + 1];
          pixels[p4 + 2] = lut[lutIdx + 2];
          pixels[p4 + 3] = 255;
        }
      }
    }
    octx.putImageData(img, 0, 0);

    // Smooth bilinear upscale to full DPR display canvas (no visible pixels at any zoom)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(oc, 0, 0, targetW, targetH);

    // Crisp vector dippers & barrier caps drawn in mm coordinates over the smooth water field
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const gxToMm = (gx: number) => (gx / (GRID_W - 1)) * TANK.w;
    const gyToMm = (gy: number) => (gy / (GRID_H - 1)) * TANK.h;
    const bobOffset = Math.sin(grid.phase) * 0.9;

    if (curMode === 'two' || curMode === 'one') {
      const xs = curMode === 'two' ? [DIPPER_LEFT_X, DIPPER_RIGHT_X] : [DIPPER_MID_X];
      for (let i = 0; i < xs.length; i++) {
        const dx = gxToMm(xs[i]);
        const dy = gyToMm(DIPPER_ROW);
        // Connecting plunger shaft down from overhanging top bridge
        ctx.strokeStyle = uv ? PAPER : INK.navy;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.lineTo(dx, dy);
        ctx.stroke();

        // Brass spherical dipper head (primary carries single lime active indicator)
        ctx.beginPath();
        ctx.arc(dx, dy, 1.85 + bobOffset * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? INK.lime : PAPER;
        ctx.fill();
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.34;
        ctx.stroke();
      }
    } else {
      // Plane-wave oscillating bar & crisp double-slit brass baffle highlight
      const barY = gyToMm(8);
      ctx.strokeStyle = uv ? INK.lime : INK.navy;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(gxToMm(8), barY);
      ctx.lineTo(gxToMm(GRID_W - 8), barY);
      ctx.stroke();

      const slitY = gyToMm(SLIT_ROW + 0.5);
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, slitY);
      ctx.lineTo(gxToMm(45.5), slitY);
      ctx.moveTo(gxToMm(51.5), slitY);
      ctx.lineTo(gxToMm(67.5), slitY);
      ctx.moveTo(gxToMm(73.5), slitY);
      ctx.lineTo(TANK.w, slitY);
      ctx.stroke();
    }

    // Fine water meniscus rim highlight inside glass tank
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.32;
    ctx.strokeRect(0.16, 0.16, TANK.w - 0.32, TANK.h - 0.32);

    if (readoutRef.current) {
      const hz = Math.round(freqRef.current * 45);
      const lambdaMm = (13.2 / freqRef.current).toFixed(1);
      const text = `f ${hz}\u2009Hz · λ ≈ ${lambdaMm}\u2009mm`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, [gridRef]);

  useEffect(() => {
    draw();
    if (warmupLeftRef.current <= 0) return;
    let warmId = 0;
    let warmIdle = 0;
    const ric = window.requestIdleCallback as ((cb: (d: IdleDeadline) => void, opts?: { timeout: number }) => number) | undefined;
    const cic = window.cancelIdleCallback as ((handle: number) => void) | undefined;
    const scheduleWarm = () => {
      if (warmupLeftRef.current <= 0) return;
      if (active) {
        warmId = requestAmbientFrame(stepWarm);
      } else if (typeof ric === 'function') {
        warmIdle = ric(stepWarm, { timeout: 600 });
      } else {
        warmIdle = window.setTimeout(stepWarm, 40);
      }
    };
    const stepWarm = () => {
      warmId = 0;
      warmIdle = 0;
      const batch = Math.min(active ? 20 : 12, warmupLeftRef.current);
      if (batch <= 0) return;
      for (let i = 0; i < batch; i++) stepRippleGrid(gridRef.current, modeRef.current, freqRef.current);
      warmupLeftRef.current -= batch;
      if (warmupLeftRef.current === 0 || (active && warmupLeftRef.current % 40 < 20)) draw();
      scheduleWarm();
    };
    scheduleWarm();
    return () => {
      if (warmId) cancelAmbientFrame(warmId);
      if (warmIdle) {
        if (typeof cic === 'function') cic(warmIdle);
        else window.clearTimeout(warmIdle);
      }
    };
  }, [active, draw, gridRef, isUv, mode, freq, pxPerMm]);

  useEffect(() => {
    if (!awake || reducedMotion || !running) return;
    let rafId = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      const minInterval = pxRef.current < 1.2 ? 52 : 0;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        stepRippleGrid(gridRef.current, modeRef.current, freqRef.current);
        draw();
      }
      rafId = requestAmbientFrame(tick);
    };

    rafId = requestAmbientFrame(tick);
    return () => cancelAmbientFrame(rafId);
  }, [awake, draw, reducedMotion, running, gridRef]);

  const switchMode = (next: TankMode) => {
    setMode(next);
    modeRef.current = next;
    clearRippleGrid(gridRef.current);
    for (let i = 0; i < 80; i++) stepRippleGrid(gridRef.current, next, freqRef.current);
    draw();
  };

  const stepWave = () => {
    for (let i = 0; i < 6; i++) stepRippleGrid(gridRef.current, modeRef.current, freqRef.current);
    draw();
  };

  const injectAtPointer = (e: PointerEvent<HTMLCanvasElement>, strength: number) => {
    const box = e.currentTarget.getBoundingClientRect();
    const u = Math.max(0.05, Math.min(0.95, (e.clientX - box.left) / box.width));
    const v = Math.max(0.05, Math.min(0.95, (e.clientY - box.top) / box.height));
    dropSplash(gridRef.current, u * (GRID_W - 1), v * (GRID_H - 1), strength, 2.4);
    draw();
  };

  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const fill = isUv ? INK.navy : PAPER;
  const soft = isUv ? '#12224d' : TINT.paperSoft;

  return (
    <div
      data-ripple-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Sculpted laboratory ripple tank frame: overhanging oscillator bridge + 4 corner clamps + lower control rail */}
      <svg
        aria-hidden="true"
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        {/* Overhanging top wave-oscillator bridge gantry (x = 24..94, y = 1..15) */}
        <path
          d="M 24 15 L 24 4.5 Q 24 1.5 27 1.5 L 91 1.5 Q 94 1.5 94 4.5 L 94 15 L 88 15 L 88 7 L 30 7 L 30 15 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={0.32}
        />
        {/* Motor housing block centred on top bridge */}
        <rect x={47} y={0.8} width={24} height={7.6} rx={1.1} fill={soft} stroke={stroke} strokeWidth={0.3} />
        <text
          x={59}
          y={5.7}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={2.2}
          fill={isUv ? PAPER : INK.navy}
        >
          OSC · 2D
        </text>

        {/* 4 machined brass corner clamps gripping the glass basin */}
        {[
          [2.5, 11.5],
          [107.5, 11.5],
          [2.5, 71],
          [107.5, 71],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <rect x={cx} y={cy} width={8} height={8} rx={1.1} fill={soft} stroke={stroke} strokeWidth={0.3} />
            <circle cx={cx + 4} cy={cy + 4} r={1.3} fill={fill} stroke={stroke} strokeWidth={0.22} />
          </g>
        ))}

        {/* Glass basin outer bezel */}
        <rect x={5.5} y={13.5} width={107} height={64} rx={1.0} fill={fill} stroke={stroke} strokeWidth={0.34} />

        {/* Integrated bottom control rail */}
        <path
          d="M 10 77.5 L 108 77.5 L 111 81.5 L 111 97.2 L 7 97.2 L 7 81.5 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={0.32}
        />
        <text
          x={11.5}
          y={84.2}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(7.8)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.05em"
        >
          {tx({ es: 'CUBETA DE ONDAS', en: 'RIPPLE TANK' }, lang)}
        </text>
      </svg>

      {/* Interactive live 2D wave tank water surface */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="ripple-canvas"
        tabIndex={0}
        aria-label={label(
          'Cubeta de ondas 2D. Pulsa o arrastra sobre el agua para lanzar ondas o pulsa Espacio para pausar.',
          '2D wave ripple tank. Tap or drag on the water to splash ripples or press Space to pause.',
        )}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          injectAtPointer(e, 1.8);
          if (reducedMotion) stepWave();
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          injectAtPointer(e, 0.95);
        }}
        onPointerUp={() => { draggingRef.current = false; }}
        onPointerCancel={() => { draggingRef.current = false; }}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === ' ' || e.key === 'Enter') {
            if (reducedMotion) stepWave();
            else setRunning((v) => !v);
          } else if (e.key === 'ArrowRight') {
            setFreq((f) => Math.min(0.46, Number((f + 0.03).toFixed(2))));
          } else if (e.key === 'ArrowLeft') {
            setFreq((f) => Math.max(0.18, Number((f - 0.03).toFixed(2))));
          } else return;
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          position: 'absolute',
          left: TANK.x * MM,
          top: TANK.y * MM,
          width: TANK.w * MM,
          height: TANK.h * MM,
          display: 'block',
          cursor: 'crosshair',
          touchAction: 'none',
        }}
      />

      {/* Imperative mono telemetry */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 11.5 * MM,
          top: 80.1 * MM,
          fontFamily: FONT.code,
          fontSize: pt(6.1) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        f 15{'\u2009'}Hz · λ ≈ 38.8{'\u2009'}mm
      </output>

      {/* Bottom control rail: 3 wave modes + frequency slider + Pause/Step */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 10 * MM,
          right: 10 * MM,
          bottom: 2.0 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1.25fr 0.9fr 1.25fr 0.9fr',
          alignItems: 'center',
          gap: 1.1 * MM,
        }}
      >
        <button type="button" className="ripple-tab" aria-pressed={mode === 'two'} onClick={() => switchMode('two')}>
          {label('2 focos', '2 src')}
        </button>
        <button type="button" className="ripple-tab" aria-pressed={mode === 'slit'} onClick={() => switchMode('slit')}>
          {label('Rendija', '2-Slit')}
        </button>
        <button type="button" className="ripple-tab" aria-pressed={mode === 'one'} onClick={() => switchMode('one')}>
          {label('1 foco', '1 src')}
        </button>

        <label style={{ display: 'flex', alignItems: 'center', gap: 0.9 * MM, fontFamily: FONT.code, fontSize: 2.2 * MM }}>
          <span>f</span>
          <input
            type="range"
            className="ripple-slider"
            aria-label={label('Frecuencia de las ondas', 'Wave driving frequency')}
            min={0.18}
            max={0.46}
            step={0.02}
            value={freq}
            onChange={(e) => setFreq(Number(e.target.value))}
            style={{ width: '100%', margin: 0 }}
          />
        </label>

        <button
          type="button"
          className="ripple-tab"
          aria-pressed={reducedMotion ? undefined : running}
          onClick={() => {
            if (!active) return;
            if (reducedMotion) stepWave();
            else setRunning((v) => !v);
          }}
        >
          {reducedMotion ? label('Paso', 'Step') : running ? label('Pausa', 'Pause') : label('Olas', 'Run')}
        </button>
      </div>
    </div>
  );
}
