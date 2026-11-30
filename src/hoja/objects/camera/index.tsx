import '../passport/object-style.css';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Lang } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER, TABLE_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  CAM_H,
  CAM_W,
  DEVELOP_MS,
  IMAGE_INSET,
  IMAGE_SIZE,
  MAX_PRINTS,
  PRINT_H,
  PRINT_W,
  developmentStages,
  printStackTransform,
  projectSnapshotToPrint,
  stepSpring,
  type ProjectedScene,
  type SpringState,
} from './snapshot';

type InstantPrint = {
  id: string;
  shotNumber: number;
  timestamp: string;
  scene: ProjectedScene;
  /** Elapsed active development time in ms (0..DEVELOP_MS). */
  elapsedMs: number;
  ejectSpring: SpringState;
  ejectProgress: number;
};

function formatTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** Duotone vector photograph rendered inside the 79 × 79 mm print aperture. */
function PrintImage({ scene, elapsedMs }: { scene: ProjectedScene; elapsedMs: number }) {
  const dev = developmentStages(elapsedMs, DEVELOP_MS);
  const clipId = useId();
  const hatchId = useId();
  const uv = scene.light === 'uv';
  const paperBg = uv ? '#0c1433' : PAPER;
  const lineInk = uv ? TINT.blueSoft : INK.navy;
  const accentInk = uv ? TINT.blueSoft : INK.blue;

  return (
    <svg
      width={IMAGE_SIZE * MM}
      height={IMAGE_SIZE * MM}
      viewBox={`0 0 ${IMAGE_SIZE} ${IMAGE_SIZE}`}
      style={{ display: 'block', background: INK.navy }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} />
        </clipPath>
        <pattern id={hatchId} width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="2.2" stroke={uv ? TINT.blueSoft : TINT.line} strokeWidth={0.25} opacity="0.55" />
        </pattern>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Crisp developing photograph layer */}
        <g opacity={dev.imageOpacity}>
          {/* Table tone ground */}
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} fill={uv ? '#091029' : TINT.paperSoft} />
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} fill={`url(#${hatchId})`} />

          {/* Faint architectural registration grid */}
          {[19.75, 39.5, 59.25].map((pos) => (
            <g key={pos} opacity={0.35}>
              <line x1={pos} y1={0} x2={pos} y2={IMAGE_SIZE} stroke={uv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.25} />
              <line x1={0} y1={pos} x2={IMAGE_SIZE} y2={pos} stroke={uv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.25} />
            </g>
          ))}

          {/* Projected table faces in painter's order (duotone shaded polygons) */}
          {scene.faces.map((face) => {
            const fill = uv
              ? face.shade > 0.9
                ? '#131d47'
                : '#0e1638'
              : face.shade > 0.92
                ? PAPER
                : face.shade > 0.84
                  ? TINT.paperSoft
                  : TINT.blueSoft;
            return (
              <g key={face.id}>
                <polygon
                  points={face.points}
                  fill={fill}
                  stroke={lineInk}
                  strokeWidth={0.25}
                />
                {/* Miniature ruled typography lines inside wide-enough faces */}
                {face.w > 9 && face.h > 10 && (
                  <g opacity={0.7}>
                    <text
                      x={face.cx - face.w * 0.36}
                      y={face.cy - face.h * 0.24}
                      fontFamily={FONT.code}
                      fontSize={Math.min(2.6, Math.max(1.5, face.w * 0.14))}
                      fill={accentInk}
                    >
                      {face.id}
                    </text>
                    <line
                      x1={face.cx - face.w * 0.36}
                      y1={face.cy - face.h * 0.08}
                      x2={face.cx + face.w * (face.id === 'A1' ? 0.34 : 0.26)}
                      y2={face.cy - face.h * 0.08}
                      stroke={lineInk}
                      strokeWidth={face.id === 'A1' ? 0.65 : 0.28}
                    />
                    {face.id === 'A1' && (
                      <line
                        x1={face.cx - face.w * 0.36}
                        y1={face.cy + face.h * 0.01}
                        x2={face.cx + face.w * 0.22}
                        y2={face.cy + face.h * 0.01}
                        stroke={lineInk}
                        strokeWidth={0.55}
                      />
                    )}
                    <line
                      x1={face.cx - face.w * 0.36}
                      y1={face.cy + face.h * 0.11}
                      x2={face.cx + face.w * 0.34}
                      y2={face.cy + face.h * 0.11}
                      stroke={lineInk}
                      strokeWidth={0.25}
                      opacity={0.55}
                    />
                    <line
                      x1={face.cx - face.w * 0.36}
                      y1={face.cy + face.h * 0.22}
                      x2={face.cx + face.w * 0.16}
                      y2={face.cy + face.h * 0.22}
                      stroke={lineInk}
                      strokeWidth={0.25}
                      opacity={0.45}
                    />
                  </g>
                )}
              </g>
            );
          })}

          {/* Projected table objects in ultramarine/navy blueprint style */}
          {scene.objects.map((obj, idx) => (
            <g key={`${obj.kind}-${idx}`}>
              <rect
                x={obj.x}
                y={obj.y}
                width={Math.max(1.4, obj.w)}
                height={Math.max(1.4, obj.h)}
                fill={paperBg}
                stroke={accentInk}
                strokeWidth={0.26}
              />
              {obj.w > 4 && obj.h > 4 && (
                <line
                  x1={obj.x + 0.6}
                  y1={obj.y + 0.6}
                  x2={obj.x + obj.w - 0.6}
                  y2={obj.y + obj.h - 0.6}
                  stroke={accentInk}
                  strokeWidth={0.25}
                  opacity={0.35}
                />
              )}
              {obj.w > 7.5 && (
                <text
                  x={obj.x + obj.w / 2}
                  y={obj.y + obj.h / 2 + 0.6}
                  textAnchor="middle"
                  fontFamily={FONT.code}
                  fontSize={1.5}
                  fill={lineInk}
                >
                  {obj.label.slice(0, 4)}
                </text>
              )}
            </g>
          ))}

          {/* Fine optical viewfinder corner brackets inside the photograph */}
          <g stroke={lineInk} strokeWidth={0.2} opacity={0.45} fill="none">
            <path d="M3,7 V3 H7 M72,3 H76 V7 M3,72 V76 H7 M72,76 H76 V72" />
            <circle cx={IMAGE_SIZE / 2} cy={IMAGE_SIZE / 2} r={2.2} strokeDasharray="0.8 0.8" />
          </g>
        </g>

        {/* Chemical development wash: ultramarine mid-stage haze */}
        {dev.blueWashOpacity > 0.004 && (
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} fill={INK.blue} opacity={dev.blueWashOpacity} />
        )}

        {/* Chemical development emulsion: starts opaque deep navy (#172959) and clears over 8 s */}
        {dev.navyVeilOpacity > 0.004 && (
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} fill={INK.navy} opacity={dev.navyVeilOpacity} />
        )}

        {/* Subtle top-left glossy film emulsion sheen */}
        <path
          d="M0,0 L42,0 L0,42 Z"
          fill={PAPER}
          opacity={0.04 + dev.navyVeilOpacity * 0.06}
        />

        {/* Crisp inner film rebate border */}
        <rect
          x={0.125}
          y={0.125}
          width={IMAGE_SIZE - 0.25}
          height={IMAGE_SIZE - 0.25}
          fill="none"
          stroke={INK.navy}
          strokeWidth={0.25}
        />
      </g>
    </svg>
  );
}

/** ORIGINAL top-down orthographic instant camera body (108 × 118 mm). */
function CameraBodySvg({
  shotCount,
  shutterPress,
  flashLit,
  lang,
}: {
  shotCount: number;
  shutterPress: number;
  flashLit: boolean;
  lang: Lang;
}) {
  return (
    <svg
      width={CAM_W * MM}
      height={CAM_H * MM}
      viewBox={`0 0 ${CAM_W} ${CAM_H}`}
      style={{ display: 'block', overflow: 'visible' }}
      aria-hidden="true"
    >
      <g style={{ filter: BODY_SHADOW_FILTER }}>
        <rect x={28} y={0.125} width={44} height={19} rx={2} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
        <rect x={29.5} y={4} width={41} height={5} rx={0.5} fill={TINT.blueHover} />
        {[34, 39, 44, 49, 54, 59, 64, 69].map((x) => (
          <path key={x} d={`M${x} 4 V9`} stroke={TINT.blueSoft} strokeWidth={0.25} opacity={0.7} />
        ))}
        <rect x={0.125} y={13} width={CAM_W - 0.25} height={CAM_H - 13.125} rx={4.5} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
        <rect x={80} y={15.5} width={25.5} height={89} rx={3} fill={TINT.paperSoft} />
        <path d="M84 45 V99 M89 45 V99 M94 45 V99 M99 45 V99" stroke={TINT.fieldLine} strokeWidth={0.25} />

        <rect x={9} y={20} width={14} height={14} rx={2} fill={INK.navy} />
        <path d="M12 27 H20 M16 23 V31" stroke={TINT.blueSoft} strokeWidth={0.25} />
        <circle cx={50} cy={53} r={16} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
        <circle cx={50} cy={53} r={13} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
        <path d="M50 39.5 V44 M37 53 H40 M60 53 H63 M50 63 V66" stroke={INK.blue} strokeWidth={0.25} />
        <text x={50} y={53.8} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>f/8 · 60{'\u2009mm'}</text>

        <g transform="translate(92, 26)">
          <circle r={7.6} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          <circle r={Math.max(4.1, 5.1 - shutterPress * 0.85)} fill={flashLit ? INK.lime : INK.blue} stroke={INK.navy} strokeWidth={0.25} />
        </g>

        <line x1={9} y1={86} x2={72} y2={86} stroke={INK.navy} strokeWidth={0.25} />
        <text x={9} y={93} fontFamily={FONT.display} fontSize={pt(14)} fontWeight={600} fill={INK.navy}>
          {lang === 'es' ? 'INSTANTÁNEA' : 'INSTANT'}
        </text>
        <text x={9} y={99} fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>
          {String(shotCount).padStart(2, '0')}/{String(MAX_PRINTS).padStart(2, '0')} · 8{'\u2009s'}
        </text>
        <rect x={(CAM_W - PRINT_W) / 2} y={111} width={PRINT_W} height={3.5} rx={0.8} fill={INK.navy} />
      </g>
    </svg>
  );
}

export default function CameraObject({ lang, active, reducedMotion, table }: ObjectProps) {
  const [prints, setPrints] = useState<InstantPrint[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shutterPress, setShutterPress] = useState(0);
  const [flashLit, setFlashLit] = useState(false);

  const printsRef = useRef<InstantPrint[]>([]);
  const shotCounterRef = useRef(0);
  const shutterSpringRef = useRef<SpringState>({ value: 0, velocity: 0 });
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const needsAnimation = useCallback(() => {
    if (Math.abs(shutterSpringRef.current.value) > 0.002 || Math.abs(shutterSpringRef.current.velocity) > 0.02) {
      return true;
    }
    return printsRef.current.some(
      (p) =>
        p.elapsedMs < DEVELOP_MS
        || Math.abs(p.ejectSpring.value - 1) > 0.002
        || Math.abs(p.ejectSpring.velocity) > 0.02,
    );
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      rafRef.current = null;
      const dtMs = Math.min(50, Math.max(1, now - lastTimeRef.current));
      const dtSec = dtMs / 1000;
      lastTimeRef.current = now;

      let keepGoing = false;

      // 1. Shutter release spring bounce back to 0
      if (Math.abs(shutterSpringRef.current.value) > 0.001 || Math.abs(shutterSpringRef.current.velocity) > 0.01) {
        const nextS = stepSpring(shutterSpringRef.current, 0, SPRING.settle, dtSec);
        shutterSpringRef.current = { value: nextS.value, velocity: nextS.velocity };
        setShutterPress(Math.max(0, nextS.value));
        if (!nextS.settled) keepGoing = true;
        else setFlashLit(false);
      }

      // 2. Ejection spring & 8-second chemical development timer per print
      let changedPrints = false;
      const updated = printsRef.current.map((print) => {
        let nextElapsed = print.elapsedMs;
        let nextSpring = print.ejectSpring;
        let nextProgress = print.ejectProgress;
        let dirty = false;

        if (nextElapsed < DEVELOP_MS) {
          nextElapsed = Math.min(DEVELOP_MS, nextElapsed + dtMs);
          dirty = true;
          if (nextElapsed < DEVELOP_MS) keepGoing = true;
        }
        if (Math.abs(nextSpring.value - 1) > 0.001 || Math.abs(nextSpring.velocity) > 0.01) {
          const stepped = stepSpring(nextSpring, 1, SPRING.fold, dtSec);
          nextSpring = { value: stepped.value, velocity: stepped.velocity };
          nextProgress = stepped.value;
          dirty = true;
          if (!stepped.settled) keepGoing = true;
        }
        if (!dirty) return print;
        changedPrints = true;
        return { ...print, elapsedMs: nextElapsed, ejectSpring: nextSpring, ejectProgress: nextProgress };
      });

      if (changedPrints) {
        printsRef.current = updated;
        setPrints(updated);
      }

      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, reducedMotion]);

  useEffect(() => {
    if (!active) {
      stopLoop();
      return;
    }
    if (needsAnimation()) ensureLoop();
    return stopLoop;
  }, [active, ensureLoop, needsAnimation, stopLoop]);

  const fireShutter = useCallback(() => {
    const snap = table.snapshot();
    const shotNumber = shotCounterRef.current + 1;
    shotCounterRef.current = shotNumber;
    const scene = projectSnapshotToPrint(snap, shotNumber - 1);

    const fresh: InstantPrint = {
      id: `print-${shotNumber}`,
      shotNumber,
      timestamp: formatTime(new Date()),
      scene,
      elapsedMs: reducedMotion ? DEVELOP_MS : 0,
      ejectSpring: reducedMotion ? { value: 1, velocity: 0 } : { value: 0, velocity: 0.45 },
      ejectProgress: reducedMotion ? 1 : 0,
    };

    const nextStack = [...printsRef.current.slice(-(MAX_PRINTS - 1)), fresh];
    printsRef.current = nextStack;
    setPrints(nextStack);
    setSelectedId(fresh.id);

    if (!reducedMotion && active) {
      shutterSpringRef.current = { value: 1, velocity: -2.2 };
      setShutterPress(1);
      setFlashLit(true);
      ensureLoop();
    }
  }, [active, ensureLoop, reducedMotion, table]);

  const removePrint = useCallback((id: string) => {
    setPrints((prev) => {
      const next = prev.filter((p) => p.id !== id);
      printsRef.current = next;
      return next;
    });
    setSelectedId((prev) => (prev === id ? null : prev));
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      fireShutter();
    } else if (event.key === 'Escape') {
      setSelectedId(null);
    }
  };

  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={
        lang === 'es'
          ? `Cámara instantánea de 108 × 118 mm. ${prints.length} de ${MAX_PRINTS} copias. Pulsa Enter para disparar.`
          : `Instant camera, 108 × 118 mm. ${prints.length} of ${MAX_PRINTS} prints. Press Enter to fire shutter.`
      }
      data-camera-prints={prints.length}
      data-table-detail={prints.length
        ? `0 -8 ${printStackTransform(1, MAX_PRINTS - 1).x + PRINT_W + 6} ${CAM_H + PRINT_H + 15}`
        : undefined}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: CAM_W * MM,
        height: CAM_H * MM,
        zIndex: prints.length > 0 ? 18 : 1,
        userSelect: 'none',
      }}
    >
      {/* Stacked ejected prints beside the camera (up to 5, real 88 × 107 mm size) */}
      {prints.map((print, idx) => {
        const isSelected = selectedId === print.id;
        const tr = printStackTransform(print.ejectProgress, idx);
        const pct = Math.round((print.elapsedMs / DEVELOP_MS) * 100);
        const isEjecting = print.ejectProgress < 0.42;

        return (
          <div
            key={print.id}
            data-camera-print={print.id}
            data-print-developed={pct}
            style={{
              position: 'absolute',
              left: tr.x * MM,
              top: tr.y * MM,
              width: PRINT_W * MM,
              height: PRINT_H * MM,
              background: PAPER,
              border: `${0.25 * MM}px solid ${isSelected && !flashLit ? INK.lime : INK.navy}`,
              borderRadius: 0.7 * MM,
              transform: `rotate(${tr.rotDeg.toFixed(2)}deg)`,
              zIndex: isEjecting ? 2 : isSelected ? 16 : 6 + idx,
              boxShadow: TABLE_SHADOW,
              boxSizing: 'border-box',
            }}
          >
            {/* 79 × 79 mm square image window */}
            <button
              type="button"
              aria-pressed={isSelected}
              aria-label={lang === 'es' ? `Copia ${print.shotNumber}` : `Print ${print.shotNumber}`}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedId((previous) => previous === print.id ? null : print.id);
              }}
              style={{
                position: 'absolute',
                display: 'block',
                padding: 0,
                border: 0,
                background: 'transparent',
                cursor: 'pointer',
                left: IMAGE_INSET * MM,
                top: IMAGE_INSET * MM,
                width: IMAGE_SIZE * MM,
                height: IMAGE_SIZE * MM,
                overflow: 'hidden',
              }}
            >
              <PrintImage scene={print.scene} elapsedMs={print.elapsedMs} />
            </button>

            {/* 23.5 mm instant film bottom chin: shot metadata + development state */}
            <div
              style={{
                position: 'absolute',
                left: IMAGE_INSET * MM,
                right: IMAGE_INSET * MM,
                bottom: 4.5 * MM,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: FONT.code,
                fontSize: pt(5.5) * MM,
                color: TINT.muted,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>
                <strong style={{ color: INK.navy }}>#{String(print.shotNumber).padStart(2, '0')}</strong> · {print.scene.scaleLabel} · {print.timestamp}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM }}>
                {pct < 100 ? (
                  <span style={{ color: INK.blue }}>{pct}%</span>
                ) : (
                  <span>79×79</span>
                )}
                {isSelected && (
                  <button
                    type="button"
                    aria-label={lang === 'es' ? 'Retirar copia' : 'Discard print'}
                    onClick={(e) => {
                      e.stopPropagation();
                      removePrint(print.id);
                    }}
                    style={{
                      border: `${0.25 * MM}px solid ${TINT.fieldLine}`,
                      background: PAPER,
                      color: INK.navy,
                      borderRadius: 0.4 * MM,
                      width: 4.6 * MM,
                      height: 4.6 * MM,
                      padding: 0,
                      lineHeight: 1,
                      fontFamily: FONT.code,
                      fontSize: pt(5.5) * MM,
                      cursor: 'pointer',
                    }}
                  >
                    ×
                  </button>
                )}
              </span>
            </div>
          </div>
        );
      })}

      {/* Camera top-down chassis button (clicking body or shutter fires exposure) */}
      <button
        type="button"
        data-camera-shutter
        onClick={(e) => {
          e.stopPropagation();
          fireShutter();
        }}
        aria-label={lang === 'es' ? 'Disparar obturador y revelar copia de 88 × 107 mm' : 'Press shutter to eject 88 × 107 mm instant print'}
        style={{
          position: 'relative',
          display: 'block',
          width: CAM_W * MM,
          height: CAM_H * MM,
          padding: 0,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          zIndex: 5,
        }}
      >
        <CameraBodySvg
          shotCount={prints.length}
          shutterPress={shutterPress}
          flashLit={flashLit}
          lang={lang}
        />
      </button>
    </div>
  );
}
