// True-size (105 × 150 mm) articulated human hand skeleton & tendon specimen.
//
// Irregular silhouette: transparent table shows cleanly between every splayed
// finger bone and outside the carpus, casting a real skeletal drop shadow with
// BODY_SHADOW_FILTER. Pulling any finger (or tapping a wrist pose tab) curls the
// 3-joint kinematic chain on damped springs and retracts the flexor tendons
// through the carpal tunnel. Under UV light, the median nerve territory glows
// lime through the carpal arch into thumb, index, middle, and radial ring.

import '../kit/object-style.css';
import './hand.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  FINGERS,
  GESTURES,
  HAND_H,
  HAND_W,
  solveFinger,
  totalExcursionMm,
  type GestureId,
} from './model';

// Eight anatomical carpal bones positioned inside the wrist arch (mm)
const CARPALS: ReadonlyArray<{ x: number; y: number; rx: number; ry: number; rot: number }> = [
  { x: 40, y: 103.5, rx: 4.1, ry: 2.7, rot: -22 }, // scaphoid
  { x: 48.5, y: 104.8, rx: 3.7, ry: 2.6, rot: -4 }, // lunate
  { x: 56.8, y: 104.2, rx: 3.4, ry: 2.4, rot: 14 }, // triquetrum
  { x: 63.5, y: 102.5, rx: 2.2, ry: 2.0, rot: 10 }, // pisiform
  { x: 37.5, y: 96.5, rx: 3.6, ry: 2.5, rot: -15 }, // trapezium
  { x: 44.8, y: 96.8, rx: 3.1, ry: 2.4, rot: -5 }, // trapezoid
  { x: 52.2, y: 96.5, rx: 3.9, ry: 3.3, rot: 2 }, // capitate
  { x: 60.5, y: 97.2, rx: 3.5, ry: 2.8, rot: 14 }, // hamate
];

const GESTURE_BUTTONS: ReadonlyArray<{ id: GestureId; es: string; en: string }> = [
  { id: 'open', es: 'ABIERTA', en: 'OPEN' },
  { id: 'pinch', es: 'PINZA', en: 'PINCH' },
  { id: 'fist', es: 'PUÑO', en: 'FIST' },
  { id: 'peace', es: 'PAZ', en: 'PEACE' },
];

/** Draw an anatomical long bone (flared epiphyses + slender diaphysis shaft). */
function drawLongBone(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  halfW: number,
  fill: string,
  stroke: string,
  shadeAlpha: number,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.8) {
    // Heavily foreshortened end-on bone view: rounded articular condyle
    ctx.beginPath();
    ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, halfW * 1.05, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.34;
    ctx.stroke();
    return;
  }

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const baseW = halfW * 1.18;
  const midW = halfW * 0.68;
  const tipW = halfW * 1.04;
  const mx = (x0 + x1) * 0.5;
  const my = (y0 + y1) * 0.5;

  ctx.beginPath();
  ctx.moveTo(x0 + nx * baseW, y0 + ny * baseW);
  ctx.quadraticCurveTo(mx + nx * midW, my + ny * midW, x1 + nx * tipW, y1 + ny * tipW);
  ctx.arc(x1, y1, tipW, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
  ctx.quadraticCurveTo(mx - nx * midW, my - ny * midW, x0 - nx * baseW, y0 - ny * baseW);
  ctx.arc(x0, y0, baseW, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();

  // Subtle depth tint when bone lifts out of the palm plane
  if (shadeAlpha > 0.01) {
    ctx.fillStyle = `rgba(23, 41, 89, ${Math.min(0.28, shadeAlpha).toFixed(3)})`;
    ctx.fill();
  }

  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.34;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Medullary axis hairline on long shafts for botanical/anatomical engraving feel
  if (len > 7) {
    ctx.beginPath();
    ctx.moveTo(x0 + ux * 2.2, y0 + uy * 2.2);
    ctx.lineTo(x1 - ux * 2.2, y1 - uy * 2.2);
    ctx.strokeStyle = stroke;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 0.22;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export default function HandSkeleton({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [gesture, setGesture] = useState<GestureId | 'custom'>('open');
  const [targets, setTargets] = useState<readonly number[]>(() => [...GESTURES.open]);

  const uvRef = useRef(isUv);
  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);

  // Spring state for all 5 fingers (imperative — zero React re-renders during motion)
  const springRef = useRef({
    pos: [0, 0, 0, 0, 0],
    vel: [0, 0, 0, 0, 0],
    target: [0, 0, 0, 0, 0],
  });
  const rafRef = useRef<number | null>(null);
  const selectedFingerRef = useRef<number>(-1);

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(18, Math.max(3, pxPerMm * dpr));
    const targetW = Math.round(HAND_W * scale);
    const targetH = Math.round(HAND_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, HAND_W, HAND_H);

    const uv = uvRef.current;
    const flexes = springRef.current.pos;
    const boneFill = uv ? '#15285f' : PAPER;
    const boneTint = uv ? '#1a3275' : TINT.paperSoft;
    const boneStroke = uv ? PAPER : INK.navy;
    const tendonColor = uv ? TINT.blueSoft : INK.blue;

    // 1. Distal radius (left) & ulna (right) forearm bone ends framing the wrist
    drawLongBone(ctx, 41.5, 127.5, 43.5, 108.5, 4.9, boneTint, boneStroke, 0);
    drawLongBone(ctx, 62.0, 127.5, 60.5, 108.5, 3.6, boneTint, boneStroke, 0);

    // 2. Eight carpal bones
    for (let i = 0; i < CARPALS.length; i += 1) {
      const c = CARPALS[i];
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate((c.rot * Math.PI) / 180);
      ctx.beginPath();
      ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = boneFill;
      ctx.fill();
      ctx.strokeStyle = boneStroke;
      ctx.lineWidth = 0.3;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Five metacarpals forming the skeletal palm fan
    for (let i = 0; i < FINGERS.length; i += 1) {
      const f = FINGERS[i];
      drawLongBone(ctx, f.carpal[0], f.carpal[1], f.mcp[0], f.mcp[1], f.widths[0] * 1.05, boneFill, boneStroke, 0);
    }

    // 4. Articulated phalanges (proximal → middle → distal) + flexor tendons + annular pulleys
    for (let i = 0; i < FINGERS.length; i += 1) {
      const f = FINGERS[i];
      const flex = flexes[i];
      const kin = solveFinger(f, flex);

      // Draw flexor tendon cable first underneath carpal ligament, then over bones
      const pullShift = Math.min(8.5, kin.excursionMm * 0.34);
      const wristAnchorY = 123 + pullShift;

      ctx.beginPath();
      ctx.moveTo(f.tunnelX, wristAnchorY);
      ctx.lineTo(f.tunnelX, 102);
      ctx.quadraticCurveTo(f.carpal[0], 86, f.mcp[0], f.mcp[1]);
      for (const seg of kin.segments) {
        ctx.lineTo(seg.x1, seg.y1);
      }
      ctx.strokeStyle = tendonColor;
      ctx.lineWidth = flex > 0.08 ? 0.72 : 0.48;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Phalanx bones
      for (let s = 0; s < kin.segments.length; s += 1) {
        const seg = kin.segments[s];
        const elevationShade = Math.max(0, (seg.z0 + seg.z1) * 0.0045);
        drawLongBone(ctx, seg.x0, seg.y0, seg.x1, seg.y1, seg.width, boneFill, boneStroke, elevationShade);

        // Annular A1–A4 tendon pulley band wrapping the middle of each phalanx
        const mx = (seg.x0 + seg.x1) * 0.5;
        const my = (seg.y0 + seg.y1) * 0.5;
        const dx = seg.x1 - seg.x0;
        const dy = seg.y1 - seg.y0;
        const len = Math.hypot(dx, dy);
        if (len > 3.5) {
          const nx = (-dy / len) * (seg.width * 0.92);
          const ny = (dx / len) * (seg.width * 0.92);
          ctx.beginPath();
          ctx.moveTo(mx - nx, my - ny);
          ctx.lineTo(mx + nx, my + ny);
          ctx.strokeStyle = flex > 0.15 ? INK.blue : TINT.muted;
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      }

      // Tendon overlay along phalanges so the pulling cord visibly tracks the curl
      ctx.beginPath();
      ctx.moveTo(f.mcp[0], f.mcp[1]);
      for (const seg of kin.segments) {
        ctx.lineTo(seg.x1, seg.y1);
      }
      ctx.strokeStyle = selectedFingerRef.current === i ? INK.lime : tendonColor;
      ctx.lineWidth = 0.52;
      ctx.stroke();

      // Wrist tendon bead (slides visibly down as tendon retracts)
      ctx.beginPath();
      ctx.arc(f.tunnelX, wristAnchorY, 1.35, 0, Math.PI * 2);
      ctx.fillStyle = flex > 0.12 ? (selectedFingerRef.current === i ? INK.lime : INK.blue) : PAPER;
      ctx.fill();
      ctx.strokeStyle = boneStroke;
      ctx.lineWidth = 0.3;
      ctx.stroke();

      // Distal fingertip pad marker (highlights active single flexed finger in lime)
      const isHighlight = selectedFingerRef.current === i && flex > 0.1;
      ctx.beginPath();
      ctx.arc(kin.tip.x, kin.tip.y, isHighlight ? 1.85 : 1.15, 0, Math.PI * 2);
      ctx.fillStyle = isHighlight ? INK.lime : uv ? TINT.blueSoft : INK.blue;
      ctx.fill();
      ctx.strokeStyle = boneStroke;
      ctx.lineWidth = 0.25;
      ctx.stroke();
    }

    // 5. Transverse carpal ligament (flexor retinaculum) bridging across the carpal tunnel
    ctx.beginPath();
    ctx.moveTo(35.5, 99.5);
    ctx.quadraticCurveTo(51.5, 96.5, 67.5, 100);
    ctx.lineTo(66.5, 108.5);
    ctx.quadraticCurveTo(51.5, 106, 36.8, 108);
    ctx.closePath();
    ctx.fillStyle = uv ? 'rgba(12, 74, 234, 0.35)' : 'rgba(238, 241, 249, 0.88)';
    ctx.fill();
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.34;
    ctx.stroke();
    // Fine collagen fiber striations across the retinaculum
    ctx.beginPath();
    for (const dy of [2.2, 4.4, 6.6]) {
      ctx.moveTo(37.5, 99.5 + dy);
      ctx.quadraticCurveTo(51.5, 97 + dy, 65.5, 100 + dy);
    }
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.fieldLine;
    ctx.lineWidth = 0.22;
    ctx.stroke();

    // 6. UV mode: Median Nerve branching through the carpal tunnel into thumb, index, middle, radial ring
    if (uv) {
      ctx.save();
      ctx.strokeStyle = INK.lime;
      ctx.fillStyle = INK.lime;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Main median trunk entering wrist through carpal tunnel
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(51.5, 132);
      ctx.lineTo(51.5, 101);
      ctx.quadraticCurveTo(50.5, 86, 48.5, 76);
      ctx.stroke();

      // Digital sensory branches into innervated digits (thumb, index, middle, radial ring)
      ctx.lineWidth = 0.68;
      for (let i = 0; i < FINGERS.length; i += 1) {
        const f = FINGERS[i];
        if (f.medianNerve === 'none') continue;
        const kin = solveFinger(f, flexes[i]);
        const offsetX = f.medianNerve === 'radial-half' ? -1.4 : 0;
        ctx.beginPath();
        ctx.moveTo(48.5, 76);
        ctx.quadraticCurveTo(f.mcp[0] + offsetX, f.mcp[1] + 8, f.mcp[0] + offsetX, f.mcp[1]);
        for (const seg of kin.segments) {
          ctx.lineTo(seg.x1 + offsetX, seg.y1);
        }
        ctx.stroke();

        // Glowing cutaneous innervation tip halo
        ctx.beginPath();
        ctx.arc(kin.tip.x + offsetX, kin.tip.y, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (readoutRef.current) {
      const exc = totalExcursionMm(flexes);
      const reading = `ΔL ${exc.toFixed(1)}\u2009mm · 27`;
      if (readoutRef.current.textContent !== reading) readoutRef.current.textContent = reading;
    }

    canvasPainted(canvas);
  }, [pxPerMm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    springRef.current.target = [...targets];
    if (!active || reducedMotion) {
      stopLoop();
      springRef.current.pos = [...targets];
      springRef.current.vel = [0, 0, 0, 0, 0];
      draw();
      return;
    }

    if (rafRef.current !== null) return;
    let last = performance.now();
    const { stiffness, damping } = SPRING.settle;

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      const s = springRef.current;
      let moving = false;

      for (let i = 0; i < 5; i += 1) {
        const diff = s.target[i] - s.pos[i];
        const acc = stiffness * diff - damping * s.vel[i];
        s.vel[i] += acc * dt;
        s.pos[i] += s.vel[i] * dt;
        if (Math.abs(diff) > 0.002 || Math.abs(s.vel[i]) > 0.008) {
          moving = true;
        } else {
          s.pos[i] = s.target[i];
          s.vel[i] = 0;
        }
      }

      draw();
      if (moving) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, draw, reducedMotion, stopLoop, targets]);

  useEffect(() => {
    draw();
  }, [draw, isUv]);

  useEffect(() => stopLoop, [stopLoop]);

  const toggleFinger = (index: number) => {
    selectedFingerRef.current = index;
    setGesture('custom');
    setTargets((prev) => prev.map((v, i) => (i === index ? (v > 0.45 ? 0 : 0.95) : v)));
  };

  const selectGesture = (id: GestureId) => {
    selectedFingerRef.current = id === 'pinch' ? 1 : -1;
    setGesture(id);
    setTargets([...GESTURES[id]]);
  };

  const paperBg = isUv ? INK.navy : PAPER;
  const borderCol = isUv ? TINT.blueSoft : INK.navy;

  // Hit zones centered on each finger's resting corridor (all ≥ 13 × 34 mm → ≥ 43 px at 1280×720)
  const fingerZones: ReadonlyArray<{ left: number; top: number; w: number; h: number }> = [
    { left: 1, top: 44, w: 23, h: 38 }, // thumb
    { left: 25, top: 10, w: 18, h: 48 }, // index
    { left: 43, top: 2, w: 17, h: 52 }, // middle
    { left: 60, top: 9, w: 17, h: 49 }, // ring
    { left: 77, top: 24, w: 22, h: 44 }, // pinky
  ];

  return (
    <div
      style={{
        position: 'relative',
        width: HAND_W * MM,
        height: HAND_H * MM,
        color: isUv ? PAPER : INK.navy,
        userSelect: 'none',
      }}
    >
      {/* Dynamic skeletal hand canvas with organic drop shadow straight on the table */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: HAND_W * MM,
          height: HAND_H * MM,
          display: 'block',
          pointerEvents: 'none',
          filter: BODY_SHADOW_FILTER,
        }}
      />

      {/* Five transparent accessible finger hit targets so clicking any bone curls its tendon */}
      {FINGERS.map((f, idx) => {
        const z = fingerZones[idx];
        const flexed = targets[idx] > 0.45;
        return (
          <button
            key={f.id}
            type="button"
            data-nodrag
            className="hoja-hand-finger"
            aria-pressed={flexed}
            aria-label={label(
              `${f.es}: ${flexed ? 'flexionado' : 'extendido'}. Pulsa para tirar del tendón.`,
              `${f.en}: ${flexed ? 'flexed' : 'extended'}. Press to pull its tendon.`,
            )}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => toggleFinger(idx)}
            style={{
              position: 'absolute',
              left: z.left * MM,
              top: z.top * MM,
              width: z.w * MM,
              height: z.h * MM,
              background: 'transparent',
              border: 0,
              padding: 0,
              cursor: 'pointer',
              borderRadius: 4 * MM,
            }}
          />
        );
      })}

      {/* Minimal anatomical wrist specimen cuff (bottom bar for pose selection + excursion readout) */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 2 * MM,
          right: 2 * MM,
          bottom: 0.5 * MM,
          background: paperBg,
          border: `${0.3 * MM}px solid ${borderCol}`,
          padding: `${1.5 * MM}px ${2.2 * MM}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5 * MM,
          boxShadow: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            fontFamily: FONT.code,
            fontSize: pt(9.8) * MM,
            lineHeight: 1.1,
          }}
        >
          <span style={{ color: isUv ? INK.lime : TINT.muted }}>
            {isUv ? label('NERVIO MEDIANO', 'MEDIAN NERVE') : label('TÚNEL CARPIANO', 'CARPAL TUNNEL')}
          </span>
          <output
            ref={readoutRef}
            aria-live="off"
            style={{ color: isUv ? PAPER : INK.navy, fontVariantNumeric: 'tabular-nums' }}
          >
            {`ΔL ${totalExcursionMm(targets).toFixed(1)}\u2009mm · 27`}
          </output>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.4 * MM }}>
          {GESTURE_BUTTONS.map((btn) => {
            const selected = gesture === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                className="hoja-printed-tab hoja-hand-btn"
                aria-pressed={selected}
                onClick={() => selectGesture(btn.id)}
                style={{
                  minHeight: 7.6 * MM,
                  padding: `0 ${0.8 * MM}px`,
                  fontSize: pt(9.8) * MM,
                  background: selected ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
                  borderColor: selected ? (isUv ? INK.lime : INK.blue) : borderCol,
                  color: selected ? (isUv ? INK.lime : INK.blue) : isUv ? PAPER : INK.navy,
                }}
              >
                {lang === 'es' ? btn.es : btn.en}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
