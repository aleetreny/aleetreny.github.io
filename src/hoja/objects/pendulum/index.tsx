// Double pendulum in a machined arched brass A-frame (96 × 120 mm, real scale).
// Transparent silhouette outside the arch and plinth. RK4 conservative dynamics
// with direct bob dragging, optional +0.1° chaotic twin, and UV phosphor trails.

import '../kit/object-style.css';
import './pendulum.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  DEFAULT_PARAMS,
  TWIN_OFFSET_RAD,
  angularSeparationDeg,
  initialPreset,
  jointPositions,
  stepRK4,
  type DoublePendulumState,
} from './model';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 96 mm
const H = meta.size.h; // 120 mm
const CX = 48;
const CY = 49;
const ARM1 = 21; // mm
const ARM2 = 19; // mm
const TRAIL_MAX = 220;
const SUBSTEP = 1 / 240;

type TrailPoint = { x: number; y: number };

function seedInitialRun(variant: number) {
  let a = initialPreset(variant);
  let b: DoublePendulumState = { ...a, t2: a.t2 + TWIN_OFFSET_RAD };
  const trailA: TrailPoint[] = [];
  const trailB: TrailPoint[] = [];
  // Warm up ~1.2 s so frame 0 already displays a vivid swept chaotic arc.
  for (let i = 0; i < 180; i++) {
    a = stepRK4(a, SUBSTEP, DEFAULT_PARAMS);
    b = stepRK4(b, SUBSTEP, DEFAULT_PARAMS);
    if (i % 2 === 0) {
      const pa = jointPositions(a, CX, CY, ARM1, ARM2);
      const pb = jointPositions(b, CX, CY, ARM1, ARM2);
      trailA.push({ x: pa.x2, y: pa.y2 });
      trailB.push({ x: pb.x2, y: pb.y2 });
    }
  }
  return { a, b, trailA, trailB };
}

export default function DoublePendulum({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const hatchId = `dp-hatch-${uid}`;
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
  const awake = useAwake('pendulum', active);

  const [running, setRunning] = useState(true);
  const [showTwin, setShowTwin] = useState(true);
  const twinRef = useRef(true);
  const variantRef = useRef(0);
  const simRef = useRef(seedInitialRun(0));
  const dragRef = useRef<{ bob: 1 | 2; lastX: number; lastY: number; lastT: number; vx: number; vy: number } | null>(null);
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);
  const lastReadoutRef = useRef(0);

  useEffect(() => { twinRef.current = showTwin; }, [showTwin]);
  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);

  const label = useCallback((es: string, en: string) => tx(bi(es, en), lang), [lang]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(20, Math.max(2.5, pxRef.current * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const uv = uvRef.current;
    const { a, b, trailA, trailB } = simRef.current;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle polar protractor etched around pivot
    ctx.save();
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.line;
    ctx.globalAlpha = uv ? 0.3 : 0.7;
    ctx.lineWidth = 0.2;
    ctx.setLineDash([0.8, 1.2]);
    ctx.beginPath();
    ctx.arc(CX, CY, ARM1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, ARM1 + ARM2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const drawTrail = (trail: TrailPoint[], color: string, width: number, maxAlpha: number) => {
      if (trail.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      const chunks = 6;
      const perChunk = Math.ceil(trail.length / chunks);
      for (let c = 0; c < chunks; c++) {
        const start = Math.max(0, c * perChunk - 1);
        const end = Math.min(trail.length - 1, (c + 1) * perChunk);
        if (end <= start) continue;
        const frac = (c + 1) / chunks;
        ctx.globalAlpha = maxAlpha * frac * frac;
        ctx.beginPath();
        ctx.moveTo(trail[start].x, trail[start].y);
        for (let i = start + 1; i <= end; i++) {
          ctx.lineTo(trail[i].x, trail[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    // Draw twin trail & ghost arms behind primary pendulum
    if (twinRef.current) {
      drawTrail(trailB, uv ? TINT.blueSoft : INK.blue, 0.42, uv ? 0.7 : 0.45);
      const pb = jointPositions(b, CX, CY, ARM1, ARM2);
      ctx.save();
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.blue;
      ctx.globalAlpha = uv ? 0.65 : 0.55;
      ctx.lineWidth = 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.lineTo(pb.x1, pb.y1);
      ctx.lineTo(pb.x2, pb.y2);
      ctx.stroke();

      ctx.fillStyle = uv ? INK.navy : TINT.selectedSoft;
      ctx.lineWidth = 0.28;
      ctx.beginPath();
      ctx.arc(pb.x1, pb.y1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pb.x2, pb.y2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Primary trail
    drawTrail(trailA, uv ? INK.lime : INK.navy, uv ? 0.56 : 0.48, uv ? 0.92 : 0.78);

    // Primary double-pendulum machined arms & weights
    const pa = jointPositions(a, CX, CY, ARM1, ARM2);

    // Cast subtle offset shadow of arms along LIGHT vector
    ctx.save();
    ctx.strokeStyle = INK.navy;
    ctx.globalAlpha = uv ? 0.28 : 0.12;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CX + 0.9, CY + 1.1);
    ctx.lineTo(pa.x1 + 0.9, pa.y1 + 1.1);
    ctx.lineTo(pa.x2 + 0.9, pa.y2 + 1.1);
    ctx.stroke();
    ctx.restore();

    // Machined double-bar upper arm
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(pa.x1, pa.y1);
    ctx.stroke();
    ctx.strokeStyle = uv ? INK.blue : PAPER;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(pa.x1, pa.y1);
    ctx.stroke();

    // Lower arm
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(pa.x1, pa.y1);
    ctx.lineTo(pa.x2, pa.y2);
    ctx.stroke();
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.paperSoft;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(pa.x1, pa.y1);
    ctx.lineTo(pa.x2, pa.y2);
    ctx.stroke();

    // Central bearing cap
    ctx.fillStyle = uv ? INK.navy : PAPER;
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(CX, CY, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.beginPath();
    ctx.arc(CX, CY, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Upper bob (navy/paper concentric weight)
    ctx.fillStyle = uv ? INK.blue : PAPER;
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    ctx.arc(pa.x1, pa.y1, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pa.x1, pa.y1, 1.35, 0, Math.PI * 2);
    ctx.fillStyle = uv ? PAPER : INK.navy;
    ctx.fill();

    // Lower bob — carries the single lime focal accent
    ctx.fillStyle = INK.lime;
    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.38;
    ctx.beginPath();
    ctx.arc(pa.x2, pa.y2, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK.navy;
    ctx.beginPath();
    ctx.arc(pa.x2, pa.y2, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Imperative mono readout update (throttled to ~10 Hz, zero React re-renders)
    const now = performance.now();
    if (readoutRef.current && now - lastReadoutRef.current > 90) {
      lastReadoutRef.current = now;
      const d1 = (((a.t1 * 180) / Math.PI) % 360 + 540) % 360 - 180;
      const sep = twinRef.current ? angularSeparationDeg(a, b) : 0;
      const text = twinRef.current
        ? `θ₁ ${d1 >= 0 ? '+' : '−'}${Math.abs(d1).toFixed(0).padStart(3, '0')}° · Δ ${sep.toFixed(1).padStart(5, ' ')}°`
        : `θ₁ ${d1 >= 0 ? '+' : '−'}${Math.abs(d1).toFixed(0).padStart(3, '0')}° · ω₂ ${a.w2.toFixed(1)}\u2009rad/s`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, []);

  useEffect(() => {
    draw();
  }, [draw, isUv, pxPerMm, showTwin]);

  useEffect(() => {
    if (!awake || reducedMotion || !running) return;
    let rafId = 0;
    let last = 0;
    let acc = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      if (!last) last = now;
      const elapsed = Math.min(0.04, (now - last) / 1000);
      last = now;

      if (!dragRef.current) {
        acc += elapsed * 1.05;
        const sim = simRef.current;
        let stepped = false;
        while (acc >= SUBSTEP) {
          sim.a = stepRK4(sim.a, SUBSTEP, DEFAULT_PARAMS);
          if (twinRef.current) {
            sim.b = stepRK4(sim.b, SUBSTEP, DEFAULT_PARAMS);
          }
          acc -= SUBSTEP;
          stepped = true;
        }
        if (stepped) {
          const pa = jointPositions(sim.a, CX, CY, ARM1, ARM2);
          sim.trailA.push({ x: pa.x2, y: pa.y2 });
          if (sim.trailA.length > TRAIL_MAX) sim.trailA.shift();
          if (twinRef.current) {
            const pb = jointPositions(sim.b, CX, CY, ARM1, ARM2);
            sim.trailB.push({ x: pb.x2, y: pb.y2 });
            if (sim.trailB.length > TRAIL_MAX) sim.trailB.shift();
          }
        }
      }

      // Pace redraws lightly when tiny in whole-table view, full 60 fps up close or under loupe
      const minInterval = pxRef.current < 1.2 ? 48 : 0;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        draw();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [awake, draw, reducedMotion, running]);

  const relaunch = () => {
    variantRef.current = (variantRef.current + 1) % 3;
    const base = initialPreset(variantRef.current);
    simRef.current = {
      a: { ...base },
      b: { ...base, t2: base.t2 + TWIN_OFFSET_RAD },
      trailA: [],
      trailB: [],
    };
    const pa = jointPositions(base, CX, CY, ARM1, ARM2);
    simRef.current.trailA.push({ x: pa.x2, y: pa.y2 });
    simRef.current.trailB.push({ x: pa.x2, y: pa.y2 });
    if (!reducedMotion) setRunning(true);
    draw();
  };

  const stepOnce = () => {
    const sim = simRef.current;
    for (let i = 0; i < 30; i++) {
      sim.a = stepRK4(sim.a, SUBSTEP, DEFAULT_PARAMS);
      if (twinRef.current) sim.b = stepRK4(sim.b, SUBSTEP, DEFAULT_PARAMS);
      if (i % 3 === 0) {
        const pa = jointPositions(sim.a, CX, CY, ARM1, ARM2);
        sim.trailA.push({ x: pa.x2, y: pa.y2 });
        if (sim.trailA.length > TRAIL_MAX) sim.trailA.shift();
        if (twinRef.current) {
          const pb = jointPositions(sim.b, CX, CY, ARM1, ARM2);
          sim.trailB.push({ x: pb.x2, y: pb.y2 });
          if (sim.trailB.length > TRAIL_MAX) sim.trailB.shift();
        }
      }
    }
    draw();
  };

  const toMm = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * W,
      y: ((e.clientY - box.top) / box.height) * H,
    };
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    const ptMm = toMm(e);
    if (ptMm.y > 95) return; // plinth area holds buttons
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = jointPositions(simRef.current.a, CX, CY, ARM1, ARM2);
    const d1 = Math.hypot(ptMm.x - pos.x1, ptMm.y - pos.y1);
    const d2 = Math.hypot(ptMm.x - pos.x2, ptMm.y - pos.y2);
    const bob: 1 | 2 = d1 < d2 && d1 < 14 ? 1 : 2;
    dragRef.current = { bob, lastX: ptMm.x, lastY: ptMm.y, lastT: e.timeStamp, vx: 0, vy: 0 };
    applyDrag(ptMm.x, ptMm.y, bob);
  };

  const applyDrag = (mx: number, my: number, bob: 1 | 2) => {
    const sim = simRef.current;
    if (bob === 1) {
      sim.a.t1 = Math.atan2(mx - CX, my - CY);
    } else {
      const pos = jointPositions(sim.a, CX, CY, ARM1, ARM2);
      const dist = Math.hypot(mx - CX, my - CY);
      if (dist > ARM1 + ARM2 * 0.92) {
        const ang = Math.atan2(mx - CX, my - CY);
        sim.a.t1 = ang;
        sim.a.t2 = ang;
      } else {
        sim.a.t2 = Math.atan2(mx - pos.x1, my - pos.y1);
      }
    }
    sim.a.w1 = 0;
    sim.a.w2 = 0;
    sim.b = { ...sim.a, t2: sim.a.t2 + TWIN_OFFSET_RAD };
    sim.trailA = [];
    sim.trailB = [];
    const pa = jointPositions(sim.a, CX, CY, ARM1, ARM2);
    sim.trailA.push({ x: pa.x2, y: pa.y2 });
    sim.trailB.push({ x: pa.x2, y: pa.y2 });
    draw();
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const ptMm = toMm(e);
    const now = e.timeStamp;
    const dt = Math.max(0.008, (now - drag.lastT) / 1000);
    drag.vx = (ptMm.x - drag.lastX) / dt;
    drag.vy = (ptMm.y - drag.lastY) / dt;
    drag.lastX = ptMm.x;
    drag.lastY = ptMm.y;
    drag.lastT = now;
    applyDrag(ptMm.x, ptMm.y, drag.bob);
  };

  const releaseDrag = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    const sim = simRef.current;
    // Convert tangential fling speed into initial angular impulse
    const tang = (drag.vx * Math.cos(sim.a.t2) - drag.vy * Math.sin(sim.a.t2)) * 0.045;
    if (Number.isFinite(tang)) {
      sim.a.w2 = Math.max(-10, Math.min(10, tang));
      sim.b = { ...sim.a, t2: sim.a.t2 + TWIN_OFFSET_RAD };
    }
    if (!reducedMotion) setRunning(true);
    draw();
  };

  const frameStroke = isUv ? TINT.blueSoft : INK.navy;
  const frameFill = isUv ? INK.navy : PAPER;
  const frameSoft = isUv ? '#12224d' : TINT.paperSoft;

  return (
    <div
      data-pendulum-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Architectural arched brass A-frame silhouette (transparent air outside and through side cutouts) */}
      <svg
        aria-hidden="true"
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        <defs>
          <pattern id={hatchId} width="3.5" height="1.1" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0.55" x2="3.5" y2="0.55" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />
          </pattern>
        </defs>

        {/* Outer open A-frame horseshoe arch */}
        <path
          d="M 13 96 C 6 70, 8 28, 28 11 C 36 4.5, 60 4.5, 68 11 C 88 28, 90 70, 83 96 L 77.5 96 C 84 70, 82 31, 64 16 C 56 9.8, 40 9.8, 32 16 C 14 31, 12 70, 18.5 96 Z"
          fill={frameFill}
          stroke={frameStroke}
          strokeWidth={0.32}
        />
        <path
          d="M 15.8 95 C 9.4 70, 11.2 30, 30 13.5 C 37 7.4, 59 7.4, 66 13.5 C 84.8 30, 86.6 70, 80.2 95"
          fill="none"
          stroke={isUv ? INK.blue : TINT.fieldLine}
          strokeWidth={0.22}
        />

        {/* Central rear bearing mast rising from plinth to pivot */}
        <path
          d="M 42.5 96 L 45.2 49 L 50.8 49 L 53.5 96 Z"
          fill={frameSoft}
          stroke={frameStroke}
          strokeWidth={0.28}
        />
        <line x1={48} y1={52} x2={48} y2={95} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} strokeDasharray="1.2 1.2" />

        {/* Decorative bolted bearing boss */}
        <circle cx={CX} cy={CY} r={5.4} fill={frameFill} stroke={frameStroke} strokeWidth={0.3} />
        <circle cx={CX} cy={CY} r={3.9} fill="none" stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} />

        {/* Crown medallion rivet */}
        <circle cx={48} cy={8.8} r={1.8} fill={frameSoft} stroke={frameStroke} strokeWidth={0.25} />
        <line x1={46.9} y1={8.8} x2={49.1} y2={8.8} stroke={frameStroke} strokeWidth={0.22} />

        {/* Stepped chamfered brass instrument plinth (y = 95..119.5) */}
        <path
          d="M 9 95 L 87 95 L 91 99 L 94 118.8 L 2 118.8 L 5 99 Z"
          fill={frameFill}
          stroke={frameStroke}
          strokeWidth={0.32}
        />
        <path
          d="M 9 95 L 87 95 L 89.5 98.5 L 6.5 98.5 Z"
          fill={`url(#${hatchId})`}
          stroke={frameStroke}
          strokeWidth={0.22}
        />
        {/* Corner plinth screws */}
        {[8.5, 87.5].map((sx) => (
          <g key={sx}>
            <circle cx={sx} cy={104.5} r={1.4} fill={frameSoft} stroke={frameStroke} strokeWidth={0.24} />
            <line x1={sx - 0.85} y1={104.5} x2={sx + 0.85} y2={104.5} stroke={frameStroke} strokeWidth={0.22} />
          </g>
        ))}

        {/* Engraved plinth title */}
        <text
          x={48}
          y={104.2}
          textAnchor="middle"
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(8.5)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.06em"
        >
          {tx({ es: 'PÉNDULO DOBLE · RK4', en: 'DOUBLE PENDULUM · RK4' }, lang)}
        </text>
      </svg>

      {/* Interactive pendulum simulation canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="pendulum-canvas"
        tabIndex={0}
        aria-label={label(
          'Péndulo doble. Arrastra una pesa para soltarla desde cualquier ángulo o pulsa Espacio para relanzar.',
          'Double pendulum. Drag either weight to release it from any angle or press Space to relaunch.',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releaseDrag}
        onPointerCancel={releaseDrag}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (reducedMotion) stepOnce();
            else relaunch();
          } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            const delta = e.key === 'ArrowRight' ? 0.25 : -0.25;
            simRef.current.a.t1 += delta;
            simRef.current.a.w1 = 0;
            simRef.current.a.w2 = 0;
            simRef.current.b = { ...simRef.current.a, t2: simRef.current.a.t2 + TWIN_OFFSET_RAD };
            simRef.current.trailA = [];
            simRef.current.trailB = [];
            draw();
          }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          cursor: 'grab',
          touchAction: 'none',
        }}
      />

      {/* Live mono readout strip recessed into plinth */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          left: 12 * MM,
          right: 12 * MM,
          top: 105.5 * MM,
          textAlign: 'center',
          fontFamily: FONT.code,
          fontSize: pt(6.5) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        θ₁ +136° · Δ 0.1°
      </output>

      {/* Physical plinth tabs */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 7 * MM,
          right: 7 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1.15fr 1fr',
          gap: 1.4 * MM,
        }}
      >
        <button
          type="button"
          className="pendulum-tab"
          aria-pressed={reducedMotion ? undefined : running}
          onClick={() => {
            if (!active) return;
            if (reducedMotion) stepOnce();
            else setRunning((v) => !v);
          }}
        >
          {reducedMotion ? label('Avanzar', 'Step') : running ? label('Pausa', 'Pause') : label('Soltar', 'Run')}
        </button>

        <button
          type="button"
          className="pendulum-tab"
          aria-pressed={showTwin}
          onClick={() => {
            setShowTwin((v) => {
              const next = !v;
              if (next) {
                simRef.current.b = { ...simRef.current.a, t2: simRef.current.a.t2 + TWIN_OFFSET_RAD };
                simRef.current.trailB = [];
              }
              return next;
            });
          }}
        >
          {label('Gemelo +0,1°', 'Twin +0.1°')}
        </button>

        <button type="button" className="pendulum-tab" onClick={relaunch}>
          {label('Lanzar', 'Drop')}
        </button>
      </div>
    </div>
  );
}
