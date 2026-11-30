import '../passport/object-style.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER, TABLE_SHADOW, shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  MAX_SPIKED_SHEETS,
  PAD_H,
  PAD_W,
  PERF_Y,
  SHEET_H,
  SPIKE_CX,
  SPIKE_CY,
  SPIKE_R,
  TEAR_COMMIT_THRESHOLD,
  buildTornSheetOutline,
  perforationPunches,
  sheetFlightTransform,
  spikedSheetPose,
  stepSpring,
  type SpikedPose,
  type SpringState,
} from './perforation';
import { strokeToPath, type RawStrokePoint } from './stroke';

const RULE_START_Y = 10;
const RULE_STEP_MM = 6;
const RULE_COUNT = 13;

type SpikedNote = {
  id: string;
  seed: number;
  paths: string[];
  pose: SpikedPose;
};

type FlyingNote = {
  id: string;
  seed: number;
  paths: string[];
  pose: SpikedPose;
  spring: SpringState;
  progress: number;
};

const PUNCHES = perforationPunches(PAD_W, 2.0);
const RULE_YS = Array.from({ length: RULE_COUNT }, (_, i) => RULE_START_Y + i * RULE_STEP_MM);

/** Ruled A7 paper markings (identical on pad top sheet and spiked sheets). */
function SheetRules() {
  return (
    <g pointerEvents="none">
      {/* Subtle vertical left margin hairline */}
      <line x1={7} y1={4} x2={7} y2={SHEET_H - 4} stroke={TINT.line} strokeWidth={0.2} />
      {RULE_YS.map((y) => (
        <line key={y} x1={4.5} y1={y} x2={PAD_W - 4.5} y2={y} stroke={TINT.line} strokeWidth={0.2} />
      ))}
    </g>
  );
}

/** Top-down orthographic steel receipt spike base + shadow-casting needle. */
function SpikeBase() {
  const needleShadow = shadowOffset(38);
  return (
    <svg
      width={SPIKE_R * 2 * MM + 36 * MM}
      height={SPIKE_R * 2 * MM + 36 * MM}
      viewBox={`${-SPIKE_R - 4} ${-SPIKE_R - 4} ${SPIKE_R * 2 + 40} ${SPIKE_R * 2 + 40}`}
      style={{
        position: 'absolute',
        left: (SPIKE_CX - SPIKE_R - 4) * MM,
        top: (SPIKE_CY - SPIKE_R - 4) * MM,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
      aria-hidden="true"
    >
      {/* Weighted turned circular base */}
      <g style={{ filter: BODY_SHADOW_FILTER }}>
        <circle cx={0} cy={0} r={SPIKE_R} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.3} />
        <circle cx={0} cy={0} r={SPIKE_R - 1.8} fill={PAPER} stroke={TINT.fieldLine} strokeWidth={0.2} />
        {/* Machined concentric lathe grooves */}
        <circle cx={0} cy={0} r={12.8} fill="none" stroke={TINT.line} strokeWidth={0.25} />
        <circle cx={0} cy={0} r={7.6} fill={TINT.paperSoft} stroke={TINT.fieldLine} strokeWidth={0.25} />
        {/* Light specular crescent toward top-left LIGHT */}
        <path
          d={`M${-SPIKE_R + 3.2},0 A${SPIKE_R - 3.2},${SPIKE_R - 3.2} 0 0,1 0,${-SPIKE_R + 3.2}`}
          fill="none"
          stroke={PAPER}
          strokeWidth={1.1}
          strokeLinecap="round"
          opacity={0.9}
        />
        {/* Turned machined steel collar (light center so Ø 36 mm dim reads cleanly) */}
        <circle cx={0} cy={0} r={3.6} fill={PAPER} stroke={INK.navy} strokeWidth={0.28} />
        <circle cx={0} cy={0} r={2.2} fill={TINT.paperSoft} stroke={TINT.fieldLine} strokeWidth={0.2} />
      </g>

      {/* Long orthographic cast shadow of the vertical 38 mm spindle along LIGHT */}
      <line
        x1={0.8}
        y1={0.8}
        x2={needleShadow.dx}
        y2={needleShadow.dy}
        stroke={INK.navy}
        strokeWidth={1.15}
        strokeLinecap="round"
        opacity={0.14}
      />
    </svg>
  );
}

/** Needle tip & puncture collar rendered ABOVE all impaled sheets. */
function SpikePinTip({ hasSheets }: { hasSheets: boolean }) {
  const tipShadow = shadowOffset(hasSheets ? 18 : 34);
  return (
    <svg
      width={36 * MM}
      height={36 * MM}
      viewBox="-6 -6 36 36"
      style={{
        position: 'absolute',
        left: (SPIKE_CX - 6) * MM,
        top: (SPIKE_CY - 6) * MM,
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 18,
      }}
      aria-hidden="true"
    >
      {hasSheets && (
        <>
          {/* Torn paper puncture star around the needle */}
          <path
            d="M-1.8,-0.5 L0,-2.1 L1.9,-0.6 L0.9,1.8 L-1.4,1.6 Z"
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <circle cx={0} cy={0} r={1.15} fill={INK.navy} opacity={0.85} />
          {/* Short shadow of the upper exposed needle onto the top spiked sheet */}
          <line
            x1={0.4}
            y1={0.4}
            x2={tipShadow.dx * 0.65}
            y2={tipShadow.dy * 0.65}
            stroke={INK.navy}
            strokeWidth={0.75}
            strokeLinecap="round"
            opacity={0.18}
          />
        </>
      )}
      {/* Machined steel pin tip */}
      <circle cx={0} cy={0} r={1.45} fill={INK.navy} />
      <circle cx={-0.35} cy={-0.35} r={0.55} fill={PAPER} />
    </svg>
  );
}

export default function NotepadObject({ lang, active, reducedMotion }: ObjectProps) {
  // Strictly session-only in-memory state — never persisted anywhere.
  const [strokes, setStrokes] = useState<string[]>([]);
  const [keyboardPoint, setKeyboardPoint] = useState({ x: 9.5, y: 15 });
  const [livePath, setLivePath] = useState<string>('');
  const [spiked, setSpiked] = useState<SpikedNote[]>([]);
  const [sheetNo, setSheetNo] = useState(1);
  const [tearProgress, setTearProgress] = useState(0);
  const [flying, setFlying] = useState<FlyingNote | null>(null);
  const [draggingTear, setDraggingTear] = useState(false);

  const sheetSurfaceRef = useRef<SVGSVGElement | null>(null);
  const keyboardInkRef = useRef<RawStrokePoint[]>([]);
  const activeStrokeRef = useRef<{ pointerId: number; points: RawStrokePoint[] } | null>(null);
  const tearDragRef = useRef<{ pointerId: number; startClientX: number; widthPx: number } | null>(null);
  const tearSpringRef = useRef<SpringState>({ value: 0, velocity: 0 });
  const tearTargetRef = useRef<number>(0);
  const tearAutoLaunchRef = useRef<boolean>(false);
  const flyingRef = useRef<FlyingNote | null>(null);
  const strokesRef = useRef<string[]>([]);
  const sheetNoRef = useRef<number>(1);
  const spikedCountRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    strokesRef.current = strokes;
    sheetNoRef.current = sheetNo;
    spikedCountRef.current = spiked.length;
  }, [strokes, sheetNo, spiked.length]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const launchCurrentSheet = useCallback(() => {
    const id = `note-${sheetNoRef.current}`;
    const seed = sheetNoRef.current * 9973 + 41;
    const pose = spikedSheetPose(id, Math.min(spikedCountRef.current, MAX_SPIKED_SHEETS - 1));
    const pending = keyboardInkRef.current;
    const snapshotPaths = pending.length ? [...strokesRef.current, strokeToPath(pending)] : [...strokesRef.current];
    keyboardInkRef.current = [];
    strokesRef.current = [];

    setStrokes([]);
    setLivePath('');
    setSheetNo((n) => n + 1);
    tearSpringRef.current = { value: 0, velocity: 0 };
    tearTargetRef.current = 0;
    tearAutoLaunchRef.current = false;
    setTearProgress(0);

    if (reducedMotion || !active) {
      setSpiked((prev) => [...prev.slice(-(MAX_SPIKED_SHEETS - 1)), { id, seed, paths: snapshotPaths, pose }]);
      return;
    }

    const nextFlying: FlyingNote = {
      id,
      seed,
      paths: snapshotPaths,
      pose,
      spring: { value: 0, velocity: 0.35 },
      progress: 0,
    };
    flyingRef.current = nextFlying;
    setFlying(nextFlying);
  }, [active, reducedMotion]);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      rafRef.current = null;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;
      let keepGoing = false;

      // 1. Perforation tear spring (when not actively dragged by pointer)
      if (!tearDragRef.current) {
        const target = tearTargetRef.current;
        if (Math.abs(tearSpringRef.current.value - target) > 0.001 || Math.abs(tearSpringRef.current.velocity) > 0.01) {
          const next = stepSpring(tearSpringRef.current, target, SPRING.fold, dt);
          tearSpringRef.current = { value: next.value, velocity: next.velocity };
          const clamped = Math.min(1, Math.max(0, next.value));
          setTearProgress(clamped);
          if (next.settled) {
            if (tearAutoLaunchRef.current && target >= 0.99) {
              launchCurrentSheet();
              keepGoing = true;
            }
          } else {
            keepGoing = true;
          }
        }
      }

      // 2. Detached sheet flying onto the spike on a damped spring
      const activeFly = flyingRef.current;
      if (activeFly) {
        const next = stepSpring(activeFly.spring, 1, SPRING.settle, dt, 0.002);
        activeFly.spring = { value: next.value, velocity: next.velocity };
        activeFly.progress = next.value;
        if (next.settled) {
          const landed: SpikedNote = {
            id: activeFly.id,
            seed: activeFly.seed,
            paths: activeFly.paths,
            pose: activeFly.pose,
          };
          flyingRef.current = null;
          setFlying(null);
          setSpiked((prev) => [...prev.slice(-(MAX_SPIKED_SHEETS - 1)), landed]);
        } else {
          setFlying({ ...activeFly });
          keepGoing = true;
        }
      }

      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, launchCurrentSheet, reducedMotion]);

  useEffect(() => {
    if (!active) {
      stopLoop();
      return;
    }
    if (flyingRef.current || Math.abs(tearSpringRef.current.value - tearTargetRef.current) > 0.001) {
      ensureLoop();
    }
    return stopLoop;
  }, [active, ensureLoop, stopLoop]);

  const triggerTear = useCallback(() => {
    if (flyingRef.current) return;
    if (reducedMotion || !active) {
      launchCurrentSheet();
      return;
    }
    tearAutoLaunchRef.current = true;
    tearTargetRef.current = 1;
    tearSpringRef.current = { value: Math.max(tearSpringRef.current.value, 0.05), velocity: 1.8 };
    ensureLoop();
  }, [active, ensureLoop, launchCurrentSheet, reducedMotion]);

  const clientToSheetMm = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = sheetSurfaceRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((clientX - rect.left) / rect.width) * PAD_W;
    const y = ((clientY - rect.top) / rect.height) * SHEET_H;
    return {
      x: Math.min(PAD_W - 1.5, Math.max(1.5, x)),
      y: Math.min(SHEET_H - 1.5, Math.max(1.5, y)),
    };
  }, []);

  const onSheetPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 || flyingRef.current) return;
    const ptMm = clientToSheetMm(event.clientX, event.clientY);
    if (!ptMm) return;
    event.stopPropagation();
    finishKeyboardStroke();
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    const first: RawStrokePoint = {
      x: ptMm.x,
      y: ptMm.y,
      t: event.timeStamp || performance.now(),
      pressure: event.pointerType === 'pen' ? event.pressure : undefined,
    };
    activeStrokeRef.current = { pointerId: event.pointerId, points: [first] };
    setLivePath(strokeToPath([first]));
  };

  const onSheetPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = activeStrokeRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const ptMm = clientToSheetMm(event.clientX, event.clientY);
    if (!ptMm) return;
    current.points.push({
      x: ptMm.x,
      y: ptMm.y,
      t: event.timeStamp || performance.now(),
      pressure: event.pointerType === 'pen' ? event.pressure : undefined,
    });
    setLivePath(strokeToPath(current.points));
  };

  const finishStroke = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = activeStrokeRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    try { event.currentTarget.releasePointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    const finalPath = strokeToPath(current.points);
    activeStrokeRef.current = null;
    setLivePath('');
    if (finalPath) {
      setStrokes((prev) => [...prev, finalPath]);
    }
  };

  const onTearHandleDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || flyingRef.current) return;
    event.stopPropagation();
    event.preventDefault();
    const svg = sheetSurfaceRef.current;
    const widthPx = svg ? svg.getBoundingClientRect().width : PAD_W * MM;
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    tearDragRef.current = { pointerId: event.pointerId, startClientX: event.clientX, widthPx: Math.max(40, widthPx) };
    tearAutoLaunchRef.current = false;
    setDraggingTear(true);
  };

  const onTearHandleMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = tearDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const p = Math.min(1, Math.max(0, (event.clientX - drag.startClientX) / drag.widthPx));
    tearSpringRef.current = { value: p, velocity: 0 };
    setTearProgress(p);
  };

  const onTearHandleUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = tearDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    try { event.currentTarget.releasePointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    const dragged = Math.abs(event.clientX - drag.startClientX);
    const p = tearSpringRef.current.value;
    tearDragRef.current = null;
    setDraggingTear(false);

    // A quick click on the tear tab OR dragging past threshold commits the tear.
    if (dragged < 4 || p >= TEAR_COMMIT_THRESHOLD) {
      triggerTear();
    } else {
      tearAutoLaunchRef.current = false;
      tearTargetRef.current = 0;
      ensureLoop();
    }
  };

  const currentOutline = useMemo(
    () => buildTornSheetOutline(sheetNo * 9973 + 41, PAD_W, SHEET_H, tearProgress),
    [sheetNo, tearProgress],
  );

  const tornLiftDeg = tearProgress * -5.2;
  const tornDropMm = tearProgress * 2.2;

  function finishKeyboardStroke() {
    if (keyboardInkRef.current.length === 0) return;
    const path = strokeToPath(keyboardInkRef.current);
    keyboardInkRef.current = [];
    setLivePath('');
    setStrokes((previous) => [...previous, path]);
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if ((event.key === 'Enter' && (event.metaKey || event.ctrlKey)) || event.key.toLowerCase() === 't') {
      event.preventDefault();
      triggerTear();
    } else if (event.key === 'Backspace' && strokes.length > 0) {
      event.preventDefault();
      setStrokes((prev) => prev.slice(0, -1));
    }
  };

  const movePen = (event: React.KeyboardEvent<SVGSVGElement>) => {
    if (flyingRef.current) return;
    if (event.key === ' ' || (event.key === 'Enter' && !event.metaKey && !event.ctrlKey)) {
      event.preventDefault();
      if (keyboardInkRef.current.length > 0) {
        finishKeyboardStroke();
      } else {
        keyboardInkRef.current = [{ ...keyboardPoint, t: event.timeStamp }];
        setLivePath(strokeToPath(keyboardInkRef.current));
      }
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const step = event.shiftKey ? 4 : 1;
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    const next = {
      x: Math.max(1.5, Math.min(PAD_W - 1.5, keyboardPoint.x + dx)),
      y: Math.max(1.5, Math.min(SHEET_H - 1.5, keyboardPoint.y + dy)),
    };
    setKeyboardPoint(next);
    if (keyboardInkRef.current.length > 0) {
      keyboardInkRef.current.push({ ...next, t: event.timeStamp });
      setLivePath(strokeToPath(keyboardInkRef.current));
    }
  };

  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={
        lang === 'es'
          ? `Bloc A7 de 74 × 105 mm con pincho. ${spiked.length} notas pinchadas. Dibuja con el puntero o pulsa T para arrancar.`
          : `A7 notepad (74 × 105 mm) with receipt spike. ${spiked.length} spiked sheets. Write with pointer or press T to tear off.`
      }
      data-notepad-sheet={sheetNo}
      data-notepad-spiked={spiked.length}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: (SPIKE_CX + SPIKE_R) * MM,
        height: PAD_H * MM,
        userSelect: 'none',
      }}
    >
      {/* Receipt spike base sitting beside the A7 pad */}
      <SpikeBase />

      {/* Impaled sheets stacked on the spike (session-only) */}
      {spiked.map((note, idx) => {
        const outline = buildTornSheetOutline(note.seed, PAD_W, SHEET_H, 1);
        const leftMm = SPIKE_CX - note.pose.punctureX;
        const topMm = SPIKE_CY - note.pose.punctureY;
        return (
          <div
            key={note.id}
            data-spiked-note={note.id}
            style={{
              position: 'absolute',
              left: leftMm * MM,
              top: topMm * MM,
              width: PAD_W * MM,
              height: SHEET_H * MM,
              transformOrigin: `${note.pose.punctureX * MM}px ${note.pose.punctureY * MM}px`,
              transform: `rotate(${note.pose.rotDeg}deg)`,
              zIndex: 6 + idx,
              pointerEvents: 'none',
              filter: BODY_SHADOW_FILTER,
            }}
          >
            <svg width={PAD_W * MM} height={SHEET_H * MM} viewBox={`0 0 ${PAD_W} ${SHEET_H}`}>
              <path d={outline} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
              <SheetRules />
              {note.paths.map((d, i) => (
                <path key={i} d={d} fill={INK.navy} />
              ))}
            </svg>
          </div>
        );
      })}

      {/* Needle tip poking through the top of the spiked stack */}
      <SpikePinTip hasSheets={spiked.length > 0} />

      {/* A7 Pad body: backing board + stacked sheets + glued cloth header */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: PAD_W * MM,
          height: PAD_H * MM,
          boxShadow: TABLE_SHADOW,
          background: TINT.paperSoft,
          border: `${0.25 * MM}px solid ${INK.navy}`,
          zIndex: 3,
        }}
      >
        {/* Stacked pad thickness along bottom and right edges (caliper lines) */}
        <svg
          width={PAD_W * MM}
          height={PAD_H * MM}
          viewBox={`0 0 ${PAD_W} ${PAD_H}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          aria-hidden="true"
        >
          {/* Underlying fresh blank sheet revealed when top sheet tears/lifts */}
          <rect x={0} y={PERF_Y} width={PAD_W} height={SHEET_H} fill={PAPER} />
          <g transform={`translate(0, ${PERF_Y})`}>
            <SheetRules />
          </g>
          {/* Visible 2 mm lower sheet stack striations at the foot */}
          <rect x={0} y={PAD_H - 1.8} width={PAD_W} height={1.8} fill={TINT.paperSoft} />
          <line x1={0} y1={PAD_H - 1.2} x2={PAD_W} y2={PAD_H - 1.2} stroke={TINT.line} strokeWidth={0.25} />
          <line x1={0} y1={PAD_H - 0.6} x2={PAD_W} y2={PAD_H - 0.6} stroke={TINT.fieldLine} strokeWidth={0.25} />

          {/* Top cloth tape binding strip (0..7.5 mm) */}
          <rect x={0} y={0} width={PAD_W} height={7.6} fill={INK.navy} />
          {/* Micro-weave lines on binding tape */}
          <line x1={0} y1={2.4} x2={PAD_W} y2={2.4} stroke={PAPER} strokeWidth={0.25} opacity={0.14} />
          <line x1={0} y1={5.2} x2={PAD_W} y2={5.2} stroke={PAPER} strokeWidth={0.25} opacity={0.14} />
          <text
            x={3.6}
            y={5.1}
            fontFamily={FONT.code}
            fontSize={pt(6.5)}
            letterSpacing={0.5}
            fill={PAPER}
          >
            A7 · #{String(sheetNo).padStart(2, '0')}
          </text>

          {/* Unperforated paper stub between cloth tape and perforation (7.6..11 mm) */}
          <rect x={0} y={7.6} width={PAD_W} height={PERF_Y - 7.6} fill={PAPER} />
          <line x1={0} y1={7.6} x2={PAD_W} y2={7.6} stroke={INK.navy} strokeWidth={0.25} />

          {/* Micro-perforation punch slots along y = 11 mm */}
          {PUNCHES.map((punch, i) => {
            const isTorn = punch.x <= tearProgress * PAD_W;
            return (
              <rect
                key={i}
                x={punch.x}
                y={PERF_Y - 0.35}
                width={punch.w}
                height={0.7}
                rx={0.25}
                fill={isTorn ? INK.navy : TINT.fieldLine}
                opacity={isTorn ? 0.55 : 0.95}
              />
            );
          })}
        </svg>

        {/* Active writable top sheet below the perforation (74 × 94 mm) */}
        <svg
          ref={sheetSurfaceRef}
          width={PAD_W * MM}
          height={SHEET_H * MM}
          viewBox={`0 0 ${PAD_W} ${SHEET_H}`}
          data-notepad-canvas
          role="application"
          tabIndex={0}
          aria-label={lang === 'es'
            ? 'Papel. Usa las flechas para mover la pluma y Espacio para levantarla o bajarla.'
            : 'Paper. Use arrow keys to move the pen and Space to lift or lower it.'}
          onKeyDown={movePen}
          onBlur={finishKeyboardStroke}
          onPointerDown={onSheetPointerDown}
          onPointerMove={onSheetPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{
            position: 'absolute',
            left: 0,
            top: (PERF_Y + tornDropMm) * MM,
            touchAction: 'none',
            cursor: 'crosshair',
            transformOrigin: `${PAD_W * MM}px 0px`,
            transform: tearProgress > 0.005 ? `rotate(${tornLiftDeg.toFixed(2)}deg)` : undefined,
            filter: tearProgress > 0.01 ? BODY_SHADOW_FILTER : undefined,
            zIndex: 4,
          }}
        >
          {/* Sheet body: dashed along untorn perforation, serrated solid contour once tearing */}
          <path d={currentOutline} fill={PAPER} stroke={tearProgress > 0.01 ? INK.navy : 'none'} strokeWidth={0.25} />
          {tearProgress <= 0.01 && (
            <>
              <path
                d={`M0,0 V${SHEET_H} H${PAD_W} V0`}
                fill="none"
                stroke={INK.navy}
                strokeWidth={0.25}
              />
              <line
                x1={0.8}
                y1={0}
                x2={PAD_W - 0.8}
                y2={0}
                stroke={TINT.muted}
                strokeWidth={0.25}
                strokeDasharray="1.05 0.95"
              />
            </>
          )}
          <SheetRules />

          {/* Subtle watermark hint when blank */}
          {strokes.length === 0 && !livePath && (
            <text
              x={9.5}
              y={14.8}
              fontFamily={FONT.text}
              fontStyle="italic"
              fontSize={pt(7.5)}
              fill={TINT.fieldLine}
              pointerEvents="none"
            >
              {lang === 'es' ? 'Escribe aquí…' : 'Write here…'}
            </text>
          )}

          {/* Drawn navy ink strokes (centripetal Catmull-Rom variable-width ribbons) */}
          {strokes.map((d, i) => (
            <path key={i} d={d} fill={INK.navy} />
          ))}
          {livePath && <path d={livePath} fill={INK.navy} />}
          <circle data-keyboard-pen cx={keyboardPoint.x} cy={keyboardPoint.y} r={1.1}
            fill="none" stroke={INK.blue} strokeWidth={0.25} pointerEvents="none" />
        </svg>

        {/* Direct perforation tear grip on the left end of the perforation line */}
        <button
          type="button"
          data-notepad-tear-grip
          onPointerDown={onTearHandleDown}
          onPointerMove={onTearHandleMove}
          onPointerUp={onTearHandleUp}
          onPointerCancel={onTearHandleUp}
          aria-label={lang === 'es' ? 'Arrastrar o pulsar para arrancar la hoja por el perforado' : 'Drag or press to tear sheet along perforation'}
          title={lang === 'es' ? 'Arrastra para arrancar' : 'Drag to tear along perforation'}
          style={{
            position: 'absolute',
            left: (tearProgress * (PAD_W - 6) - 2.2) * MM,
            top: (PERF_Y - 2.6) * MM,
            width: 5.4 * MM,
            height: 5.2 * MM,
            padding: 0,
            border: `${0.25 * MM}px solid ${INK.navy}`,
            borderRadius: 0.7 * MM,
            background: draggingTear || tearProgress > 0.05 ? INK.lime : PAPER,
            color: INK.navy,
            fontFamily: FONT.code,
            fontSize: pt(6.5) * MM,
            lineHeight: 1,
            display: 'grid',
            placeItems: 'center',
            cursor: draggingTear ? 'grabbing' : 'grab',
            zIndex: 8,
            touchAction: 'none',
          }}
        >
          ▸
        </button>

        {/* Integrated tear & clear buttons tucked inside the 7.6 mm navy cloth binding tape
            so nothing protrudes below PAD_H (105 mm) or overlaps ObjectFrame's table caption. */}
        <div
          style={{
            position: 'absolute',
            right: 2.2 * MM,
            top: 1.1 * MM,
            height: 5.4 * MM,
            display: 'flex',
            alignItems: 'center',
            gap: 1.4 * MM,
            zIndex: 9,
          }}
        >
          {strokes.length > 0 && (
            <button
              type="button"
              data-notepad-clear
              onClick={(e) => {
                e.stopPropagation();
                setStrokes([]);
                setLivePath('');
              }}
              style={{
                border: `${0.25 * MM}px solid rgba(255,255,255,0.35)`,
                background: 'transparent',
                color: TINT.paperSoft,
                borderRadius: 0.6 * MM,
                minHeight: 5.2 * MM,
                padding: `${0.4 * MM}px ${1.5 * MM}px`,
                fontFamily: FONT.code,
                fontSize: pt(6.5) * MM,
                lineHeight: 1.1,
                cursor: 'pointer',
              }}
            >
              {lang === 'es' ? 'Limpiar' : 'Clear'}
            </button>
          )}
          <button
            type="button"
            data-notepad-tear
            onClick={(e) => {
              e.stopPropagation();
              triggerTear();
            }}
            style={{
              border: `${0.25 * MM}px solid ${strokes.length > 0 ? TINT.blueSoft : 'rgba(255,255,255,0.45)'}`,
              background: strokes.length > 0 ? TINT.blueSoft : 'transparent',
              color: strokes.length > 0 ? INK.navy : PAPER,
              borderRadius: 0.6 * MM,
              minHeight: 5.2 * MM,
              padding: `${0.4 * MM}px ${1.8 * MM}px`,
              fontFamily: FONT.code,
              fontSize: pt(6.5) * MM,
              fontWeight: 500,
              lineHeight: 1.1,
              cursor: 'pointer',
            }}
          >
            {lang === 'es' ? 'Arrancar ✂' : 'Tear ✂'}
          </button>
        </div>
      </div>

      {/* Subtle session counter pill below the spike, strictly inside PAD_H = 105 mm */}
      {spiked.length > 0 && (
        <span
          style={{
            position: 'absolute',
            left: (SPIKE_CX - 18) * MM,
            width: 36 * MM,
            top: (SPIKE_CY + SPIKE_R + 4) * MM,
            textAlign: 'center',
            fontFamily: FONT.code,
            fontSize: pt(6.5) * MM,
            color: TINT.muted,
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          {lang === 'es' ? `${spiked.length} en pincho` : `${spiked.length} spiked`}
        </span>
      )}

      {/* Sheet currently in flight from the pad onto the spike */}
      {flying && (() => {
        const pose = sheetFlightTransform(flying.progress, flying.pose);
        const outline = buildTornSheetOutline(flying.seed, PAD_W, SHEET_H, 1);
        return (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: pose.x * MM,
              top: pose.y * MM,
              width: PAD_W * MM,
              height: SHEET_H * MM,
              transformOrigin: `${flying.pose.punctureX * MM}px ${flying.pose.punctureY * MM}px`,
              transform: `rotate(${pose.rotDeg.toFixed(2)}deg)`,
              zIndex: 20,
              pointerEvents: 'none',
              filter: BODY_SHADOW_FILTER,
            }}
          >
            <svg width={PAD_W * MM} height={SHEET_H * MM} viewBox={`0 0 ${PAD_W} ${SHEET_H}`}>
              <path d={outline} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
              <SheetRules />
              {flying.paths.map((d, i) => (
                <path key={i} d={d} fill={INK.navy} />
              ))}
            </svg>
          </div>
        );
      })()}
    </div>
  );
}
