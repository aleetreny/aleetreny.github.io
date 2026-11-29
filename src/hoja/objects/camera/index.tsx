import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER, TABLE_SHADOW, shadowOffset } from '../kit/shadow';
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
  const uv = scene.light === 'uv';
  const paperBg = uv ? '#0c1433' : PAPER;
  const lineInk = uv ? INK.lime : INK.navy;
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
        <clipPath id="cam-img-clip">
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} />
        </clipPath>
        <pattern id="cam-photo-hatch" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="2.2" stroke={uv ? TINT.blueSoft : TINT.line} strokeWidth="0.16" opacity="0.55" />
        </pattern>
      </defs>

      <g clipPath="url(#cam-img-clip)">
        {/* Crisp developing photograph layer */}
        <g opacity={dev.imageOpacity}>
          {/* Table tone ground */}
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} fill={uv ? '#091029' : TINT.paperSoft} />
          <rect x={0} y={0} width={IMAGE_SIZE} height={IMAGE_SIZE} fill="url(#cam-photo-hatch)" />

          {/* Faint architectural registration grid */}
          {[19.75, 39.5, 59.25].map((pos) => (
            <g key={pos} opacity={0.35}>
              <line x1={pos} y1={0} x2={pos} y2={IMAGE_SIZE} stroke={uv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.14} />
              <line x1={0} y1={pos} x2={IMAGE_SIZE} y2={pos} stroke={uv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.14} />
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
                  strokeWidth={0.22}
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
                      strokeWidth={0.18}
                      opacity={0.55}
                    />
                    <line
                      x1={face.cx - face.w * 0.36}
                      y1={face.cy + face.h * 0.22}
                      x2={face.cx + face.w * 0.16}
                      y2={face.cy + face.h * 0.22}
                      stroke={lineInk}
                      strokeWidth={0.18}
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
                  strokeWidth={0.14}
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
  remaining,
  shutterPress,
  flashLit,
  lang,
}: {
  shotCount: number;
  remaining: number;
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
      <defs>
        {/* Machined knurled grip micro-hatching */}
        <pattern id="cam-grip-knurl" width="1.6" height="1.6" patternUnits="userSpaceOnUse">
          <path d="M0,0 L1.6,1.6 M1.6,0 L0,1.6" stroke={INK.navy} strokeWidth="0.18" opacity="0.22" />
        </pattern>
      </defs>

      <g style={{ filter: BODY_SHADOW_FILTER }}>
        {/* Protruding machined optical lens barrel at top edge (seen from above) */}
        <g>
          {/* Outer fixed barrel */}
          <rect x={28} y={0} width={44} height={15} rx={2.2} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
          {/* Knurled focus ring band */}
          <rect x={30.5} y={3.2} width={39} height={5.2} fill={TINT.blueHover} opacity={0.45} />
          {Array.from({ length: 19 }, (_, i) => (
            <line
              key={i}
              x1={31.5 + i * 2.05}
              y1={3.2}
              x2={31.5 + i * 2.05}
              y2={8.4}
              stroke={PAPER}
              strokeWidth={0.22}
              opacity={0.35}
            />
          ))}
          {/* Focus distance index markings */}
          <line x1={50} y1={9.4} x2={50} y2={12.8} stroke={INK.lime} strokeWidth={0.45} />
          <text x={35} y={12.4} fontFamily={FONT.code} fontSize={1.8} fill={TINT.paperSoft}>0.6</text>
          <text x={44} y={12.4} fontFamily={FONT.code} fontSize={1.8} fill={TINT.paperSoft}>1.2</text>
          <text x={55} y={12.4} fontFamily={FONT.code} fontSize={1.8} fill={TINT.paperSoft}>3</text>
          <text x={63.5} y={12.4} fontFamily={FONT.code} fontSize={1.8} fill={TINT.paperSoft}>∞</text>
          {/* Front optical hood lip highlight */}
          <line x1={30} y1={0.6} x2={70} y2={0.6} stroke={TINT.blueSoft} strokeWidth={0.35} opacity={0.65} />
        </g>

        {/* Main architectural top-plate chassis (y = 13..118, width = 108 mm) */}
        <rect
          x={0}
          y={13}
          width={CAM_W}
          height={CAM_H - 13}
          rx={4.5}
          fill={PAPER}
          stroke={INK.navy}
          strokeWidth={0.28}
        />

        {/* Subtle recessed matte deck plate + 4 machined corner screws + accessory cold shoe */}
        <rect
          x={4.5}
          y={17.5}
          width={CAM_W - 9}
          height={91}
          rx={2.4}
          fill={TINT.paperSoft}
          stroke={TINT.fieldLine}
          strokeWidth={0.22}
        />
        {[
          [6.8, 19.8, 35],
          [CAM_W - 6.8, 19.8, -25],
          [6.8, 106.2, -40],
          [CAM_W - 6.8, 106.2, 20],
        ].map(([sx, sy, rot], idx) => (
          <g key={idx} transform={`translate(${sx}, ${sy}) rotate(${rot})`}>
            <circle cx={0} cy={0} r={1.05} fill={PAPER} stroke={INK.navy} strokeWidth={0.2} />
            <line x1={-0.75} y1={0} x2={0.75} y2={0} stroke={INK.navy} strokeWidth={0.22} />
          </g>
        ))}

        {/* Machined accessory cold-shoe mount aligned behind lens barrel */}
        <g transform="translate(41, 21.5)">
          <rect x={0} y={0} width={18} height={15} rx={0.9} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          <path d="M2.2,0 V12.6 H15.8 V0" fill="none" stroke={INK.navy} strokeWidth={0.22} />
          <rect x={4.2} y={2.4} width={9.6} height={8.4} rx={0.4} fill={TINT.paperSoft} stroke={TINT.fieldLine} strokeWidth={0.18} />
          <circle cx={9} cy={6.6} r={1.4} fill="none" stroke={INK.navy} strokeWidth={0.22} />
        </g>

        {/* Right-hand ergonomic textured grip strip */}
        <rect
          x={84}
          y={36}
          width={19.5}
          height={68}
          rx={2}
          fill={PAPER}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        <rect x={85} y={37} width={17.5} height={66} rx={1.4} fill="url(#cam-grip-knurl)" />

        {/* Left-top optical rangefinder viewfinder tunnel */}
        <g transform="translate(8, 21)">
          <rect x={0} y={0} width={16} height={22} rx={1.6} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
          <rect x={2} y={2} width={12} height={18} rx={0.9} fill="#101c40" stroke={TINT.blueSoft} strokeWidth={0.22} />
          {/* Optical prism crosshairs */}
          <line x1={8} y1={5} x2={8} y2={17} stroke={TINT.blueSoft} strokeWidth={0.18} opacity={0.45} />
          <line x1={4} y1={11} x2={12} y2={11} stroke={TINT.blueSoft} strokeWidth={0.18} opacity={0.45} />
          <line x1={3} y1={4} x2={11} y2={12} stroke={PAPER} strokeWidth={0.35} opacity={0.18} />
          {/* Readiness / firing indicator LED (lime strictly when ready/active!) */}
          <circle
            cx={8}
            cy={25.5}
            r={1.65}
            fill={flashLit ? INK.lime : remaining > 0 ? INK.lime : TINT.line}
            stroke={INK.navy}
            strokeWidth={0.22}
          />
        </g>

        {/* Center rotary exposure compensation dial (Ø 24 mm) */}
        <g transform="translate(50, 56)">
          <circle cx={0.5} cy={0.7} r={12.4} fill={INK.navy} opacity={0.14} />
          <circle cx={0} cy={0} r={12.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.28} />
          <circle cx={0} cy={0} r={9.6} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.22} />
          {/* 24 knurled ticks around dial perimeter */}
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i * Math.PI) / 12;
            return (
              <line
                key={i}
                x1={Math.cos(a) * 10.1}
                y1={Math.sin(a) * 10.1}
                x2={Math.cos(a) * 12.1}
                y2={Math.sin(a) * 12.1}
                stroke={INK.navy}
                strokeWidth={i % 6 === 0 ? 0.35 : 0.18}
              />
            );
          })}
          {/* Dial index markings */}
          <line x1={0} y1={-9.2} x2={0} y2={-4.6} stroke={INK.blue} strokeWidth={0.65} strokeLinecap="round" />
          <text x={0} y={2.2} textAnchor="middle" fontFamily={FONT.code} fontSize={2.3} fontWeight={500} fill={INK.navy}>
            f/8
          </text>
          <text x={0} y={5.6} textAnchor="middle" fontFamily={FONT.code} fontSize={1.7} fill={TINT.muted}>
            60 mm
          </text>
          {/* Outer ±EV legend */}
          <text x={-14.5} y={1} textAnchor="end" fontFamily={FONT.code} fontSize={2.1} fill={TINT.muted}>−1</text>
          <text x={0} y={-14} textAnchor="middle" fontFamily={FONT.code} fontSize={2.1} fill={INK.navy}>0</text>
          <text x={14.5} y={1} textAnchor="start" fontFamily={FONT.code} fontSize={2.1} fill={TINT.muted}>+1</text>
        </g>

        {/* Mechanical frame counter window */}
        <g transform="translate(8, 60)">
          <rect x={0} y={0} width={16} height={13} rx={1.2} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
          <text
            x={8}
            y={8.4}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={4.8}
            fontWeight={500}
            fill={shotCount > 0 ? INK.lime : PAPER}
          >
            {String(shotCount).padStart(2, '0')}
          </text>
          <text x={8} y={16.5} textAnchor="middle" fontFamily={FONT.code} fontSize={1.8} fill={TINT.muted}>
            /{String(MAX_PRINTS).padStart(2, '0')}
          </text>
        </g>

        {/* Technical body engraving (no commercial brand!) */}
        <line x1={9} y1={88} x2={78} y2={88} stroke={TINT.line} strokeWidth={0.22} />
        <text x={9} y={94} fontFamily={FONT.display} fontWeight={700} fontSize={pt(11)} letterSpacing={0.5} fill={INK.navy}>
          {lang === 'es' ? 'INSTANTÁNEA' : 'INSTANT'}
        </text>
        <text x={9} y={99.2} fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>
          88 × 107 · 79 × 79 mm · 8 s
        </text>

        {/* Tactile circular shutter release collar & plunger (top-right) */}
        <g transform="translate(92, 26)">
          <circle cx={0.4} cy={0.6} r={7.6} fill={INK.navy} opacity={0.18} />
          <circle cx={0} cy={0} r={7.6} fill={PAPER} stroke={INK.navy} strokeWidth={0.3} />
          <circle cx={0} cy={0} r={5.7} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.22} />
          <circle
            cx={0}
            cy={0}
            r={Math.max(4.1, 4.7 - shutterPress * 0.55)}
            fill={flashLit ? INK.lime : INK.blue}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <circle cx={-1.1} cy={-1.1} r={1.2} fill={PAPER} opacity={0.35} />
        </g>

        {/* 88 mm exact film ejection roller slot at the bottom edge */}
        <g transform={`translate(${(CAM_W - PRINT_W) / 2}, ${CAM_H - 7})`}>
          <rect x={0} y={0} width={PRINT_W} height={5.2} rx={1} fill={INK.navy} />
          <rect x={2.5} y={1.5} width={PRINT_W - 5} height={2.1} rx={0.4} fill={TINT.paperSoft} opacity={0.28} />
          {/* Alignment arrows marking exact 88 mm frame exit */}
          <polygon points="4,-1.2 6.2,-1.2 5.1,-0.2" fill={INK.blue} />
          <polygon points={`${PRINT_W - 6.2},-1.2 ${PRINT_W - 4},-1.2 ${PRINT_W - 5.1},-0.2`} fill={INK.blue} />
        </g>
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
    if (event.key === 'Enter' || event.key === ' ') {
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
        const sh = shadowOffset(tr.liftMm);
        const pct = Math.round((print.elapsedMs / DEVELOP_MS) * 100);
        const isEjecting = print.ejectProgress < 0.42;

        return (
          <div
            key={print.id}
            data-camera-print={print.id}
            data-print-developed={pct}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId((prev) => (prev === print.id ? null : print.id));
            }}
            style={{
              position: 'absolute',
              left: tr.x * MM,
              top: tr.y * MM,
              width: PRINT_W * MM,
              height: PRINT_H * MM,
              background: PAPER,
              border: `${0.25 * MM}px solid ${isSelected ? INK.navy : INK.navy}`,
              outline: isSelected ? `${0.6 * MM}px solid ${INK.lime}` : undefined,
              borderRadius: 0.7 * MM,
              transform: `rotate(${tr.rotDeg.toFixed(2)}deg)`,
              zIndex: isEjecting ? 2 : isSelected ? 16 : 6 + idx,
              cursor: 'pointer',
              boxShadow:
                tr.liftMm > 2.5
                  ? `${(sh.dx * MM).toFixed(1)}px ${(sh.dy * MM).toFixed(1)}px ${(sh.blur * MM).toFixed(1)}px rgba(23,41,89,0.2)`
                  : TABLE_SHADOW,
              boxSizing: 'border-box',
            }}
          >
            {/* 79 × 79 mm square image window */}
            <div
              style={{
                position: 'absolute',
                left: IMAGE_INSET * MM,
                top: IMAGE_INSET * MM,
                width: IMAGE_SIZE * MM,
                height: IMAGE_SIZE * MM,
                overflow: 'hidden',
              }}
            >
              <PrintImage scene={print.scene} elapsedMs={print.elapsedMs} />
            </div>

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
                      border: `${0.2 * MM}px solid ${TINT.fieldLine}`,
                      background: PAPER,
                      color: INK.navy,
                      borderRadius: 0.4 * MM,
                      width: 4.6 * MM,
                      height: 4.6 * MM,
                      padding: 0,
                      lineHeight: 1,
                      fontFamily: FONT.code,
                      fontSize: pt(6) * MM,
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
          remaining={MAX_PRINTS - prints.length}
          shutterPress={shutterPress}
          flashLit={flashLit}
          lang={lang}
        />
      </button>
    </div>
  );
}
