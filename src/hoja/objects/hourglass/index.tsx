// Laboratory hourglass — 60 × 120 mm, Beverloo granular discharge tuned to
// 60.0 s, 34° angle-of-repose lower heap, draining upper crater, and fine
// navy/ultramarine stippled sand inside borosilicate glass and machined metal.

import '../kit/object-style.css';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { mulberry32 } from '../../../lib/world/rng';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';
import type { ObjectProps } from '../types';
import {
  BULB_BOT_Y,
  BULB_TOP_Y,
  CAP_H,
  DEFAULT_BEVERLOO,
  HG_CX,
  HG_H,
  HG_W,
  NECK_Y,
  TAN_REPOSE,
  glassPath,
  innerRadiusAt,
  lowerHeapApexY,
  lowerSurfaceY,
  outerRadiusAt,
  remainingSeconds,
  stepSandFraction,
  upperCraterGeometry,
  upperSurfaceY,
} from './beverloo';

type StippleGrain = {
  x: number;
  y: number;
  r: number;
  absX: number;
  relativeX: number;
  /** 0..1 tone threshold used to modulate grain density under top-left light. */
  tone: number;
  ink: 'navy' | 'blue' | 'soft';
};

function buildStippleField(): StippleGrain[] {
  const rand = mulberry32(34_60_1961);
  const grains: StippleGrain[] = [];
  // Stratified jittered sampling inside the glass silhouette for clean,
  // artifact-free stippling at every zoom (from fit to 10 px/mm).
  const stepX = 0.88;
  const stepY = 0.88;
  for (let y = BULB_TOP_Y + 0.5; y <= BULB_BOT_Y - 0.5; y += stepY) {
    const maxR = innerRadiusAt(y) - 0.4;
    if (maxR <= 0.3) continue;
    for (let dx = -maxR; dx <= maxR; dx += stepX) {
      const gx = HG_CX + dx + (rand() - 0.5) * stepX * 0.85;
      const gy = y + (rand() - 0.5) * stepY * 0.85;
      const radius = innerRadiusAt(gy);
      const absX = Math.abs(gx - HG_CX);
      if (absX > radius - 0.35) continue;
      const p = rand();
      const ink: StippleGrain['ink'] = p < 0.44 ? 'navy' : p < 0.86 ? 'blue' : 'soft';
      grains.push({
        x: gx,
        y: gy,
        r: 0.22 + rand() * 0.17,
        absX,
        relativeX: (gx - HG_CX) / Math.max(1, radius),
        tone: rand(),
        ink,
      });
    }
  }
  return grains;
}

const STIPPLE_GRAINS = buildStippleField();

function buildSpecularArc(topHalf: boolean, inset: number): string {
  const yStart = topHalf ? BULB_TOP_Y + 4 : NECK_Y + 6;
  const yEnd = topHalf ? NECK_Y - 7 : BULB_BOT_Y - 5;
  const pts: string[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = yStart + (yEnd - yStart) * t;
    const x = HG_CX - outerRadiusAt(y) + inset;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

export default function Hourglass({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const awake = useAwake('hourglass', active);
  const pxRef = useRef(pxPerMm);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);
  const lastDrawRef = useRef(0);
  const uid = useId().replace(/:/g, '');
  const metalHatchId = `hg-metal-${uid}`;
  const rodHatchId = `hg-rod-${uid}`;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Start partway through a run (65% upper, 35% lower) so both the draining
  // crater and the 34° lower heap are immediately visible on first load.
  const fractionRef = useRef(0.65);
  const [displaySec, setDisplaySec] = useState(() => remainingSeconds(0.65));
  const [isFlowing, setIsFlowing] = useState(true);
  const flowRef = useRef(true);
  const [reversing, setReversing] = useState(false);
  const reverseUntilRef = useRef(0);

  // 180° spring flip state: turns 0 → +90, swaps bulbs cleanly at symmetry
  // point (-90° ≡ +90°), then settles smoothly from -90 → 0°.
  const [angleDeg, setAngleDeg] = useState(0);
  const flipRef = useRef({ angle: 0, v: 0, target: 0, pendingSwap: false });

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const simTimeRef = useRef(0);
  const lastReadoutSecRef = useRef(displaySec);
  const shakeRef = useRef({ last: 0, dir: 0, count: 0, cooldown: 0 });

  const outerGlassD = useMemo(() => glassPath(true), []);
  const innerGlassD = useMemo(() => glassPath(false), []);
  const specTop1 = useMemo(() => buildSpecularArc(true, 2.3), []);
  const specTop2 = useMemo(() => buildSpecularArc(true, 4.1), []);
  const specBot1 = useMemo(() => buildSpecularArc(false, 2.3), []);
  const specBot2 = useMemo(() => buildSpecularArc(false, 4.1), []);

  // Draw granular stippled sand onto DPR-aware canvas (in mm coordinates)
  const drawSand = useCallback(
    (fTop: number, timeSec: number, rev: boolean, tilted = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      // Scale canvas pixels to pxPerMm × dpr, capped to keep 60 fps fast
      const scale = Math.min(28, Math.max(4, pxPerMm * dpr));
      const targetW = Math.round(HG_W * scale);
      const targetH = Math.round(HG_H * scale);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, HG_W, HG_H);

      const fBot = Math.max(0, Math.min(1, 1 - fTop));
      const crater = upperCraterGeometry(fTop);
      const rimR = innerRadiusAt(crater.rimY);
      const apexY = lowerHeapApexY(fBot);

      // 1. Subtle sand-mass under-tint so contour edges read crisply at small zoom
      if (fTop > 0) {
        ctx.save();
        ctx.beginPath();
        const steps = 28;
        ctx.moveTo(HG_CX - rimR, crater.rimY);
        // Upper crater V-surface from left wall to centre to right wall
        for (let i = 0; i <= 16; i += 1) {
          const x = HG_CX - rimR + (2 * rimR * i) / 16;
          const sy = upperSurfaceY(Math.abs(x - HG_CX), crater.rimY, crater.craterTan, rimR);
          ctx.lineTo(x, sy);
        }
        // Right glass wall down to neck
        for (let i = 0; i <= steps; i += 1) {
          const y = crater.rimY + ((NECK_Y - crater.rimY) * i) / steps;
          ctx.lineTo(HG_CX + innerRadiusAt(y), y);
        }
        // Left glass wall back up to rim
        for (let i = steps; i >= 0; i -= 1) {
          const y = crater.rimY + ((NECK_Y - crater.rimY) * i) / steps;
          ctx.lineTo(HG_CX - innerRadiusAt(y), y);
        }
        ctx.closePath();
        ctx.fillStyle = TINT.selectedSoft;
        ctx.fill();
        ctx.restore();
      }

      if (fBot > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(HG_CX, apexY);
        // Both flanks are clipped against the bulb; the base narrows
        // naturally while a small heap is still short of the glass walls.
        for (const side of [1, -1]) {
          for (let i = 0; i <= 24; i += 1) {
            const k = (side === 1 ? i : 24 - i) / 24;
            const y = apexY + (BULB_BOT_Y - apexY) * k;
            const heapR = Math.min((y - apexY) / TAN_REPOSE, innerRadiusAt(y));
            ctx.lineTo(HG_CX + side * heapR, y);
          }
        }
        ctx.closePath();
        ctx.fillStyle = TINT.selectedSoft;
        ctx.fill();
        ctx.restore();
      }

      // 2. Fine granular stippling inside upper crater body and lower 34° heap
      const flowShift = fTop > 0.002 ? (timeSec * (rev ? -1.4 : 1.4)) % 1 : 0;
      let lastInk: string | undefined;

      for (let i = 0; i < STIPPLE_GRAINS.length; i += 1) {
        const g = STIPPLE_GRAINS[i];
        const { absX, relativeX } = g;
        let inside = false;
        let shadeBoost = 0;

        if (g.y < NECK_Y && fTop > 0.002) {
          const sy = upperSurfaceY(absX, crater.rimY, crater.craterTan, rimR);
          if (g.y >= sy) {
            inside = true;
            // Right side & near crater bottom are shaded from top-left light
            const nearSurface = g.y - sy < 2.2 ? 0.14 : 0;
            shadeBoost = relativeX * 0.24 + nearSurface;
          }
        } else if (g.y > NECK_Y && fBot > 0.002) {
          const sy = lowerSurfaceY(absX, apexY);
          if (g.y >= sy) {
            inside = true;
            // Right slope of 34° cone faces away from top-left LIGHT → denser navy stipple
            shadeBoost = relativeX * 0.28 + (g.y - apexY) * 0.003;
          }
        }

        if (!inside) continue;
        // Density modulation from light direction (pure stippling, no gradients)
        const threshold = 0.78 + shadeBoost;
        if (g.tone > threshold) continue;

        const ink =
          g.ink === 'navy'
            ? INK.navy
            : g.ink === 'blue'
              ? rev
                ? INK.navy
                : INK.blue
              : TINT.blueSoft;
        if (ink !== lastInk) {
          ctx.fillStyle = ink;
          lastInk = ink;
        }

        // Subtle downward creep on upper centre grains while flowing
        const creepY =
          g.y < NECK_Y && fTop > 0.002 && absX < 4.5
            ? Math.min(NECK_Y - 0.3, g.y + flowShift * 0.55)
            : g.y;

        ctx.beginPath();
        ctx.arc(g.x, creepY, g.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Delicate granular surface rim & dense crest grains (organic, never heavy)
      ctx.lineWidth = 0.14;
      ctx.strokeStyle = INK.navy;
      ctx.globalAlpha = 0.42;
      if (fTop > 0.004) {
        ctx.beginPath();
        for (let i = 0; i <= 18; i += 1) {
          const x = HG_CX - rimR + (2 * rimR * i) / 18;
          const sy = upperSurfaceY(Math.abs(x - HG_CX), crater.rimY, crater.craterTan, rimR);
          if (i === 0) ctx.moveTo(x, sy);
          else ctx.lineTo(x, sy);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        // Stipple a crisp rim of individual grains along the funnel slope
        for (let i = 1; i < 24; i += 1) {
          const x = HG_CX - rimR + (2 * rimR * i) / 24;
          const sy = upperSurfaceY(Math.abs(x - HG_CX), crater.rimY, crater.craterTan, rimR);
          ctx.fillStyle = i % 2 === 0 ? INK.navy : INK.blue;
          ctx.beginPath();
          ctx.arc(x, sy + 0.28, 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (fBot > 0.004) {
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        let started = false;
        for (let i = -20; i <= 20; i += 1) {
          const dx = (i / 20) * 18.2;
          const sy = lowerSurfaceY(Math.abs(dx), apexY);
          const wallR = innerRadiusAt(sy);
          if (Math.abs(dx) <= wallR + 0.15) {
            const x = HG_CX + Math.sign(dx) * Math.min(Math.abs(dx), wallR);
            if (!started) {
              ctx.moveTo(x, sy);
              started = true;
            } else {
              ctx.lineTo(x, sy);
            }
          }
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        // Stipple grains along the 34° slip face
        for (let i = -18; i <= 18; i += 1) {
          const dx = (i / 18) * 17.8;
          const sy = lowerSurfaceY(Math.abs(dx), apexY);
          const wallR = innerRadiusAt(sy) - 0.3;
          if (Math.abs(dx) <= wallR) {
            ctx.fillStyle = i >= 0 ? INK.navy : INK.blue;
            ctx.beginPath();
            ctx.arc(HG_CX + dx, sy + 0.26, 0.24, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;

      // 4. Falling granular jet (accelerating free-fall dots) + apex saltation
      const canFlow = !tilted && (rev ? fTop < 0.998 : fTop > 0.0005);
      const jetLen = Math.max(0, apexY - NECK_Y);
      if (canFlow && jetLen > 0.6) {
        // Fine central core thread
        ctx.strokeStyle = rev ? INK.navy : INK.blue;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(HG_CX, NECK_Y - 0.5);
        ctx.lineTo(HG_CX, apexY + 0.3);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // 30 discrete falling grains under gravity acceleration y ∝ u²
        const streamCount = 30;
        for (let i = 0; i < streamCount; i += 1) {
          const phase = (i / streamCount + timeSec * (rev ? -1.85 : 1.85)) % 1;
          const u = phase < 0 ? phase + 1 : phase;
          // Free fall: y = neck + (0.28u + 0.72u²) * jetLen
          const y = NECK_Y + (0.28 * u + 0.72 * u * u) * jetLen;
          const jitterX = Math.sin(i * 12.7 + timeSec * 19) * (0.36 + u * 0.28);
          ctx.fillStyle = i % 3 === 0 ? INK.navy : INK.blue;
          ctx.beginPath();
          ctx.arc(HG_CX + jitterX, y, 0.24 + (i % 2) * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bouncing saltation grains rolling down the 34° slip face
        if (!rev && fBot > 0.005) {
          for (let i = 0; i < 12; i += 1) {
            const p = (i / 12 + timeSec * 1.15) % 1;
            const side = i % 2 === 0 ? 1 : -1;
            const dist = p * Math.min(8.5, (BULB_BOT_Y - apexY) / Math.tan((34 * Math.PI) / 180));
            const hop = Math.sin(p * Math.PI) * 0.75 * (1 - p);
            const sx = HG_CX + side * dist;
            const sy = lowerSurfaceY(dist, apexY) - hop - 0.2;
            if (Math.abs(sx - HG_CX) < innerRadiusAt(sy) - 0.4) {
              ctx.fillStyle = i % 2 === 0 ? INK.navy : INK.blue;
              ctx.beginPath();
              ctx.arc(sx, sy, 0.24, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      canvasPainted(canvas);
    },
    [pxPerMm],
  );

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAmbientFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (!awake || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const seconds = Math.max(0, (ts - prev) / 1000);
      const dt = Math.min(0.05, seconds);
      simTimeRef.current += dt;

      let keepGoing = false;

      // 1. Step 180° flip spring
      const fl = flipRef.current;
      const dist = fl.target - fl.angle;
      if (Math.abs(dist) > 0.08 || Math.abs(fl.v) > 0.2) {
        const { stiffness, damping } = SPRING.fold;
        const accel = stiffness * dist - damping * fl.v;
        fl.v += accel * dt;
        fl.angle += fl.v * dt;

        // Crossing 90°: swap upper/lower sand seamlessly due to 180° symmetry
        if (fl.pendingSwap && fl.angle >= 90) {
          fl.pendingSwap = false;
          fl.angle -= 180;
          fl.target -= 180;
          const prevF = fractionRef.current;
          fractionRef.current = 1 - prevF;
        }

        if (!fl.pendingSwap && Math.abs(fl.target - fl.angle) < 0.12 && Math.abs(fl.v) < 0.4) {
          fl.angle = 0;
          fl.target = 0;
          fl.v = 0;
        } else {
          keepGoing = true;
        }
        setAngleDeg(fl.angle);
      }

      // 2. Step Beverloo granular discharge (pause only during rapid mid-turn)
      const nowMs = performance.now();
      const isRev = reverseUntilRef.current > nowMs;
      if (!isRev && reverseUntilRef.current !== 0) {
        reverseUntilRef.current = 0;
        setReversing(false);
      }

      const turningHard = Math.abs(fl.angle) > 45;
      if (!turningHard) {
        const nextF = stepSandFraction(fractionRef.current, seconds, DEFAULT_BEVERLOO, isRev);
        fractionRef.current = nextF;
        if (isRev || nextF > 0) {
          keepGoing = true;
        }
      } else {
        keepGoing = true;
      }

      // Update numeric readout smoothly (~10 Hz to avoid unnecessary DOM churn)
      const sec = remainingSeconds(fractionRef.current, DEFAULT_BEVERLOO);
      const refreshReadout = Math.abs(sec - lastReadoutSecRef.current) >= (reducedMotion ? 0.25 : 0.09) || (sec === 0 && lastReadoutSecRef.current !== 0);
      if (refreshReadout) {
        lastReadoutSecRef.current = sec;
        setDisplaySec(sec);
      }
      const flowingNow = isRev || fractionRef.current > 0;
      if (flowRef.current !== flowingNow) {
        flowRef.current = flowingNow;
        setIsFlowing(flowingNow);
      }

      // Draw sand canvas (hide vertical falling jet while tilted > 18° mid-flip).
      // Pace redraws when shrunk on the distant full table; stay full-rate up close or under the loupe.
      const minInterval = pxRef.current < 1.2 && Math.abs(fl.angle) <= 0.1 ? 50 : 0;
      if ((!reducedMotion && nowMs - lastDrawRef.current >= minInterval) || refreshReadout) {
        lastDrawRef.current = nowMs;
        drawSand(fractionRef.current, reducedMotion ? 0 : simTimeRef.current, isRev, Math.abs(fl.angle) > 18);
      }

      if (keepGoing && awake) {
        rafRef.current = requestAmbientFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAmbientFrame(tick);
  }, [awake, drawSand, reducedMotion, stopLoop]);

  // Initial paint + pause/resume strictly on `awake` and `pxPerMm`
  useEffect(() => {
    drawSand(fractionRef.current, simTimeRef.current, reverseUntilRef.current > performance.now());
    if (!awake) {
      stopLoop();
      return;
    }
    if (fractionRef.current > 0 || flipRef.current.pendingSwap || Math.abs(flipRef.current.angle) > 0.1) {
      ensureLoop();
    }
    return stopLoop;
  }, [awake, drawSand, ensureLoop, pxPerMm, stopLoop]);

  const flip = useCallback(() => {
    table.emit({
      type: 'custom',
      name: 'hourglass-flip',
      detail: { remainingSec: Number(remainingSeconds(1 - fractionRef.current).toFixed(1)) },
    });

    if (reducedMotion) {
      const prevF = fractionRef.current;
      fractionRef.current = 1 - prevF;
      const sec = remainingSeconds(fractionRef.current);
      lastReadoutSecRef.current = sec;
      setDisplaySec(sec);
      flowRef.current = fractionRef.current > 0;
      setIsFlowing(flowRef.current);
      drawSand(fractionRef.current, simTimeRef.current, false);
      if (active && fractionRef.current > 0) ensureLoop();
      return;
    }

    const fl = flipRef.current;
    // Interruptible flip: re-target another 180° turn seamlessly
    if (fl.pendingSwap) {
      fl.target = 180;
    } else {
      fl.pendingSwap = true;
      fl.target = 180;
      fl.v = Math.max(fl.v, 160);
    }
    ensureLoop();
  }, [active, drawSand, ensureLoop, reducedMotion, table]);

  // Quiet easter egg from the old hourglass: brisk shake briefly reverses entropy
  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (reducedMotion || !active) return;
      const now = performance.now();
      const s = shakeRef.current;
      const dir = Math.sign(e.movementX);
      if (dir !== 0 && dir !== s.dir) {
        if (now - s.last < 240) s.count += 1;
        else s.count = 0;
        s.dir = dir;
        s.last = now;
      }
      if (s.count >= 6 && now - s.cooldown > 8000 && fractionRef.current < 0.95) {
        s.cooldown = now;
        s.count = 0;
        reverseUntilRef.current = now + 3600;
        setReversing(true);
        table.emit({ type: 'custom', name: 'hourglass-entropy-reverse' });
        ensureLoop();
      }
    },
    [active, ensureLoop, reducedMotion, table],
  );

  const formattedSec = `${displaySec.toFixed(1).padStart(4, '0')}\u2009s`;

  return (
    <button
      type="button"
      onClick={flip}
      onPointerMove={onPointerMove}
      aria-label={
        lang === 'es'
          ? `Reloj de arena. Quedan ${displaySec.toFixed(0)} segundos. Pulsa para darle la vuelta.`
          : `Hourglass. ${displaySec.toFixed(0)} seconds remaining. Click or press space to turn over.`
      }
      style={{
        position: 'relative',
        width: HG_W * MM,
        height: HG_H * MM,
        padding: 0,
        border: 0,
        background: 'transparent',
        cursor: 'pointer',
        display: 'block',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: HG_W * MM,
          height: HG_H * MM,
          transform: `rotate(${angleDeg.toFixed(2)}deg)`,
          transformOrigin: '50% 50%',
        }}
      >
        {/* Back glass silhouette & machined metal frame behind sand */}
        <svg
          width={HG_W * MM}
          height={HG_H * MM}
          viewBox={`0 0 ${HG_W} ${HG_H}`}
          style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER }}
        >
          <defs>
            {/* Fine horizontal brushed-metal hatching for end caps */}
            <pattern id={metalHatchId} width="4" height="0.85" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0.4" x2="4" y2="0.4" stroke={TINT.fieldLine} strokeWidth={0.25} />
            </pattern>
            {/* Fine vertical hatching for machined cylindrical tie-rods */}
            <pattern id={rodHatchId} width="0.7" height="4" patternUnits="userSpaceOnUse">
              <line x1="0.35" y1="0" x2="0.35" y2="4" stroke={TINT.muted} strokeOpacity="0.4" strokeWidth={0.25} />
            </pattern>
          </defs>

          {/* Borosilicate glass body background (wall tint + clean inner chamber) */}
          <path d={outerGlassD} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
          <path d={innerGlassD} fill={PAPER} stroke={TINT.fieldLine} strokeWidth={0.25} />

          {/* Left and right precision cylindrical metal tie-rods */}
          {[5.2, HG_W - 5.2].map((rx, idx) => (
            <g key={idx}>
              <rect
                x={rx - 1.35}
                y={CAP_H}
                width={2.7}
                height={HG_H - CAP_H * 2}
                fill={TINT.paperSoft}
                stroke={INK.navy}
                strokeWidth={0.25}
              />
              <rect
                x={rx - 1.35}
                y={CAP_H}
                width={2.7}
                height={HG_H - CAP_H * 2}
                fill={`url(#${rodHatchId})`}
              />
              {/* Top-left specular highlight along cylindrical rod */}
              <line
                x1={rx - 0.65}
                y1={CAP_H + 0.5}
                x2={rx - 0.65}
                y2={HG_H - CAP_H - 0.5}
                stroke={PAPER}
                strokeWidth={0.45}
              />
              {/* Shaded right edge of rod */}
              <line
                x1={rx + 0.85}
                y1={CAP_H + 0.5}
                x2={rx + 0.85}
                y2={HG_H - CAP_H - 0.5}
                stroke={INK.navy}
                strokeOpacity={0.22}
                strokeWidth={0.4}
              />
              {/* Knurled brass/steel seating collars top & bottom */}
              {[CAP_H, HG_H - CAP_H - 2.2].map((cy, cIdx) => (
                <rect
                  key={cIdx}
                  x={rx - 1.95}
                  y={cy}
                  width={3.9}
                  height={2.2}
                  rx={0.35}
                  fill={PAPER}
                  stroke={INK.navy}
                  strokeWidth={0.25}
                />
              ))}
            </g>
          ))}
        </svg>

        {/* Live DPR-aware stippled granular sand canvas */}
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: HG_W * MM,
            height: HG_H * MM,
            display: 'block',
            pointerEvents: 'none',
          }}
        />

        {/* Foreground glass reflections, timing graduations, and machined end-caps */}
        <svg
          width={HG_W * MM}
          height={HG_H * MM}
          viewBox={`0 0 ${HG_W} ${HG_H}`}
          style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        >
          <defs>
            <pattern id={`${metalHatchId}-fg`} width="4" height="0.85" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0.4" x2="4" y2="0.4" stroke={TINT.fieldLine} strokeWidth={0.25} />
            </pattern>
          </defs>
          {/* Crisp glass outer wall outline & neck constriction detail */}
          <path d={outerGlassD} fill="none" stroke={INK.navy} strokeWidth={0.28} />
          <path d={innerGlassD} fill="none" stroke={INK.navy} strokeOpacity={0.35} strokeWidth={0.25} />

          {/* Blown-glass specular hairline reflections (top-left LIGHT) */}
          <path d={specTop1} fill="none" stroke={PAPER} strokeOpacity={0.85} strokeWidth={0.75} strokeLinecap="round" />
          <path d={specTop2} fill="none" stroke={TINT.blueSoft} strokeOpacity={0.55} strokeWidth={0.25} strokeLinecap="round" />
          <path d={specBot1} fill="none" stroke={PAPER} strokeOpacity={0.85} strokeWidth={0.75} strokeLinecap="round" />
          <path d={specBot2} fill="none" stroke={TINT.blueSoft} strokeOpacity={0.55} strokeWidth={0.25} strokeLinecap="round" />

          {/* Engraved time-graduation ticks etched onto inner-right glass shoulder */}
          {[
            { y: 74, label: '60' },
            { y: 84, label: '45' },
            { y: 94, label: '30' },
            { y: 103, label: '15' },
          ].map((tick) => {
            const xEdge = HG_CX + outerRadiusAt(tick.y);
            return (
              <g key={tick.label}>
                <line x1={xEdge - 2.6} y1={tick.y} x2={xEdge - 0.6} y2={tick.y} stroke={INK.navy} strokeWidth={0.2} />
                <text
                  x={xEdge - 3.3}
                  y={tick.y + 0.6}
                  textAnchor="end"
                  fontFamily={FONT.code}
                  fontSize={pt(7.5)}
                  fill={TINT.muted}
                  stroke={PAPER}
                  strokeWidth={0.9}
                  paintOrder="stroke"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Turned metal seating ferrules clamping the glass bulb into both caps */}
          <rect
            x={HG_CX - 15.8}
            y={CAP_H}
            width={31.6}
            height={1.7}
            rx={0.45}
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <rect
            x={HG_CX - 15.8}
            y={BULB_BOT_Y - 1.7}
            width={31.6}
            height={1.7}
            rx={0.45}
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />

          {/* Orifice collar hairline marks at waist y = 60 */}
          <line x1={HG_CX - 4.8} y1={NECK_Y} x2={HG_CX - 3.0} y2={NECK_Y} stroke={INK.blue} strokeWidth={0.25} />
          <line x1={HG_CX + 3.0} y1={NECK_Y} x2={HG_CX + 4.8} y2={NECK_Y} stroke={INK.blue} strokeWidth={0.25} />

          {/* Top machined metal end-cap (y = 0..10 mm) */}
          <g>
            <rect x={1.2} y={0.125} width={HG_W - 2.4} height={CAP_H - 0.125} rx={1.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
            <rect x={1.5} y={0.4} width={HG_W - 3.0} height={CAP_H - 0.7} rx={1.1} fill={`url(#${metalHatchId}-fg)`} />
            {/* Stepped bevel lip */}
            <line x1={1.6} y1={CAP_H - 2.2} x2={HG_W - 1.6} y2={CAP_H - 2.2} stroke={INK.navy} strokeWidth={0.2} />
            {/* Slotted retaining screw heads aligned with tie-rods */}
            {[5.2, HG_W - 5.2].map((sx, i) => (
              <g key={i}>
                <circle cx={sx} cy={4.6} r={1.85} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
                <line x1={sx - 1.2} y1={4.6 - 0.7} x2={sx + 1.2} y2={4.6 + 0.7} stroke={INK.navy} strokeWidth={0.25} />
              </g>
            ))}
            {/* Engraved top calibration spec */}
            <text
              x={HG_CX}
              y={5.6}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(7.5)}
              fill={INK.navy}
              letterSpacing="0.06em"
            >
              60 s · 34°
            </text>
          </g>

          {/* Bottom machined metal end-cap with live tabular readout (y = 110..120 mm) */}
          <g>
            <rect
              x={1.2}
              y={BULB_BOT_Y}
              width={HG_W - 2.4}
              height={CAP_H - 0.125}
              rx={1.4}
              fill={PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <rect
              x={1.5}
              y={BULB_BOT_Y + 0.3}
              width={HG_W - 3.0}
              height={CAP_H - 0.7}
              rx={1.1}
              fill={`url(#${metalHatchId}-fg)`}
            />
            <line x1={1.6} y1={BULB_BOT_Y + 2.2} x2={HG_W - 1.6} y2={BULB_BOT_Y + 2.2} stroke={INK.navy} strokeWidth={0.2} />
            {[5.2, HG_W - 5.2].map((sx, i) => (
              <g key={i}>
                <circle cx={sx} cy={BULB_BOT_Y + 5.4} r={1.85} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
                <line x1={sx - 1.1} y1={BULB_BOT_Y + 5.4 + 0.8} x2={sx + 1.1} y2={BULB_BOT_Y + 5.4 - 0.8} stroke={INK.navy} strokeWidth={0.25} />
              </g>
            ))}
            {/* Recessed readout pill on bottom cap */}
            <rect
              x={15.5}
              y={BULB_BOT_Y + 3.1}
              width={29}
              height={4.8}
              rx={0.8}
              fill={reversing ? INK.navy : PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            {/* Running lime status LED */}
            <circle
              cx={18.2}
              cy={BULB_BOT_Y + 5.5}
              r={0.9}
              fill={isFlowing ? INK.lime : TINT.line}
              stroke={INK.navy}
              strokeWidth={0.2}
            />
            <text
              x={31.2}
              y={BULB_BOT_Y + 6.45}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(7.5)}
              fontWeight={500}
              fill={reversing ? INK.lime : INK.navy}
            >
              {reversing ? 'S ↓ ?' : formattedSec}
            </text>
          </g>
        </svg>
      </div>
    </button>
  );
}
