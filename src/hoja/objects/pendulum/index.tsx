import '../kit/object-style.css';
import '../kit/blueprint.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { INK, MM, PAPER, TINT } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  DEFAULT_PARAMS,
  mechanicalEnergy,
  initialPreset,
  jointPositions,
  stepRK4,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';
import { useLazyRef } from '../kit/useLazyRef';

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
  const trail: TrailPoint[] = [];
  // Seed a real trace so it is readable before the first release.
  for (let i = 0; i <= 300; i++) {
    a = stepRK4(a, SUBSTEP, DEFAULT_PARAMS);
    if (i % 3 === 0) {
      const { x2, y2 } = jointPositions(a, CX, CY, ARM1, ARM2);
      trail.push({ x: x2, y: y2 });
    }
  }
  return { a, trail };
}

export default function DoublePendulum({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);
  const energyRef = useRef<SVGRectElement>(null);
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

  const [running, setRunning] = useState(false);
  const [showTrail, setShowTrail] = useState(true);
  const trailRef = useRef(true);
  const variantRef = useRef(0);
  const simRef = useLazyRef(() => seedInitialRun(0));
  const dragRef = useRef<{ bob: 1 | 2; lastX: number; lastY: number; lastT: number; vx: number; vy: number } | null>(null);
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);

  useEffect(() => { trailRef.current = showTrail; }, [showTrail]);
  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);

  const label = useCallback((es: string, en: string) => tx(bi(es, en), lang), [lang]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxRef.current * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const uv = uvRef.current;
    const { a, trail } = simRef.current;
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

    if (trailRef.current) drawTrail(trail, uv ? TINT.blueSoft : INK.blue, 0.64, 0.94);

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

    const { kinetic, potential } = mechanicalEnergy(a);
    const total = kinetic + potential;
    energyRef.current?.setAttribute('width', String(total > 0 ? 82 * kinetic / total : 0));
    if (readoutRef.current) {
      const text = `E = ${total.toFixed(2)} J`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, [simRef]);

  useEffect(() => {
    draw();
  }, [draw, isUv, pxPerMm, showTrail]);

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
          acc -= SUBSTEP;
          stepped = true;
        }
        if (stepped) {
          const pa = jointPositions(sim.a, CX, CY, ARM1, ARM2);
          sim.trail.push({ x: pa.x2, y: pa.y2 });
          if (sim.trail.length > TRAIL_MAX) sim.trail.shift();
        }
      }

      // Pace redraws lightly when tiny in whole-table view, full 60 fps up close or under loupe
      const minInterval = pxRef.current < 1.2 ? 48 : 0;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        draw();
      }
      rafId = requestAmbientFrame(tick);
    };

    rafId = requestAmbientFrame(tick);
    return () => cancelAmbientFrame(rafId);
  }, [awake, draw, reducedMotion, running, simRef]);

  const relaunch = () => {
    variantRef.current = (variantRef.current + 1) % 3;
    const base = initialPreset(variantRef.current);
    simRef.current = { a: base, trail: [] };
    if (!reducedMotion) setRunning(true);
    draw();
  };

  const stepOnce = () => {
    const sim = simRef.current;
    for (let i = 0; i < 30; i++) {
      sim.a = stepRK4(sim.a, SUBSTEP, DEFAULT_PARAMS);
      if (i % 3 === 0) {
        const pa = jointPositions(sim.a, CX, CY, ARM1, ARM2);
        sim.trail.push({ x: pa.x2, y: pa.y2 });
        if (sim.trail.length > TRAIL_MAX) sim.trail.shift();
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
    sim.trail = [];
    const pa = jointPositions(sim.a, CX, CY, ARM1, ARM2);
    sim.trail.push({ x: pa.x2, y: pa.y2 });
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

  const releaseDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    const sim = simRef.current;
    if (event.type === 'pointerup') {
      // Apply the tangential impulse to the weight that was actually moved.
      const angle = drag.bob === 1 ? sim.a.t1 : sim.a.t2;
      const tangential = (drag.vx * Math.cos(angle) - drag.vy * Math.sin(angle)) * 0.032;
      const velocity = Math.max(-6, Math.min(6, tangential));
      if (drag.bob === 1) sim.a.w1 = velocity;
      else sim.a.w2 = velocity;
      if (!reducedMotion) setRunning(true);
    }
    draw();
  };

  return (
    <div className="hoja-blueprint" data-uv={isUv || undefined}>
      <svg className="bp-grid" width="100%" height="100%" viewBox="0 0 96 120">
        <text x="5" y="7.5" className="bp-title">{label('Péndulo doble', 'Double pendulum')}</text>
        <rect x="4" y="10" width="88" height="82" fill="none" stroke="var(--bp-ink)" strokeWidth=".32" />
        <path d="M 48 10 V 92 M 4 49 H 92" stroke="var(--bp-grid)" strokeWidth=".48" strokeDasharray="1 1" />
        <path d="M 47 11 H 49 V 49 H 47 Z" fill="var(--bp-paper)" stroke="var(--bp-ink)" strokeWidth=".26" />
        <circle cx={CX} cy={CY} r="4.5" fill="var(--bp-paper)" stroke="var(--bp-ink)" strokeWidth=".32" />
        <rect x="7" y="100.7" width="82" height="4.2" fill="var(--bp-grid)" stroke="var(--bp-ink)" strokeWidth=".22" />
        <rect ref={energyRef} x="7" y="100.7" width="0" height="4.2" fill="var(--bp-blue)" />
        <text x="7" y="98.8">{label('Cinética', 'Kinetic')}</text>
        <text x="89" y="98.8" textAnchor="end">{label('Potencial', 'Potential')}</text>
      </svg>

      {/* Interactive pendulum simulation canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag

        tabIndex={0}
        aria-label={label(
          'Péndulo doble. Arrastra una pesa para soltarla desde cualquier ángulo o pulsa Espacio para relanzar.',
          'Double pendulum. Drag either weight to release it from any angle or press Space to relaunch.',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releaseDrag}
        onLostPointerCapture={releaseDrag}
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
            simRef.current.trail = [];
            draw();
          }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          cursor: 'grab',
          clipPath: 'inset(0 0 22% 0)',
          touchAction: 'none',
        }}
      />

      <output ref={readoutRef} aria-live="off" style={{
        position: 'absolute', top: 95.8 * MM, left: 35 * MM, right: 35 * MM,
        textAlign: 'center', pointerEvents: 'none', fontVariantNumeric: 'tabular-nums',
      }} />

      <div className="bp-controls" data-nodrag>
        <div className="bp-row">
          <button type="button" disabled={!active} aria-pressed={reducedMotion ? undefined : running}
            onClick={reducedMotion ? stepOnce : () => setRunning(!running)}>
            {reducedMotion ? label('Avanzar', 'Step') : running ? label('Pausa', 'Pause') : label('Soltar', 'Run')}
          </button>
          <button type="button" disabled={!active} aria-pressed={showTrail} onClick={() => setShowTrail(!showTrail)}>
            {label('Huella', 'Trace')}
          </button>
          <button type="button" disabled={!active} onClick={relaunch}>{label('Relanzar', 'Drop again')}</button>
        </div>
      </div>
    </div>
  );
}
