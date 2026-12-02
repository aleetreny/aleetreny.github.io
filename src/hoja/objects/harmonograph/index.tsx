// Victorian coupled-pendulum harmonograph (118 × 106 mm, real scale).
// Sculpted silhouette: circular paper drafting platter on left, twin protruding
// brass gimbal turrets & articulating ink-stylus arms on right, bottom control apron.
// Uses an offscreen incremental ink layer so drawing costs <0.1 ms/frame and halts at 0 ms once damped.

import '../kit/object-style.css';
import './harmonograph.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  HARMONOGRAPH_PRESETS,
  MAX_DRAW_SECONDS,
  evaluateHarmonograph,
  type IntervalId,
} from './model';

const W = meta.size.w; // 118 mm
const H = meta.size.h; // 106 mm
const CX = 44;
const CY = 43;
const PLATTER_R = 39;
const PAPER_R = 34.5;
const DRAW_R = 30.5;
const TURRET_A = { x: 102, y: 20 };
const TURRET_B = { x: 106, y: 63 };
const SAMPLE_DT = 0.014;
const INTERVAL_ORDER: readonly IntervalId[] = ['fifth', 'octave', 'fourth', 'third'];

export default function Harmonograph({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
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

  const [intervalId, setIntervalId] = useState<IntervalId>('fifth');
  const [drawing, setDrawing] = useState(false);

  // Start with a rich pre-drawn engraving (0..18 s) so frame 0 looks museum-ready,
  // and settles quietly at 0 CPU on the overview table until the visitor interacts!
  const simRef = useRef({
    t: 18,
    drawnUntil: -1,
    phaseX: 0,
    phaseY: 0,
    scale: 0,
    uv: false,
    presetId: 'fifth' as IntervalId,
    dragging: false,
    dragX: 0,
    dragY: 0,
  });

  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);
  const presetRef = useRef(HARMONOGRAPH_PRESETS.fifth);

  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);
  useEffect(() => { presetRef.current = HARMONOGRAPH_PRESETS[intervalId]; }, [intervalId]);

  const label = useCallback((es: string, en: string) => tx(bi(es, en), lang), [lang]);

  const ensureInkCanvas = useCallback((targetW: number, targetH: number) => {
    if (!inkRef.current) {
      inkRef.current = document.createElement('canvas');
    }
    const ink = inkRef.current;
    if (ink.width !== targetW || ink.height !== targetH) {
      ink.width = targetW;
      ink.height = targetH;
      return true; // resized -> needs replay
    }
    return false;
  }, []);

  const strokeSegmentRange = useCallback((ctx: CanvasRenderingContext2D, fromT: number, toT: number, uv: boolean) => {
    const preset = presetRef.current;
    const sim = simRef.current;
    const startT = Math.max(0, fromT);
    const endT = Math.min(MAX_DRAW_SECONDS, toT);
    if (endT <= startT) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, PAPER_R - 0.6, 0, Math.PI * 2);
    ctx.clip();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.24;

    let t = startT;
    let prev = evaluateHarmonograph(preset, t, DRAW_R, sim.phaseX, sim.phaseY);
    while (t < endT) {
      const nextT = Math.min(endT, t + SAMPLE_DT);
      const cur = evaluateHarmonograph(preset, nextT, DRAW_R, sim.phaseX, sim.phaseY);
      const frac = nextT / MAX_DRAW_SECONDS;
      ctx.strokeStyle = uv
        ? frac < 0.45 ? TINT.blueSoft : INK.lime
        : frac < 0.55 ? INK.navy : INK.blue;
      ctx.globalAlpha = uv ? 0.72 : 0.68;
      ctx.beginPath();
      ctx.moveTo(CX + prev.x, CY + prev.y);
      ctx.lineTo(CX + cur.x, CY + cur.y);
      ctx.stroke();
      prev = cur;
      t = nextT;
    }
    ctx.restore();
  }, []);

  const render = useCallback(() => {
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
    const sim = simRef.current;
    const preset = presetRef.current;
    const resized = ensureInkCanvas(targetW, targetH);
    const ink = inkRef.current!;
    const inkCtx = ink.getContext('2d')!;

    // Rebuild ink buffer if resized, UV toggled, preset changed, or reset
    const needsRebuild = resized || sim.drawnUntil < 0 || sim.uv !== uv || sim.presetId !== preset.id || sim.scale !== scale;
    if (needsRebuild) {
      inkCtx.setTransform(scale, 0, 0, scale, 0, 0);
      inkCtx.clearRect(0, 0, W, H);
      strokeSegmentRange(inkCtx, 0, sim.t, uv);
      sim.drawnUntil = sim.t;
      sim.uv = uv;
      sim.presetId = preset.id;
      sim.scale = scale;
    } else if (sim.t > sim.drawnUntil) {
      inkCtx.setTransform(scale, 0, 0, scale, 0, 0);
      strokeSegmentRange(inkCtx, sim.drawnUntil, sim.t, uv);
      sim.drawnUntil = sim.t;
    }

    // Composite ink buffer + live articulated mechanical brass arms & pen stylus
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(ink, 0, 0);

    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const penPos = sim.dragging
      ? { x: sim.dragX, y: sim.dragY }
      : evaluateHarmonograph(preset, sim.t, DRAW_R, sim.phaseX, sim.phaseY);
    const penX = CX + penPos.x;
    const penY = CY + penPos.y;

    // Slight gimbal arm rocking motion synced to the pen position
    const gibAx = TURRET_A.x + penPos.x * 0.08;
    const gibAy = TURRET_A.y + penPos.y * 0.08;
    const gibBx = TURRET_B.x + penPos.y * 0.08;
    const gibBy = TURRET_B.y - penPos.x * 0.08;

    // Cast subtle arm shadows onto paper
    ctx.save();
    ctx.strokeStyle = INK.navy;
    ctx.globalAlpha = uv ? 0.28 : 0.12;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gibAx + 0.9, gibAy + 1.1);
    ctx.lineTo(penX + 0.9, penY + 1.1);
    ctx.lineTo(gibBx + 0.9, gibBy + 1.1);
    ctx.stroke();
    ctx.restore();

    // Articulated tubular draw-rods from both gimbal turrets meeting at the stylus carriage
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gibAx, gibAy);
    ctx.lineTo(penX, penY);
    ctx.lineTo(gibBx, gibBy);
    ctx.stroke();

    ctx.strokeStyle = uv ? INK.blue : PAPER;
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(gibAx, gibAy);
    ctx.lineTo(penX, penY);
    ctx.lineTo(gibBx, gibBy);
    ctx.stroke();

    // Gimbal bearing caps on both turrets
    for (const [gx, gy] of [[gibAx, gibAy], [gibBx, gibBy]]) {
      ctx.fillStyle = uv ? INK.navy : PAPER;
      ctx.strokeStyle = uv ? PAPER : INK.navy;
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      ctx.arc(gx, gy, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.beginPath();
      ctx.arc(gx, gy, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stylus ink nib carriage (carries single lime focal dot!)
    ctx.fillStyle = uv ? INK.navy : PAPER;
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.34;
    ctx.beginPath();
    ctx.arc(penX, penY, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK.lime;
    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.24;
    ctx.beginPath();
    ctx.arc(penX, penY, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (readoutRef.current) {
      const pct = Math.min(100, Math.round((sim.t / MAX_DRAW_SECONDS) * 100));
      const text = `${preset.ratioLabel} · ${sim.t.toFixed(1)}\u2009s · ${pct}%`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, [ensureInkCanvas, strokeSegmentRange]);

  useEffect(() => {
    render();
  }, [render, isUv, pxPerMm, intervalId]);

  useEffect(() => {
    if (!active || reducedMotion || !drawing) return;
    let rafId = 0;
    let last = 0;

    const tick = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const sim = simRef.current;
      if (!sim.dragging) {
        sim.t = Math.min(MAX_DRAW_SECONDS, sim.t + dt * 2.2);
      }
      render();
      if (sim.t >= MAX_DRAW_SECONDS) {
        setDrawing(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, drawing, reducedMotion, render]);

  const startFresh = (nextId: IntervalId, phaseX = simRef.current.phaseX, phaseY = simRef.current.phaseY) => {
    setIntervalId(nextId);
    presetRef.current = HARMONOGRAPH_PRESETS[nextId];
    simRef.current.phaseX = phaseX;
    simRef.current.phaseY = phaseY;
    simRef.current.drawnUntil = -1;
    if (reducedMotion) {
      simRef.current.t = MAX_DRAW_SECONDS;
      setDrawing(false);
    } else {
      simRef.current.t = 0.05;
      setDrawing(true);
    }
    render();
  };

  const toPlatter = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W - CX;
    const y = ((e.clientY - box.top) / box.height) * H - CY;
    return { x, y };
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    const ptLocal = toPlatter(e);
    if (Math.hypot(ptLocal.x, ptLocal.y) > PAPER_R) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = Math.hypot(ptLocal.x, ptLocal.y);
    const clampR = r > DRAW_R ? DRAW_R / r : 1;
    simRef.current.dragging = true;
    simRef.current.dragX = ptLocal.x * clampR;
    simRef.current.dragY = ptLocal.y * clampR;
    render();
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragging || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const ptLocal = toPlatter(e);
    const r = Math.hypot(ptLocal.x, ptLocal.y);
    const clampR = r > DRAW_R ? DRAW_R / r : 1;
    simRef.current.dragX = ptLocal.x * clampR;
    simRef.current.dragY = ptLocal.y * clampR;
    render();
  };

  const releaseStylus = () => {
    if (!simRef.current.dragging) return;
    simRef.current.dragging = false;
    // Map release point into fresh starting phases for both pendulums
    const phaseX = Math.atan2(simRef.current.dragX, DRAW_R * 0.65) * 1.4;
    const phaseY = Math.atan2(simRef.current.dragY, DRAW_R * 0.65) * 1.4;
    startFresh(intervalId, phaseX, phaseY);
  };

  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const fill = isUv ? INK.navy : PAPER;
  const soft = isUv ? '#12224d' : TINT.paperSoft;

  return (
    <div
      data-harmonograph-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Sculpted Victorian harmonograph deck: circular platter + twin gimbal turrets + control apron */}
      <svg
        aria-hidden="true"
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        {/* Tapered brass bridge arms connecting main platter deck to twin gimbal turrets */}
        <path
          d={`M ${CX + 26} ${CY - 22} L ${TURRET_A.x - 4} ${TURRET_A.y - 7} L ${TURRET_A.x + 4} ${TURRET_A.y + 7} L ${CX + 32} ${CY - 5} Z`}
          fill={soft}
          stroke={stroke}
          strokeWidth={0.3}
        />
        <path
          d={`M ${CX + 32} ${CY + 8} L ${TURRET_B.x + 4} ${TURRET_B.y - 7} L ${TURRET_B.x - 5} ${TURRET_B.y + 8} L ${CX + 24} ${CY + 28} Z`}
          fill={soft}
          stroke={stroke}
          strokeWidth={0.3}
        />

        {/* Twin circular brass pendulum gimbal housings */}
        {[TURRET_A, TURRET_B].map((t, idx) => (
          <g key={idx}>
            <circle cx={t.x} cy={t.y} r={10.5} fill={fill} stroke={stroke} strokeWidth={0.32} />
            <circle cx={t.x} cy={t.y} r={7.2} fill={soft} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.24} />
            <text
              x={t.x}
              y={t.y + 9.3}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(5.3)}
              fill={isUv ? TINT.blueSoft : TINT.muted}
            >
              {idx === 0 ? 'X' : 'Y'}
            </text>
          </g>
        ))}

        {/* Main circular platter brass chassis & paper drafting disc */}
        <circle cx={CX} cy={CY} r={PLATTER_R} fill={fill} stroke={stroke} strokeWidth={0.34} />
        <circle cx={CX} cy={CY} r={PAPER_R} fill={isUv ? '#0b1636' : PAPER} stroke={stroke} strokeWidth={0.28} />
        {/* Corner paper brass clips at 45° diagonals */}
        {[45, 135, 225, 315].map((deg) => {
          const a = (deg * Math.PI) / 180;
          const rx = CX + Math.cos(a) * (PAPER_R + 1.8);
          const ry = CY + Math.sin(a) * (PAPER_R + 1.8);
          return (
            <circle key={deg} cx={rx} cy={ry} r={1.3} fill={soft} stroke={stroke} strokeWidth={0.22} />
          );
        })}
        {/* Faint concentric drafting guides on paper */}
        <circle cx={CX} cy={CY} r={DRAW_R} fill="none" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.18} strokeDasharray="1.2 1.2" />
        <line x1={CX - PAPER_R + 2} y1={CY} x2={CX + PAPER_R - 2} y2={CY} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.18} />
        <line x1={CX} y1={CY - PAPER_R + 2} x2={CX} y2={CY + PAPER_R - 2} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.18} />

        {/* Lower control apron */}
        <path
          d="M 8 84 L 110 84 L 114 88.5 L 114 105.2 L 4 105.2 L 4 88.5 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={0.32}
        />
        <text
          x={9}
          y={91}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(7.8)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.05em"
        >
          {tx({ es: 'ARMONÓGRAFO', en: 'HARMONOGRAPH' }, lang)}
        </text>
      </svg>

      {/* Interactive ink + articulated linkage canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="harmonograph-canvas"
        tabIndex={0}
        aria-label={label(
          'Armonógrafo. Arrastra la plumilla dentro del disco de papel y suéltala para trazar un nuevo grabado.',
          'Harmonograph. Drag the pen stylus across the paper platter and release to start a fresh engraving.',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releaseStylus}
        onPointerCancel={releaseStylus}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === ' ' || e.key === 'Enter') {
            startFresh(intervalId, simRef.current.phaseX + 0.55, simRef.current.phaseY + 0.35);
          } else if (e.key === 'ArrowRight') {
            const idx = (INTERVAL_ORDER.indexOf(intervalId) + 1) % INTERVAL_ORDER.length;
            startFresh(INTERVAL_ORDER[idx]);
          } else if (e.key === 'ArrowLeft') {
            const idx = (INTERVAL_ORDER.indexOf(intervalId) - 1 + INTERVAL_ORDER.length) % INTERVAL_ORDER.length;
            startFresh(INTERVAL_ORDER[idx]);
          } else return;
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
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
          right: 9 * MM,
          top: 86.8 * MM,
          fontFamily: FONT.code,
          fontSize: pt(6.2) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        3:2 · 18.0{'\u2009'}s · 56%
      </output>

      {/* Musical ratio tabs + Fresh engraving button */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 6.5 * MM,
          right: 6.5 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr 1fr 1.05fr',
          gap: 1.1 * MM,
        }}
      >
        {INTERVAL_ORDER.map((id) => {
          const p = HARMONOGRAPH_PRESETS[id];
          return (
            <button
              key={id}
              type="button"
              className="harmonograph-tab"
              aria-pressed={intervalId === id}
              onClick={() => startFresh(id, 0, 0)}
            >
              {lang === 'es' ? p.nameEs : p.nameEn}
            </button>
          );
        })}

        <button
          type="button"
          className="harmonograph-tab"
          onClick={() => startFresh(intervalId, simRef.current.phaseX + 0.65, simRef.current.phaseY + 0.42)}
        >
          {label('Trazar', 'Draw')}
        </button>
      </div>
    </div>
  );
}
