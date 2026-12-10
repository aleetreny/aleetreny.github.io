// SONDA-06 — Original handheld orbital telemetry console (74 × 120 mm, real size).
//
// Original asymmetric chamfered architectural chassis in the sheet's three inks:
// white upper LCD housing, navy recessed lower control deck, circular polar
// vector thrust pad, vertical lozenge impulse/pause switches, and a lime LCD
// running a Newtonian gravity probe game. Controls: pointer (pad or LCD) and
// arrow keys when focused. Pauses whenever `active` is false.

import '../kit/object-style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tx, type Lang } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import {
  LCD_H,
  LCD_W,
  applyRetroBrake,
  createGameState,
  predictArc,
  stepGame,
  type GameState,
  type SteerInput,
} from './engine';

const W = 74;
const H = 120;
const LCD_X = 6;
const LCD_Y = 14;
const PAD_CX = 23;
const PAD_CY = 96.5;
const PAD_R = 14;

const LCD_PRINT_MM = pt(7.5);

function drawLcd(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  thrust: SteerInput,
  bestSec: number,
  lang: Lang,
  isUv: boolean,
  reducedMotion: boolean,
) {
  const running = state.status === 'playing';
  const activeBg = running || isUv ? INK.lime : TINT.paperSoft;

  ctx.fillStyle = activeBg;
  ctx.fillRect(0, 0, LCD_W, LCD_H);

  // Subtle LCD dot-matrix grid hairlines.
  ctx.strokeStyle = INK.navy;
  ctx.globalAlpha = 0.065;
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  for (let x = 4; x < LCD_W; x += 4) {
    ctx.moveTo(x, 6.2);
    ctx.lineTo(x, LCD_H);
  }
  for (let y = 10; y < LCD_H; y += 4) {
    ctx.moveTo(0, y);
    ctx.lineTo(LCD_W, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // ---- Top LCD telemetry bar (0..6.2 mm) ----
  ctx.fillStyle = INK.navy;
  ctx.fillRect(0, 0, LCD_W, 6.2);

  ctx.font = `600 ${LCD_PRINT_MM}px ${FONT.code}`;
  ctx.fillStyle = TINT.blueSoft;
  ctx.textAlign = 'left';
  ctx.fillText(`T ${state.elapsed.toFixed(1)}s`, 1.8, 4.2);

  // Fuel bar in centre.
  const barX = 19.5;
  const barW = 21;
  ctx.strokeStyle = TINT.blueSoft;
  ctx.lineWidth = 0.3;
  ctx.strokeRect(barX, 1.8, barW, 2.6);
  ctx.fillStyle = state.probe.fuel < 0.22 ? PAPER : TINT.blueSoft;
  ctx.fillRect(barX + 0.4, 2.2, Math.max(0, (barW - 0.8) * state.probe.fuel), 1.8);

  // Best time on right.
  ctx.textAlign = 'right';
  ctx.fillStyle = TINT.blueSoft;
  ctx.fillText(`HI ${bestSec.toFixed(1)}`, LCD_W - 1.8, 4.2);

  // ---- Drifting gravity wells ----
  for (const m of state.masses) {
    // Two concentric equipotential rings.
    ctx.save();
    ctx.setLineDash([1.1, 1.1]);
    ctx.strokeStyle = INK.navy;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * 2.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * 3.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Solid navy gravity core with subtle eccentric highlight ring.
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fillStyle = INK.navy;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(m.x - m.r * 0.22, m.y - m.r * 0.22, m.r * 0.35, 0, Math.PI * 2);
    ctx.strokeStyle = TINT.blueSoft;
    ctx.lineWidth = 0.22;
    ctx.stroke();
  }

  // ---- Orbital sample capsules ----
  for (const pod of state.pods) {
    ctx.save();
    ctx.translate(pod.x, pod.y);
    if (!reducedMotion) ctx.rotate(pod.phase);
    const s = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s, 0);
    ctx.closePath();
    ctx.fillStyle = INK.blue;
    ctx.fill();
    ctx.strokeStyle = INK.blue;
    ctx.lineWidth = 0.38;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.55, 0, Math.PI * 2);
    ctx.fillStyle = TINT.blueSoft;
    ctx.fill();
    ctx.restore();
  }

  // ---- Ballistic gravity-bent lookahead arc ----
  const arc = predictArc(state.probe, state.masses, 16, 0.045);
  if (arc.length > 1) {
    ctx.save();
    ctx.setLineDash([0.9, 1.1]);
    ctx.strokeStyle = INK.blue;
    ctx.lineWidth = 0.32;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(state.probe.x, state.probe.y);
    for (const [ax, ay] of arc) ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.restore();
  }

  // ---- Probe history trail ----
  const trail = state.probe.trail;
  if (trail.length > 1) {
    ctx.beginPath();
    ctx.moveTo(trail[0][0], trail[0][1]);
    for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i][0], trail[i][1]);
    ctx.strokeStyle = INK.blue;
    ctx.lineWidth = 0.45;
    ctx.globalAlpha = 0.65;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ---- Probe body + live thruster plume ----
  const p = state.probe;
  const thrustMag = Math.hypot(thrust.tx, thrust.ty);
  if (running && p.fuel > 0 && thrustMag > 0.05) {
    const tAng = Math.atan2(-thrust.ty, -thrust.tx);
    const plume = 2.6 + thrustMag * 2.8;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(tAng);
    ctx.beginPath();
    ctx.moveTo(1.2, -0.9);
    ctx.lineTo(1.2 + plume, 0);
    ctx.lineTo(1.2, 0.9);
    ctx.closePath();
    ctx.fillStyle = INK.blue;
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.heading);
  ctx.beginPath();
  ctx.moveTo(2.7, 0);
  ctx.lineTo(-1.9, -1.65);
  ctx.lineTo(-1.1, 0);
  ctx.lineTo(-1.9, 1.65);
  ctx.closePath();
  ctx.fillStyle = INK.navy;
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 0.22;
  ctx.stroke();
  ctx.restore();

  // ---- Overlay banner when idle, paused, or game over ----
  if (state.status !== 'playing') {
    const boxW = 46;
    const boxH = state.status === 'over' ? 21 : 17;
    const bx = (LCD_W - boxW) / 2;
    const by = (LCD_H - boxH) / 2 + 2.5;
    ctx.fillStyle = INK.navy;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = TINT.blueSoft;
    ctx.lineWidth = 0.35;
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

    ctx.textAlign = 'center';
    ctx.fillStyle = TINT.blueSoft;
    ctx.font = `600 ${pt(8)}px ${FONT.display}`;
    if (state.status === 'idle') {
      ctx.fillText('SONDA-06 · GRAVITÓN', LCD_W / 2, by + 6.8);
      ctx.font = `400 ${LCD_PRINT_MM}px ${FONT.code}`;
      ctx.fillStyle = PAPER;
      ctx.fillText(tx({ es: 'PULSA START O ESPACIO', en: 'PRESS START OR SPACE' }, lang), LCD_W / 2, by + 12.6);
    } else if (state.status === 'paused') {
      ctx.fillText(tx({ es: 'PAUSA', en: 'PAUSED' }, lang), LCD_W / 2, by + 7.2);
      ctx.font = `400 ${LCD_PRINT_MM}px ${FONT.code}`;
      ctx.fillStyle = PAPER;
      ctx.fillText(tx({ es: 'PULSA PARA SEGUIR', en: 'PRESS TO RESUME' }, lang), LCD_W / 2, by + 12.8);
    } else {
      ctx.fillText(
        state.reason === 'impact'
          ? tx({ es: 'IMPACTO ORBITAL', en: 'ORBITAL IMPACT' }, lang)
          : tx({ es: 'SEÑAL PERDIDA', en: 'SIGNAL LOST' }, lang),
        LCD_W / 2,
        by + 6.2,
      );
      ctx.font = `600 ${LCD_PRINT_MM}px ${FONT.code}`;
      ctx.fillStyle = PAPER;
      ctx.fillText(`${state.elapsed.toFixed(1)}s · ${state.samples} ◆`, LCD_W / 2, by + 12.2);
      ctx.font = `400 ${LCD_PRINT_MM}px ${FONT.code}`;
      ctx.fillStyle = TINT.blueSoft;
      ctx.fillText(tx({ es: 'START PARA REINTENTAR', en: 'START TO LAUNCH AGAIN' }, lang), LCD_W / 2, by + 17.5);
    }
  }
}

export default function Arcade({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback(
    (onChange: () => void) => table.on('light', onChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const isUv = light === 'uv';

  const [status, setStatus] = useState<GameState['status']>('idle');
  const [bestSec, setBestSec] = useState(0);
  const [padVec, setPadVec] = useState<SteerInput>({ tx: 0, ty: 0 });
  const [brakeFlash, setBrakeFlash] = useState(false);

  const gameRef = useRef<GameState>(createGameState(2026, 'idle'));
  const keysRef = useRef(new Set<string>());
  const pointerVecRef = useRef<SteerInput>({ tx: 0, ty: 0 });
  const bestRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const runCountRef = useRef(0);
  const brakeTimer = useRef<number | undefined>(undefined);
  const stopSteering = useRef<(() => void) | undefined>(undefined);

  const readInput = useCallback((): SteerInput => {
    let txVal = pointerVecRef.current.tx;
    let tyVal = pointerVecRef.current.ty;
    const keys = keysRef.current;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) txVal -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) txVal += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) tyVal -= 1;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) tyVal += 1;
    return { tx: Math.max(-1, Math.min(1, txVal)), ty: Math.max(-1, Math.min(1, tyVal)) };
  }, []);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(Math.max(4, pxPerMm * dpr), 2400 / Math.max(LCD_W, LCD_H));
    const pxW = Math.max(1, Math.round(LCD_W * scale));
    const pxH = Math.max(1, Math.round(LCD_H * scale));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    canvas.dataset.exhibitCanvasFont = String(LCD_PRINT_MM * pxW / LCD_W);
    ctx.setTransform(pxW / LCD_W, 0, 0, pxH / LCD_H, 0, 0);
    drawLcd(ctx, gameRef.current, readInput(), bestRef.current, lang, isUv, reducedMotion);
    canvasPainted(canvas);
  }, [isUv, lang, pxPerMm, readInput, reducedMotion]);

  const startRun = useCallback(() => {
    runCountRef.current += 1;
    gameRef.current = createGameState(2026 + runCountRef.current * 97, 'playing');
    setStatus('playing');
    paint();
  }, [paint]);

  const togglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.status === 'playing') {
      gameRef.current = { ...g, status: 'paused' };
      setStatus('paused');
    } else if (g.status === 'paused') {
      gameRef.current = { ...g, status: 'playing' };
      setStatus('playing');
    } else {
      startRun();
    }
    paint();
  }, [paint, startRun]);

  const impulseOrStart = useCallback(() => {
    const g = gameRef.current;
    if (g.status !== 'playing') {
      startRun();
      return;
    }
    gameRef.current = applyRetroBrake(g);
    setBrakeFlash(true);
    window.clearTimeout(brakeTimer.current);
    brakeTimer.current = window.setTimeout(() => setBrakeFlash(false), 140);
    paint();
  }, [paint, startRun]);

  useEffect(() => () => window.clearTimeout(brakeTimer.current), []);
  useEffect(() => () => stopSteering.current?.(), [active]);

  // Pause automatically whenever object becomes inactive.
  useEffect(() => {
    if (!active && gameRef.current.status === 'playing') {
      gameRef.current = { ...gameRef.current, status: 'paused' };
      setStatus('paused');
    }
  }, [active]);

  // Repaint on static changes.
  useEffect(() => {
    paint();
  }, [isUv, lang, paint, status]);

  // Physics loop runs ONLY while playing and active.
  useEffect(() => {
    if (!active || status !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      // Under reduced motion, run at calmer 0.55× speed while still playable.
      const dt = reducedMotion ? rawDt * 0.55 : rawDt;
      const input = readInput();
      const next = stepGame(gameRef.current, input, dt);
      gameRef.current = next;

      if (next.elapsed > bestRef.current) {
        bestRef.current = next.elapsed;
      }

      paint();

      if (next.status === 'over') {
        setBestSec(bestRef.current);
        setStatus('over');
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, paint, readInput, reducedMotion, status]);

  // Pointer drag on circular thrust pad.
  const handlePadPointerDown = useCallback(
    (event: React.PointerEvent<SVGGElement>) => {
      if (!active || !event.isPrimary || event.button !== 0) return;
      stopSteering.current?.();
      event.stopPropagation();
      hostRef.current?.focus();
      if (gameRef.current.status !== 'playing') startRun();

      const svg = event.currentTarget.ownerSVGElement;
      if (!svg) return;
      const updateFromClient = (clientX: number, clientY: number) => {
        const box = svg.getBoundingClientRect();
        const xMm = ((clientX - box.left) / Math.max(1, box.width)) * W;
        const yMm = ((clientY - box.top) / Math.max(1, box.height)) * H;
        const dx = (xMm - PAD_CX) / PAD_R;
        const dy = (yMm - PAD_CY) / PAD_R;
        const len = Math.hypot(dx, dy);
        const vec = len > 1 ? { tx: dx / len, ty: dy / len } : { tx: dx, ty: dy };
        pointerVecRef.current = vec;
        setPadVec(vec);
      };

      updateFromClient(event.clientX, event.clientY);
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId === event.pointerId) updateFromClient(ev.clientX, ev.clientY);
      };
      const onUp = (ev?: PointerEvent) => {
        if (ev && ev.pointerId !== event.pointerId) return;
        stopSteering.current = undefined;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        pointerVecRef.current = { tx: 0, ty: 0 };
        setPadVec({ tx: 0, ty: 0 });
      };
      stopSteering.current = onUp;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [active, startRun],
  );

  // Direct pointer steering on the LCD itself (points thrust toward pointer relative to probe).
  const handleLcdPointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!active || !event.isPrimary || event.button !== 0) return;
      stopSteering.current?.();
      event.stopPropagation();
      hostRef.current?.focus();
      if (gameRef.current.status !== 'playing') {
        startRun();
        return;
      }

      const canvas = event.currentTarget;
      const aimAt = (clientX: number, clientY: number) => {
        const box = canvas.getBoundingClientRect();
        const xMm = ((clientX - box.left) / Math.max(1, box.width)) * LCD_W;
        const yMm = ((clientY - box.top) / Math.max(1, box.height)) * LCD_H;
        const dx = xMm - gameRef.current.probe.x;
        const dy = yMm - gameRef.current.probe.y;
        const len = Math.hypot(dx, dy) || 1;
        const vec = { tx: dx / len, ty: dy / len };
        pointerVecRef.current = vec;
        setPadVec(vec);
      };

      aimAt(event.clientX, event.clientY);
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId === event.pointerId) aimAt(ev.clientX, ev.clientY);
      };
      const onUp = (ev?: PointerEvent) => {
        if (ev && ev.pointerId !== event.pointerId) return;
        stopSteering.current = undefined;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        pointerVecRef.current = { tx: 0, ty: 0 };
        setPadVec({ tx: 0, ty: 0 });
      };
      stopSteering.current = onUp;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [active, startRun],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!active || event.altKey || event.ctrlKey || event.metaKey || event.target !== event.currentTarget) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (event.key === 'Enter' || event.key === ' ') {
        impulseOrStart();
        return;
      }
      if (event.key === 'p' || event.key === 'P') {
        togglePause();
        return;
      }
      if (event.key === 'r' || event.key === 'R') {
        startRun();
        return;
      }
      keysRef.current.add(event.key);
      if (gameRef.current.status === 'idle' && event.key.startsWith('Arrow')) {
        startRun();
      }
      setPadVec(readInput());
    },
    [active, impulseOrStart, readInput, startRun, togglePause],
  );

  const handleKeyUp = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      keysRef.current.delete(event.key);
      setPadVec(readInput());
    },
    [readInput],
  );

  const handleBlur = useCallback(() => {
    keysRef.current.clear();
    pointerVecRef.current = { tx: 0, ty: 0 };
    setPadVec({ tx: 0, ty: 0 });
  }, []);

  const isRunning = status === 'playing';
  const chassisPath = `M3,0.2 H60.5 L73.8,13.5 V117 Q73.8,119.8 71,119.8 H3 Q0.2,119.8 0.2,117 V3 Q0.2,0.2 3,0.2 Z`;

  const ariaLabel = tx(
    {
      es: `Consola orbital SONDA-06. Récord ${bestSec.toFixed(1)} segundos. Flechas para impulsar, Espacio para empezar o frenar, P para pausa.`,
      en: `SONDA-06 orbital handheld console. Best ${bestSec.toFixed(1)} seconds. Arrow keys to thrust, Space to start or brake, P to pause.`,
    },
    lang,
  );

  return (
    <div
      ref={hostRef}
      role="application"
      tabIndex={0}
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={handleBlur}
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        userSelect: 'none',
        touchAction: 'none',
        filter: BODY_SHADOW_FILTER,
      }}
    >
      {/* Architectural body SVG (74 × 120 mm) */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        style={{ display: 'block', overflow: 'visible' }}
      >
        {/* Asymmetric chamfered upper white instrument chassis */}
        <path
          d={chassisPath}
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.28}
        />

        {/* Machined lanyard eyelet cleanly inset inside the top-right chamfer */}
        <circle
          cx={62.2}
          cy={6.4}
          r={1.75}
          fill={isUv ? INK.navy : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />

        {/* Top model header strip */}
        <circle
          cx={7.5}
          cy={7.2}
          r={1.15}
          fill={isRunning || isUv ? TINT.blueSoft : TINT.line}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        <text
          x={11}
          y={8.4}
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={pt(9)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.06em"
        >
          SONDA-06
        </text>
        <text
          x={56}
          y={8.3}
          textAnchor="end"
          fontFamily={FONT.code}
          fontSize={pt(7.5)}
          fill={isUv ? TINT.blueSoft : TINT.muted}
        >
          Δv · G·M/r²
        </text>

        {/* Recessed LCD bezel frame */}
        <rect
          x={LCD_X - 1.4}
          y={LCD_Y - 1.4}
          width={LCD_W + 2.8}
          height={LCD_H + 2.8}
          rx={1.4}
          fill={INK.navy}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />

        {/* Datum bar separating display & control deck */}
        <rect x={0.4} y={74.2} width={W - 0.8} height={1.4} fill={isUv ? TINT.blueSoft : INK.blue} />

        {/* Lower navy control deck */}
        <path
          d="M0.3,75.6 H73.7 V117 Q73.7,119.7 71,119.7 H3 Q0.3,119.7 0.3,117 Z"
          fill={INK.navy}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />

        {/* ---- Left: Original milled circular vector thrust pad (Ø 28 mm) ---- */}
        <g data-exhibit-target="D-pad" onPointerDown={handlePadPointerDown} style={{ cursor: 'pointer' }}>
          <circle
            cx={PAD_CX}
            cy={PAD_CY}
            r={PAD_R}
            fill={PAPER}
            stroke={isUv ? TINT.blueSoft : TINT.blueSoft}
            strokeWidth={0.3}
          />
          {/* Concentric polar scale rings */}
          <circle cx={PAD_CX} cy={PAD_CY} r={PAD_R * 0.68} fill="none" stroke={TINT.line} strokeWidth={0.25} />
          <circle cx={PAD_CX} cy={PAD_CY} r={PAD_R * 0.34} fill="none" stroke={TINT.fieldLine} strokeWidth={0.25} />
          {/* Polar crosshair axes */}
          <path
            d={`M${PAD_CX - PAD_R + 2.2},${PAD_CY} H${PAD_CX + PAD_R - 2.2} M${PAD_CX},${PAD_CY - PAD_R + 2.2} V${PAD_CY + PAD_R - 2.2}`}
            stroke={TINT.line}
            strokeWidth={0.2}
          />
          {/* Cardinal thrust chevrons */}
          <path
            d={`M${PAD_CX - 1.6},${PAD_CY - 10.6} L${PAD_CX},${PAD_CY - 12.2} L${PAD_CX + 1.6},${PAD_CY - 10.6}
                M${PAD_CX - 1.6},${PAD_CY + 10.6} L${PAD_CX},${PAD_CY + 12.2} L${PAD_CX + 1.6},${PAD_CY + 10.6}
                M${PAD_CX - 10.6},${PAD_CY - 1.6} L${PAD_CX - 12.2},${PAD_CY} L${PAD_CX - 10.6},${PAD_CY + 1.6}
                M${PAD_CX + 10.6},${PAD_CY - 1.6} L${PAD_CX + 12.2},${PAD_CY} L${PAD_CX + 10.6},${PAD_CY + 1.6}`}
            fill="none"
            stroke={INK.navy}
            strokeWidth={0.35}
            strokeLinecap="round"
          />
          {/* Live thrust vector indicator puck */}
          <line
            x1={PAD_CX}
            y1={PAD_CY}
            x2={PAD_CX + padVec.tx * (PAD_R - 4.2)}
            y2={PAD_CY + padVec.ty * (PAD_R - 4.2)}
            stroke={INK.blue}
            strokeWidth={0.55}
            strokeLinecap="round"
          />
          <circle
            cx={PAD_CX + padVec.tx * (PAD_R - 4.2)}
            cy={PAD_CY + padVec.ty * (PAD_R - 4.2)}
            r={2.8}
            fill={Math.hypot(padVec.tx, padVec.ty) > 0.05 ? TINT.blueSoft : INK.navy}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
        </g>

        <text
          x={PAD_CX}
          y={115.4}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(7.5)}
          fill={TINT.blueSoft}
          letterSpacing="0.08em"
        >
          {tx({ es: 'EMPUJE', en: 'THRUST' }, lang)}
        </text>

        {/* ---- Right: Two Braun-inspired vertical lozenge switches ---- */}
        {/* Upper switch: START / BRAKE (ultramarine cap) */}
        <g data-exhibit-target="Start / brake"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            hostRef.current?.focus();
            impulseOrStart();
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x={45.5}
            y={82.5}
            width={21.5}
            height={10.2}
            rx={5.1}
            fill={brakeFlash ? TINT.blueSoft : INK.blue}
            stroke={PAPER}
            strokeWidth={0.28}
          />
          <text
            x={56.25}
            y={88.9}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(7.5)}
            fontWeight={600}
            fill={brakeFlash ? INK.navy : PAPER}
            letterSpacing="0.06em"
          >
            {isRunning ? tx({ es: 'FRENO', en: 'BRAKE' }, lang) : 'START'}
          </text>
        </g>

        {/* Lower switch: PAUSE / RESET (paper cap) */}
        <g data-exhibit-target="Pause / reset"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            hostRef.current?.focus();
            if (status === 'over') startRun();
            else togglePause();
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x={45.5}
            y={96}
            width={21.5}
            height={9.2}
            rx={4.6}
            fill={status === 'paused' ? TINT.blueSoft : TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <text
            x={56.25}
            y={101.8}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(7.5)}
            fontWeight={500}
            fill={INK.navy}
          >
            {status === 'over'
              ? tx({ es: 'REINICIO', en: 'RESET' }, lang)
              : status === 'paused'
                ? tx({ es: 'SEGUIR', en: 'RESUME' }, lang)
                : tx({ es: 'PAUSA', en: 'PAUSE' }, lang)}
          </text>
        </g>

        {/* Piezo acoustic speaker micro-slots + serial */}
        {[47, 50.5, 54, 57.5, 61, 64.5].map((xx) => (
          <rect key={xx} x={xx} y={109.5} width={1.4} height={4.4} rx={0.7} fill={TINT.blueSoft} fillOpacity={0.55} />
        ))}
        <text x={67} y={117.4} textAnchor="end" fontFamily={FONT.code} fontSize={pt(7.5)} fill={TINT.blueSoft} fillOpacity={0.75}>
          T3·06 · 74×120
        </text>
      </svg>

      {/* Recessed live lime LCD canvas positioned cleanly inside the bezel */}
      <canvas
        ref={canvasRef}
        data-exhibit-target="LCD"
        onPointerDown={handleLcdPointerDown}
        style={{
          position: 'absolute',
          left: LCD_X * MM,
          top: LCD_Y * MM,
          width: LCD_W * MM,
          height: LCD_H * MM,
          borderRadius: 0.6 * MM,
          cursor: 'crosshair',
          display: 'block',
        }}
      />
    </div>
  );
}
