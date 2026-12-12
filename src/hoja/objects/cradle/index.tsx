// Five-sphere Newton's cradle on an open trapezoidal tubular gantry (114 × 88 mm).
// Direct sphere dragging lifts adjacent spheres physically; plinth tabs launch
// 1, 2, 3, 4, or symmetric 1↔1 collisions with elastic wave flashes.

import '../kit/object-style.css';
import './cradle.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  BALL_COUNT,
  BALL_R,
  CORD_L,
  PIVOT_Y,
  ballCenter,
  cradleEnergy,
  createCradle,
  pivotX,
  pullSphere,
  stepCradle,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 114 mm
const H = meta.size.h; // 88 mm
const SUBSTEP = 1 / 360;

type PatternId = '1' | '2' | '3' | '4' | 'sym';
const PATTERNS: ReadonlyArray<{ id: PatternId; label: string }> = [
  { id: '1', label: '1' },
  { id: '2', label: '2' },
  { id: '3', label: '3' },
  { id: '4', label: '4' },
  { id: 'sym', label: '1↔1' },
];

export default function NewtonsCradle({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const hatchId = `nc-hatch-${uid}`;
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
  const awake = useAwake('cradle', active);

  const [pattern, setPattern] = useState<PatternId>('1');
  const [running, setRunning] = useState(true);
  const stateRef = useRef(createCradle('1'));
  const dragBallRef = useRef<number | null>(null);
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);
  const lastReadoutRef = useRef(0);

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
    const s = stateRef.current;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle swing arc guides behind spheres
    ctx.save();
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.line;
    ctx.globalAlpha = uv ? 0.28 : 0.7;
    ctx.lineWidth = 0.22;
    ctx.setLineDash([0.9, 1.1]);
    for (const endIdx of [0, BALL_COUNT - 1]) {
      const px = pivotX(endIdx);
      ctx.beginPath();
      if (endIdx === 0) {
        ctx.arc(px, PIVOT_Y, CORD_L, Math.PI * 0.5, Math.PI * 0.84);
      } else {
        ctx.arc(px, PIVOT_Y, CORD_L, Math.PI * 0.16, Math.PI * 0.5);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Find which sphere currently has highest speed for the single lime accent
    let fastestIdx = -1;
    let maxSpeed = 0.25;
    for (let i = 0; i < BALL_COUNT; i++) {
      const sp = Math.abs(s.omegas[i]) + Math.abs(s.angles[i]) * 2.2;
      if (sp > maxSpeed) {
        maxSpeed = sp;
        fastestIdx = i;
      }
    }

    // Impact acoustic shockwave flash between colliding spheres
    if (s.flashIntensity > 0.02) {
      const cA = ballCenter(s.flashPair, s.angles[s.flashPair]);
      const cB = ballCenter(s.flashPair + 1, s.angles[s.flashPair + 1]);
      const mx = (cA.x + cB.x) * 0.5;
      const my = (cA.y + cB.y) * 0.5;
      const expand = (1 - s.flashIntensity) * 9 + 1.8;
      ctx.save();
      ctx.strokeStyle = uv ? INK.lime : INK.blue;
      ctx.globalAlpha = s.flashIntensity * 0.85;
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.arc(mx, my, expand, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw bifilar suspension cords & machined steel spheres
    for (let i = 0; i < BALL_COUNT; i++) {
      const px = pivotX(i);
      const { x, y } = ballCenter(i, s.angles[i]);

      // Bifilar steel wires (slight V from front/back rail pins)
      ctx.save();
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.25;
      ctx.beginPath();
      ctx.moveTo(px - 1.1, PIVOT_Y);
      ctx.lineTo(x, y - BALL_R + 0.4);
      ctx.moveTo(px + 1.1, PIVOT_Y);
      ctx.lineTo(x, y - BALL_R + 0.4);
      ctx.stroke();

      // Top rail anchor pin
      ctx.fillStyle = uv ? PAPER : INK.navy;
      ctx.beginPath();
      ctx.arc(px, PIVOT_Y, 0.75, 0, Math.PI * 2);
      ctx.fill();

      // Cast floor shadow projected onto plinth top
      const floorDist = Math.max(0, 65 - y);
      const shRx = Math.max(1.8, BALL_R * (0.85 - floorDist * 0.012));
      ctx.fillStyle = INK.navy;
      ctx.globalAlpha = uv ? 0.24 : 0.1;
      ctx.beginPath();
      ctx.ellipse(x + floorDist * 0.18, 66.8, shRx, 1.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Turned steel sphere body (flat-ink technical shading: base + crescents + top-left glint)
      const isPeak = i === fastestIdx && dragBallRef.current === null;
      const isDragged = i === dragBallRef.current;

      ctx.beginPath();
      ctx.arc(x, y, BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = uv ? INK.navy : TINT.paperSoft;
      ctx.fill();

      // Clip interior shading arcs (top-left LIGHT)
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(x + 2.0, y + 2.2, BALL_R * 0.96, 0, Math.PI * 2);
      ctx.fillStyle = uv ? INK.blue : TINT.selectedSoft;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x + 3.2, y + 3.4, BALL_R * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = uv ? '#0a1638' : TINT.blueSoft;
      ctx.globalAlpha = uv ? 0.65 : 0.42;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Crisp specular pinpoint top-left
      ctx.beginPath();
      ctx.arc(x - 1.9, y - 2.0, 1.35, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();

      // Single lime status band/jewel on the active moving or grabbed sphere
      if (isDragged || isPeak) {
        ctx.beginPath();
        ctx.arc(x - 1.9, y - 2.0, 0.95, 0, Math.PI * 2);
        ctx.fillStyle = INK.lime;
        ctx.fill();
      }
      ctx.restore();

      // Sphere outline & top suspension eyelet
      ctx.beginPath();
      ctx.arc(x, y, BALL_R, 0, Math.PI * 2);
      ctx.strokeStyle = isDragged ? INK.blue : uv ? PAPER : INK.navy;
      ctx.lineWidth = isDragged ? 0.48 : 0.34;
      ctx.stroke();

      ctx.fillStyle = uv ? PAPER : INK.navy;
      ctx.beginPath();
      ctx.arc(x, y - BALL_R, 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const now = performance.now();
    if (readoutRef.current && now - lastReadoutRef.current > 90) {
      lastReadoutRef.current = now;
      const energy = cradleEnergy(s);
      const text = `E ${energy.toFixed(1).padStart(4, ' ')} · #${String(s.impacts).padStart(3, '0')}`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, []);

  useEffect(() => {
    draw();
  }, [draw, isUv, pxPerMm]);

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

      if (dragBallRef.current === null) {
        acc += elapsed;
        while (acc >= SUBSTEP) {
          stepCradle(stateRef.current, SUBSTEP, 0);
          acc -= SUBSTEP;
        }
      }

      const minInterval = pxRef.current < 1.2 ? 48 : 0;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        draw();
      }
      rafId = requestAmbientFrame(tick);
    };

    rafId = requestAmbientFrame(tick);
    return () => cancelAmbientFrame(rafId);
  }, [awake, draw, reducedMotion, running]);

  const launchPattern = (next: PatternId) => {
    setPattern(next);
    stateRef.current = createCradle(next);
    if (reducedMotion) {
      // Land on the outgoing swing so a launch shows the impact even without animation.
      for (let i = 0; i < 144; i++) stepCradle(stateRef.current, SUBSTEP, 0);
    } else {
      setRunning(true);
    }
    draw();
  };

  const stepOnce = () => {
    for (let i = 0; i < 45; i++) stepCradle(stateRef.current, SUBSTEP, 0);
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
    const p = toMm(e);
    if (p.y > 65) return;
    let closest = -1;
    let bestD = 12;
    for (let i = 0; i < BALL_COUNT; i++) {
      const c = ballCenter(i, stateRef.current.angles[i]);
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bestD) {
        bestD = d;
        closest = i;
      }
    }
    if (closest < 0) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    dragBallRef.current = closest;
    const ang = Math.atan2(p.x - pivotX(closest), Math.max(4, p.y - PIVOT_Y));
    pullSphere(stateRef.current, closest, ang);
    draw();
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const idx = dragBallRef.current;
    if (idx === null || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = toMm(e);
    const ang = Math.atan2(p.x - pivotX(idx), Math.max(4, p.y - PIVOT_Y));
    pullSphere(stateRef.current, idx, ang);
    draw();
  };

  const releaseDrag = () => {
    if (dragBallRef.current === null) return;
    dragBallRef.current = null;
    if (!reducedMotion) setRunning(true);
    draw();
  };

  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const fill = isUv ? INK.navy : PAPER;
  const soft = isUv ? '#12224d' : TINT.paperSoft;

  return (
    <div
      data-cradle-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Open trapezoidal tubular steel gantry frame (transparent air inside & outside) */}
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

        {/* Rear tubular rail giving crisp orthographic 3D depth */}
        <path
          d="M 14.5 66 L 23.5 5.5 L 90.5 5.5 L 99.5 66"
          fill="none"
          stroke={isUv ? INK.blue : TINT.fieldLine}
          strokeWidth={2.0}
          strokeLinejoin="round"
        />

        {/* Primary front tubular gantry arch */}
        <path
          d="M 9.5 66 L 19.5 9.5 L 94.5 9.5 L 104.5 66"
          fill="none"
          stroke={stroke}
          strokeWidth={3.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d="M 9.5 66 L 19.5 9.5 L 94.5 9.5 L 104.5 66"
          fill="none"
          stroke={fill}
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* Specular tubular highlight */}
        <path
          d="M 10 64 L 19.8 9.2 L 94.2 9.2"
          fill="none"
          stroke={isUv ? TINT.blueSoft : PAPER}
          strokeWidth={0.55}
          strokeLinejoin="round"
        />

        {/* Machined base leg sockets */}
        {[9.5, 104.5].map((lx) => (
          <rect key={lx} x={lx - 3.2} y={63.2} width={6.4} height={3.2} rx={0.6} fill={soft} stroke={stroke} strokeWidth={0.28} />
        ))}

        {/* Beveled instrument plinth (y = 66..87.5) */}
        <path
          d="M 3.5 66 L 110.5 66 L 113 70.2 L 113 87.2 L 1 87.2 L 1 70.2 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={0.32}
        />
        <path
          d="M 3.5 66 L 110.5 66 L 112.4 69.8 L 1.6 69.8 Z"
          fill={`url(#${hatchId})`}
          stroke={stroke}
          strokeWidth={0.22}
        />

        {/* Engraved plinth title */}
        <text
          x={6.5}
          y={75.4}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(8.2)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.05em"
        >
          {tx({ es: 'PÉNDULO DE NEWTON', en: 'NEWTON’S CRADLE' }, lang)}
        </text>
      </svg>

      {/* Interactive steel-sphere simulation canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="cradle-canvas"
        tabIndex={0}
        aria-label={label(
          'Péndulo de Newton con cinco bolas de acero. Arrastra una bola hacia fuera para soltarla o usa las teclas 1 a 5.',
          'Five-sphere Newton cradle. Drag any sphere outward and release, or press keys 1 to 5.',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releaseDrag}
        onPointerCancel={releaseDrag}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === '1') launchPattern('1');
          else if (e.key === '2') launchPattern('2');
          else if (e.key === '3') launchPattern('3');
          else if (e.key === '4') launchPattern('4');
          else if (e.key === '5') launchPattern('sym');
          else if (e.key === ' ' || e.key === 'Enter') {
            if (reducedMotion) stepOnce();
            else setRunning((v) => !v);
          } else return;
          e.preventDefault();
          e.stopPropagation();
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

      {/* Live mono readout top-right of plinth */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 6.5 * MM,
          top: 71.2 * MM,
          fontFamily: FONT.code,
          fontSize: pt(6.5) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        E 8.5 · #000
      </output>

      {/* Physical plinth launch buttons */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 5.5 * MM,
          right: 5.5 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr) 1.4fr',
          gap: 1.2 * MM,
        }}
      >
        {PATTERNS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="cradle-tab"
            aria-pressed={pattern === item.id}
            aria-label={
              item.id === 'sym'
                ? label('Lanzar una bola por cada lado', 'Launch one sphere from each side')
                : label(`Lanzar ${item.label}`, `Launch ${item.label}`)
            }
            onClick={() => launchPattern(item.id)}
          >
            {item.label}
          </button>
        ))}

        <button
          type="button"
          className="cradle-tab"
          aria-pressed={reducedMotion ? undefined : running}
          onClick={() => {
            if (!active) return;
            if (reducedMotion) stepOnce();
            else setRunning((v) => !v);
          }}
        >
          {reducedMotion ? label('Paso', 'Step') : running ? label('Pausa', 'Pause') : label('Seguir', 'Run')}
        </button>
      </div>
    </div>
  );
}
