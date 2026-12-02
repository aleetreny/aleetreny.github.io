// Rotating planetary Coriolis turntable & synoptic cyclone plate (108 × 122 mm).
//
// Circular Ø 94 mm polar-projection Earth turntable mounted on a lower control
// cradle. Launch a wind parcel from the pole toward any point on the rim and
// toggle between Earth (rotating) and Space (inertial) frames to reveal that
// the curved Coriolis path is a dead-straight inertial line over a spinning planet.

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  coriolisParameterE4,
  inertialPosition,
  rotatingPosition,
  sampleTrajectory,
  screenOmega,
  type Hemisphere,
  type LaunchSpec,
  type RefFrame,
} from './model';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 108 mm
const H = meta.size.h; // 122 mm
const CX = 54;
const CY = 47;
const BEZEL_R = 46;
const DISC_R = 40.5;

const DEFAULT_TARGET = { x: 0, y: 1 };

export default function CoriolisTurntable({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const awake = useAwake('coriolis', active);
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readoutRef = useRef<HTMLOutputElement | null>(null);

  const [hemisphere, setHemisphere] = useState<Hemisphere>('north');
  const [frame, setFrame] = useState<RefFrame>('earth');
  const [omegaMul, setOmegaMul] = useState(1.0);

  const stateRef = useRef({
    hemisphere: 'north' as Hemisphere,
    frame: 'earth' as RefFrame,
    omegaMul: 1.0,
    target: { ...DEFAULT_TARGET },
    flightT: 1.75, // starts showing full iconic curved trajectory at rest!
    flightDur: 1.75,
    flying: false,
    planetAngle: 0,
    cyclonePhase: 0,
  });

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const buildSpec = (): LaunchSpec => {
    const s = stateRef.current;
    return {
      r0: { x: 0, y: 0 },
      target: s.target,
      speed: 0.56,
      hemisphere: s.hemisphere,
      omegaMul: s.omegaMul,
    };
  };

  const syncReadout = useCallback(() => {
    if (!readoutRef.current) return;
    const s = stateRef.current;
    const f = coriolisParameterE4(36, s.hemisphere, s.omegaMul);
    const sign = f > 0 ? '+' : '';
    const text = `ω ${s.omegaMul.toFixed(1)}× · f(36°) ${sign}${f.toFixed(2)}·10⁻⁴\u2009s⁻¹`;
    if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(16, Math.max(4, pxPerMm * dpr));
    const side = DISC_R * 2;
    const target = Math.round(side * scale);
    if (canvas.width !== target || canvas.height !== target) {
      canvas.width = target;
      canvas.height = target;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, side, side);

    const s = stateRef.current;
    const r = DISC_R;
    const spec = buildSpec();
    const omega = screenOmega(s.hemisphere, s.omegaMul);

    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 0.2, 0, Math.PI * 2);
    ctx.clip();

    // Ocean disc background
    ctx.fillStyle = isUv ? '#0d1a3d' : TINT.paperSoft;
    ctx.fillRect(0, 0, side, side);

    // 1. Rotating planetary graticule & stylized latitude rings + schematic continental lobes
    //    In Earth frame the map stays still (rotation = 0); in Space frame the planet spins by planetAngle!
    const mapRot = s.frame === 'space' ? s.planetAngle : 0;

    ctx.save();
    ctx.translate(r, r);
    ctx.rotate(mapRot);

    // Subtle schematic landmass arcs so rotation is unmistakably felt in Space frame!
    ctx.fillStyle = isUv ? 'rgba(12, 74, 234, 0.25)' : PAPER;
    ctx.strokeStyle = isUv ? TINT.blueSoft : TINT.fieldLine;
    ctx.lineWidth = 0.26;
    if (s.hemisphere === 'north') {
      // Schematic Iberia / Europe / North America / Asia arcs around North Pole
      const blobs: Array<[number, number, number, number, number]> = [
        [0, 22, 9.5, 5.2, -0.2],    // Europe & Iberia (near 36°N!)
        [-22, -6, 10.5, 6.2, 0.6],  // North America
        [18, -14, 13.0, 7.2, -0.4], // Eurasia
        [-6, -11, 4.4, 2.8, 0.2],   // Greenland
      ];
      for (const [bx, by, rx, ry, rot] of blobs) {
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Subtle Málaga pinpoint on the 36°N parallel
      ctx.beginPath();
      ctx.arc(-1.8, 24.1, 1.0, 0, Math.PI * 2);
      ctx.fillStyle = isUv ? TINT.blueSoft : INK.navy;
      ctx.fill();
    } else {
      // Antarctica cap + Southern tips (South America, Africa, Australia)
      ctx.beginPath();
      ctx.ellipse(0, 0, 10.5, 8.8, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const blobs: Array<[number, number, number, number, number]> = [
        [-19, 20, 7.2, 10.2, 0.45],
        [4, -27, 8.8, 6.5, -0.15],
        [25, 12, 9.2, 6.0, 0.25],
      ];
      for (const [bx, by, rx, ry, rot] of blobs) {
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Parallels: 60°, 30°, and Equator rim
    ctx.strokeStyle = isUv ? 'rgba(157, 180, 246, 0.32)' : TINT.line;
    ctx.lineWidth = 0.22;
    for (const frac of [0.333, 0.667]) {
      ctx.beginPath();
      ctx.arc(0, 0, r * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 12 meridians (every 30°)
    for (let m = 0; m < 6; m += 1) {
      const a = (m * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * r, -Math.sin(a) * r);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }

    // Synoptic cyclone spiral indicator at mid-latitude (spins CCW in North, CW in South!)
    if (s.omegaMul > 0.05) {
      const cycX = 18.5;
      const cycY = 12.5;
      const swirlSign = s.hemisphere === 'north' ? -1 : 1; // CCW in y-down is negative angle
      ctx.save();
      ctx.translate(cycX, cycY);
      ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
      ctx.lineWidth = 0.3;
      for (let arm = 0; arm < 3; arm += 1) {
        const baseA = (arm * Math.PI * 2) / 3 + s.cyclonePhase * swirlSign;
        ctx.beginPath();
        for (let k = 0; k <= 16; k += 1) {
          const u = k / 16;
          const rad = 1.6 + u * 7.2;
          const ang = baseA + swirlSign * u * 1.45 * Math.min(1.4, s.omegaMul);
          const sx = Math.cos(ang) * rad;
          const sy = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.fillStyle = isUv ? PAPER : INK.navy;
      ctx.font = `600 ${pt(7)}px ${FONT.code}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lang === 'es' ? 'B' : 'L', 0, 0.2);
      ctx.restore();
    }

    // Pole marker (N or S)
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = isUv ? INK.navy : PAPER;
    ctx.fill();
    ctx.strokeStyle = isUv ? PAPER : INK.navy;
    ctx.lineWidth = 0.28;
    ctx.stroke();
    ctx.fillStyle = isUv ? PAPER : INK.navy;
    ctx.font = `600 ${pt(6.2)}px ${FONT.code}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.hemisphere === 'north' ? 'N' : 'S', 0, 0.2);

    // Rotation direction curved arrow near rim
    if (s.omegaMul > 0.05) {
      const dir = omega < 0 ? -1 : 1;
      const a0 = -Math.PI * 0.62;
      const a1 = a0 + dir * 0.36;
      ctx.strokeStyle = isUv ? TINT.blueSoft : TINT.muted;
      ctx.lineWidth = 0.32;
      ctx.beginPath();
      ctx.arc(0, 0, r - 3.2, a0, a1, dir < 0);
      ctx.stroke();
      const ax = Math.cos(a1) * (r - 3.2);
      const ay = Math.sin(a1) * (r - 3.2);
      const txA = -Math.sin(a1) * dir;
      const tyA = Math.cos(a1) * dir;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - txA * 2.0 + Math.cos(a1) * 0.9, ay - tyA * 2.0 + Math.sin(a1) * 0.9);
      ctx.lineTo(ax - txA * 2.0 - Math.cos(a1) * 0.9, ay - tyA * 2.0 - Math.sin(a1) * 0.9);
      ctx.closePath();
      ctx.fillStyle = isUv ? TINT.blueSoft : TINT.muted;
      ctx.fill();
    }

    ctx.restore();

    // 2. Trajectory overlay (in Earth frame: curved Coriolis arc + dashed straight aim line;
    //    in Space frame: dead-straight inertial line + faint rotating-frame ghost!)
    ctx.save();
    ctx.translate(r, r);

    const sampled = sampleTrajectory(spec, Math.max(0.02, s.flightT), 72);
    const lenT = Math.hypot(spec.target.x, spec.target.y) || 1;
    const aimX = (spec.target.x / lenT) * (r - 1.5);
    const aimY = (spec.target.y / lenT) * (r - 1.5);

    // Dashed original inertial aim line (shows straight line vs curved deflection!)
    ctx.save();
    ctx.strokeStyle = isUv ? 'rgba(255, 255, 255, 0.35)' : TINT.muted;
    ctx.lineWidth = 0.28;
    ctx.setLineDash([1.2, 1.2]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();
    ctx.restore();

    // Primary active trajectory curve
    const activePts = s.frame === 'earth' ? sampled.rot : sampled.inert;
    if (activePts.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < activePts.length; i += 1) {
        const px = activePts[i].x * (r - 1.5);
        const py = activePts[i].y * (r - 1.5);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = isUv ? INK.lime : INK.blue;
      ctx.lineWidth = 0.72;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Moving wind parcel head (single lime focal bead in daytime, bright white-rimmed in UV!)
      const head = s.frame === 'earth'
        ? rotatingPosition(spec, Math.min(s.flightT, sampled.hitTime))
        : inertialPosition(spec, Math.min(s.flightT, sampled.hitTime));
      ctx.beginPath();
      ctx.arc(head.x * (r - 1.5), head.y * (r - 1.5), 2.1, 0, Math.PI * 2);
      ctx.fillStyle = isUv ? PAPER : INK.lime;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.36;
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
    canvasPainted(canvas);
  }, [isUv, lang, pxPerMm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (!awake || reducedMotion || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      const s = stateRef.current;
      const omega = screenOmega(s.hemisphere, s.omegaMul);

      if (s.flying) {
        s.flightT += dt * 0.92;
        s.planetAngle += omega * dt * 0.92;
        if (s.flightT >= s.flightDur) {
          s.flightT = s.flightDur;
          s.flying = false;
        }
      } else if (s.frame === 'space' && pxPerMm >= 1.2) {
        s.planetAngle += omega * dt * 0.45;
      }

      if (pxPerMm >= 1.2 && s.omegaMul > 0.05) {
        s.cyclonePhase += dt * (1.2 + s.omegaMul * 1.1);
      }

      draw();

      const keepGoing = awake && (s.flying || pxPerMm >= 1.2);
      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [awake, draw, pxPerMm, reducedMotion, stopLoop]);

  const launch = useCallback((targetVec = stateRef.current.target) => {
    const s = stateRef.current;
    s.target = targetVec;
    const spec: LaunchSpec = {
      r0: { x: 0, y: 0 },
      target: targetVec,
      speed: 0.56,
      hemisphere: s.hemisphere,
      omegaMul: s.omegaMul,
    };
    const preview = sampleTrajectory(spec, 2.2, 60);
    s.flightDur = preview.hitTime;
    s.planetAngle = 0;
    if (reducedMotion) {
      s.flightT = preview.hitTime;
      s.flying = false;
      draw();
      return;
    }
    s.flightT = 0.02;
    s.flying = true;
    draw();
    ensureLoop();
  }, [draw, ensureLoop, reducedMotion]);

  useEffect(() => {
    stateRef.current.hemisphere = hemisphere;
    stateRef.current.frame = frame;
    stateRef.current.omegaMul = omegaMul;
    syncReadout();
    draw();
    if (!awake || reducedMotion) {
      stopLoop();
      return;
    }
    if (pxPerMm >= 1.2 || stateRef.current.flying) {
      ensureLoop();
    } else {
      stopLoop();
    }
    return stopLoop;
  }, [awake, draw, ensureLoop, frame, hemisphere, isUv, omegaMul, pxPerMm, reducedMotion, stopLoop, syncReadout]);

  const onDiscPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    const box = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - box.left) / box.width) * 2 - 1;
    const ny = ((e.clientY - box.top) / box.height) * 2 - 1;
    const len = Math.hypot(nx, ny);
    const targetVec = len > 0.08 ? { x: nx / len, y: ny / len } : { ...DEFAULT_TARGET };
    launch(targetVec);
  };

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        background: 'transparent',
        filter: BODY_SHADOW_FILTER,
        userSelect: 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Circular graduated turntable bezel & curved lower control cradle silhouette */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        {/* Tapered control cradle bolted to lower arc of circular turntable */}
        <path
          d="M 14,82 L 94,82 L 102,93 L 102,121.4 L 6,121.4 L 6,93 Z"
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.34}
        />

        {/* Circular rotating brass/steel planetary bezel */}
        <circle cx={CX} cy={CY} r={BEZEL_R} fill={isUv ? INK.navy : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.36} />
        <circle cx={CX} cy={CY} r={DISC_R + 0.5} fill={isUv ? '#0d1a3d' : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.28} />

        {/* 36 compass degree ticks around circular turntable bezel */}
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i * Math.PI * 2) / 36;
          const major = i % 3 === 0;
          const r1 = DISC_R + 1.0;
          const r2 = DISC_R + (major ? 3.2 : 2.0);
          return (
            <line
              key={i}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={isUv ? TINT.blueSoft : INK.navy}
              strokeWidth={major ? 0.3 : 0.2}
            />
          );
        })}

        {/* Bezel header title */}
        <text
          x={10}
          y={97.2}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(8.8)}
          fill={isUv ? PAPER : INK.navy}
        >
          {frame === 'earth'
            ? tx({ es: 'MARCO TIERRA (CURVO)', en: 'EARTH FRAME (CURVED)' }, lang)
            : tx({ es: 'MARCO ESPACIO (RECTO)', en: 'SPACE FRAME (STRAIGHT)' }, lang)}
        </text>
      </svg>

      {/* Interactive rotating Earth canvas */}
      <canvas
        ref={canvasRef}
        role="button"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: 'Plataforma Coriolis giratoria. Pulsa para lanzar viento desde el polo hacia el ecuador.',
          en: 'Rotating Coriolis turntable. Click or press Space to launch a wind parcel from pole to equator.',
        }, lang)}
        onPointerDown={onDiscPointerDown}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            launch();
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setOmegaMul((v) => Math.min(2, +(v + 0.2).toFixed(1)));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setOmegaMul((v) => Math.max(0, +(v - 0.2).toFixed(1)));
          }
        }}
        style={{
          position: 'absolute',
          left: (CX - DISC_R) * MM,
          top: (CY - DISC_R) * MM,
          width: DISC_R * 2 * MM,
          height: DISC_R * 2 * MM,
          borderRadius: '50%',
          cursor: 'crosshair',
          display: 'block',
        }}
      />

      {/* Live Coriolis parameter readout */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 10 * MM,
          top: 93.4 * MM,
          fontFamily: FONT.code,
          fontSize: pt(7.2) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      />

      {/* Spin rate slider */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 10 * MM,
          right: 10 * MM,
          top: 99.6 * MM,
          display: 'flex',
          alignItems: 'center',
          gap: 2 * MM,
        }}
      >
        <label style={{ display: 'flex', alignItems: 'center', gap: 1.6 * MM, flex: 1, fontFamily: FONT.code, fontSize: pt(7.5) * MM, color: isUv ? PAPER : INK.navy }}>
          <span>ω</span>
          <input
            type="range"
            className="cor-range"
            data-uv={isUv ? '' : undefined}
            min={0}
            max={2}
            step={0.1}
            value={omegaMul}
            aria-label={tx({ es: 'Velocidad de rotación planetaria', en: 'Planetary rotation speed' }, lang)}
            onChange={(e) => setOmegaMul(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </label>
        <button
          type="button"
          className="cor-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: pt(7.6) * MM }}
          onClick={() => launch()}
        >
          {tx({ es: 'Lanzar', en: 'Launch' }, lang)}
        </button>
      </div>

      {/* Hemisphere & Reference Frame toggles */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 10 * MM,
          right: 10 * MM,
          top: 109.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 1.8 * MM,
        }}
      >
        <button
          type="button"
          className="cor-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={hemisphere === 'north'}
          style={{ fontSize: pt(7.5) * MM }}
          onClick={() => {
            const next: Hemisphere = hemisphere === 'north' ? 'south' : 'north';
            setHemisphere(next);
            stateRef.current.hemisphere = next;
            launch();
          }}
        >
          {hemisphere === 'north' ? tx({ es: 'Hem. Norte', en: 'North Hem.' }, lang) : tx({ es: 'Hem. Sur', en: 'South Hem.' }, lang)}
        </button>
        <button
          type="button"
          className="cor-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={frame === 'earth'}
          style={{ fontSize: pt(7.5) * MM }}
          onClick={() => setFrame('earth')}
        >
          {tx({ es: 'Tierra', en: 'Earth' }, lang)}
        </button>
        <button
          type="button"
          className="cor-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={frame === 'space'}
          style={{ fontSize: pt(7.5) * MM }}
          onClick={() => {
            setFrame('space');
            stateRef.current.frame = 'space';
            launch();
          }}
        >
          {tx({ es: 'Espacio', en: 'Space' }, lang)}
        </button>
      </div>
    </div>
  );
}
