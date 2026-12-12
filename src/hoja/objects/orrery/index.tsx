// Mechanical clockwork orrery of the four inner planets + Moon (126 × 114 mm).
// Sculpted silhouette: circular brass calendar/zodiac ring, protruding right-hand
// mechanical brass winding crank & drive pinion, and recessed bottom control plinth.
// Modes: Orbits (with live Mars retrograde sightline), Mars geocentric loop, and Venus 5-petal rose.

import '../kit/object-style.css';
import './orrery.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  INNER_PLANETS,
  MOON_PERIOD_DAYS,
  isMarsRetrograde,
  orbitContour,
  planetPosition,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 126 mm
const H = meta.size.h; // 114 mm
const CX = 55;
const CY = 48;
const OUTER_R = 46;
const DIAL_R = 40;
const CRANK_CX = 109;
const CRANK_CY = 48;
const CRANK_R = 12;

type ViewMode = 'orbits' | 'mars' | 'venus';

function gearPath(cx: number, cy: number, teeth: number, rOuter: number, rInner: number, rot = 0): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = rot + i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.45;
    const a3 = a0 + step * 0.72;
    pts.push(`${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a0) * rInner).toFixed(2)},${(cy + Math.sin(a0) * rInner).toFixed(2)}`);
    pts.push(`L${(cx + Math.cos(a1) * rOuter).toFixed(2)},${(cy + Math.sin(a1) * rOuter).toFixed(2)}`);
    pts.push(`L${(cx + Math.cos(a2) * rOuter).toFixed(2)},${(cy + Math.sin(a2) * rOuter).toFixed(2)}`);
    pts.push(`L${(cx + Math.cos(a3) * rInner).toFixed(2)},${(cy + Math.sin(a3) * rInner).toFixed(2)}`);
  }
  return `${pts.join(' ')} Z`;
}

export default function MechanicalOrrery({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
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
  const awake = useAwake('orrery', active);

  const [mode, setMode] = useState<ViewMode>('orbits');
  const [running, setRunning] = useState(true);
  // Start near an Earth-Mars opposition so Mars retrograde motion happens quickly
  const dayRef = useRef(265);
  const modeRef = useRef<ViewMode>('orbits');
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);
  const dragRef = useRef<{ lastAngle: number; pivotX: number; pivotY: number } | null>(null);
  const lastReadoutRef = useRef(0);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);

  const orbits = useMemo(() => INNER_PLANETS.map((p) => orbitContour(p, 96)), []);
  const staticPinion = useMemo(() => gearPath(CRANK_CX, CRANK_CY, 16, 11.2, 9.2), []);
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
    const day = dayRef.current;
    const viewMode = modeRef.current;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 1. Inside the circular brass zodiac dial
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, DIAL_R - 0.3, 0, Math.PI * 2);
    ctx.clip();

    // Central clockwork brass stepped gear plate under the Sun
    const sunGearAngle = (day / 90) * Math.PI * 2;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(sunGearAngle * 0.25);
    ctx.strokeStyle = uv ? INK.blue : TINT.line;
    ctx.lineWidth = 0.22;
    for (const r of [7.5, 14.5]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.lineTo(Math.cos(a) * 14.5, Math.sin(a) * 14.5);
      ctx.stroke();
    }
    ctx.restore();

    // Planet positions at current day
    const positions = INNER_PLANETS.map((p) => ({ planet: p, ...planetPosition(p, day) }));
    const earth = positions[2];
    const mars = positions[3];
    const retro = isMarsRetrograde(day);

    // Mode-specific astronomical trace!
    if (viewMode === 'venus') {
      // Famous 8-year Earth-Venus 5-petal synodic rose (chords sampled every 14 days over past 2920 days)
      ctx.save();
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.blue;
      ctx.lineWidth = 0.2;
      ctx.globalAlpha = uv ? 0.52 : 0.44;
      const samples = 140;
      const spanDays = 2920; // 8 Earth years ≈ 13 Venus orbits
      for (let i = 0; i <= samples; i++) {
        const t = day - spanDays + (i / samples) * spanDays;
        const pV = planetPosition(INNER_PLANETS[1], t);
        const pE = planetPosition(INNER_PLANETS[2], t);
        ctx.beginPath();
        ctx.moveTo(CX + pV.x, CY + pV.y);
        ctx.lineTo(CX + pE.x, CY + pE.y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (viewMode === 'mars') {
      // Geocentric Mars epicycle / retrograde loop centered on Earth!
      ctx.save();
      const span = 820;
      const steps = 220;
      ctx.lineWidth = 0.45;
      for (let i = 1; i <= steps; i++) {
        const t0 = day - span + ((i - 1) / steps) * span;
        const t1 = day - span + (i / steps) * span;
        const e0 = planetPosition(INNER_PLANETS[2], t0);
        const m0 = planetPosition(INNER_PLANETS[3], t0);
        const e1 = planetPosition(INNER_PLANETS[2], t1);
        const m1 = planetPosition(INNER_PLANETS[3], t1);
        // Scale geocentric offset to fit crisply inside the 40 mm dial
        const k = 0.62;
        const x0 = CX + (m0.x - e0.x) * k;
        const y0 = CY + (m0.y - e0.y) * k;
        const x1 = CX + (m1.x - e1.x) * k;
        const y1 = CY + (m1.y - e1.y) * k;
        const segRetro = isMarsRetrograde(t1);
        ctx.strokeStyle = segRetro ? INK.lime : uv ? TINT.blueSoft : INK.blue;
        ctx.lineWidth = segRetro ? 0.72 : 0.36;
        ctx.globalAlpha = 0.3 + 0.7 * (i / steps);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      // Earth fixed at centre in geocentric loop mode + current Mars vector
      const k = 0.62;
      const gx = CX + (mars.x - earth.x) * k;
      const gy = CY + (mars.y - earth.y) * k;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = uv ? PAPER : INK.navy;
      ctx.lineWidth = 0.25;
      ctx.setLineDash([1.0, 1.0]);
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Earth at center
      ctx.fillStyle = INK.blue;
      ctx.strokeStyle = uv ? PAPER : INK.navy;
      ctx.lineWidth = 0.32;
      ctx.beginPath();
      ctx.arc(CX, CY, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Apparent Mars marker
      ctx.fillStyle = retro ? INK.lime : PAPER;
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.34;
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (viewMode !== 'mars') {
      // Keplerian orbit ellipses
      ctx.save();
      for (let i = 0; i < orbits.length; i++) {
        const pts = orbits[i];
        ctx.beginPath();
        ctx.moveTo(CX + pts[0].x, CY + pts[0].y);
        for (let j = 1; j < pts.length; j++) ctx.lineTo(CX + pts[j].x, CY + pts[j].y);
        ctx.closePath();
        ctx.strokeStyle = i === 2 ? (uv ? TINT.blueSoft : INK.blue) : uv ? INK.blue : TINT.fieldLine;
        ctx.lineWidth = i === 2 ? 0.3 : 0.22;
        ctx.stroke();
      }
      ctx.restore();

      // Earth -> Mars sightline projecting onto outer zodiac rim (highlights lime during retrograde!)
      if (viewMode === 'orbits') {
        const dx = mars.x - earth.x;
        const dy = mars.y - earth.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        // Intersect ray from Earth along (ux, uy) with circle of radius DIAL_R - 1.2
        const b = 2 * (earth.x * ux + earth.y * uy);
        const c = earth.x * earth.x + earth.y * earth.y - (DIAL_R - 1.2) ** 2;
        const tHit = (-b + Math.sqrt(Math.max(0, b * b - 4 * c))) * 0.5;
        const rimX = CX + earth.x + ux * tHit;
        const rimY = CY + earth.y + uy * tHit;

        ctx.save();
        ctx.strokeStyle = retro ? (uv ? INK.lime : INK.blue) : uv ? TINT.blueSoft : TINT.muted;
        ctx.lineWidth = retro ? 0.42 : 0.24;
        ctx.setLineDash(retro ? [] : [1.1, 1.1]);
        ctx.beginPath();
        ctx.moveTo(CX + earth.x, CY + earth.y);
        ctx.lineTo(rimX, rimY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = retro ? INK.lime : INK.blue;
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.24;
        ctx.beginPath();
        ctx.arc(rimX, rimY, retro ? 1.5 : 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Mechanical brass crank arms connecting central hub to each planet
      for (const pos of positions) {
        ctx.save();
        ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
        ctx.globalAlpha = uv ? 0.45 : 0.38;
        ctx.lineWidth = 0.36;
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.lineTo(CX + pos.x, CY + pos.y);
        ctx.stroke();
        ctx.restore();
      }

      // Central Sun brass finial (carries single lime accent unless Mars retrograde dot is lime)
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, 4.1, 0, Math.PI * 2);
      ctx.fillStyle = retro && viewMode === 'orbits' ? (uv ? PAPER : TINT.limePale) : INK.lime;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.36;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(CX, CY, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = INK.navy;
      ctx.fill();
      ctx.restore();

      // Planets + Earth's Moon
      for (const pos of positions) {
        const px = CX + pos.x;
        const py = CY + pos.y;
        const isEarth = pos.planet.id === 'earth';
        const isMars = pos.planet.id === 'mars';
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pos.planet.bodyR, 0, Math.PI * 2);
        ctx.fillStyle = isEarth ? INK.blue : isMars ? (uv ? PAPER : INK.navy) : uv ? TINT.blueSoft : PAPER;
        ctx.fill();
        ctx.strokeStyle = uv ? PAPER : INK.navy;
        ctx.lineWidth = 0.3;
        ctx.stroke();

        // Moon orbiting Earth
        if (isEarth) {
          const moonA = (day / MOON_PERIOD_DAYS) * Math.PI * 2;
          const mx = px + Math.cos(moonA) * 4.1;
          const my = py - Math.sin(moonA) * 4.1;
          ctx.strokeStyle = uv ? TINT.blueSoft : TINT.fieldLine;
          ctx.lineWidth = 0.18;
          ctx.beginPath();
          ctx.arc(px, py, 4.1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = PAPER;
          ctx.strokeStyle = INK.navy;
          ctx.lineWidth = 0.22;
          ctx.beginPath();
          ctx.arc(mx, my, 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.restore();

    // 2. Live rotating brass hand crank handle on right pinion
    const crankAngle = (day / 60) * Math.PI * 2;
    const handleX = CRANK_CX + Math.cos(crankAngle) * 8.2;
    const handleY = CRANK_CY + Math.sin(crankAngle) * 8.2;
    ctx.save();
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CRANK_CX, CRANK_CY);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();
    ctx.strokeStyle = uv ? INK.blue : PAPER;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(CRANK_CX, CRANK_CY);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();

    // Central axle pin & finger knob
    ctx.fillStyle = uv ? INK.navy : PAPER;
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.arc(CRANK_CX, CRANK_CY, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = uv ? TINT.blueSoft : INK.blue;
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(handleX, handleY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const now = performance.now();
    if (readoutRef.current && now - lastReadoutRef.current > 90) {
      lastReadoutRef.current = now;
      const years = day / 365.256;
      const status = retro ? (lang === 'es' ? 'MARTE ↺ RETRÓGRADO' : 'MARS ↺ RETROGRADE') : `t ${years.toFixed(2)}\u2009a · ${Math.round(day)}\u2009d`;
      if (readoutRef.current.textContent !== status) readoutRef.current.textContent = status;
    }

    canvasPainted(canvas);
  }, [lang, orbits]);

  useEffect(() => {
    draw();
  }, [draw, isUv, mode, pxPerMm]);

  useEffect(() => {
    if (!awake || reducedMotion || !running) return;
    let rafId = 0;
    let last = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.045, (now - last) / 1000);
      last = now;

      if (!dragRef.current) {
        const rate = modeRef.current === 'venus' ? 95 : 42; // Earth days per second
        dayRef.current = (dayRef.current + dt * rate) % 36525;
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
    const onCrank = Math.hypot(p.x - CRANK_CX, p.y - CRANK_CY) <= CRANK_R + 5;
    const onDial = Math.hypot(p.x - CX, p.y - CY) <= OUTER_R;
    if (!onCrank && !onDial) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    const pivotX = onCrank ? CRANK_CX : CX;
    const pivotY = onCrank ? CRANK_CY : CY;
    dragRef.current = { lastAngle: Math.atan2(p.y - pivotY, p.x - pivotX), pivotX, pivotY };
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = toMm(e);
    const ang = Math.atan2(p.y - drag.pivotY, p.x - drag.pivotX);
    let delta = ang - drag.lastAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    drag.lastAngle = ang;
    // Turning the crank or dial winds orbital time proportionally
    dayRef.current = (dayRef.current + (delta / (Math.PI * 2)) * 180 + 36525) % 36525;
    draw();
  };

  const releaseDrag = () => {
    dragRef.current = null;
  };

  const stepDays = (delta = 25) => {
    dayRef.current = (dayRef.current + delta + 36525) % 36525;
    draw();
  };

  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const fill = isUv ? INK.navy : PAPER;
  const dialBg = isUv ? '#0b1636' : PAPER;
  const soft = isUv ? '#12224d' : TINT.paperSoft;

  return (
    <div
      data-orrery-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Circular brass zodiac ring + protruding right drive crank & bottom plinth */}
      <svg
        aria-hidden="true"
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        {/* Protruding mechanical gear bridge connecting dial to right hand-crank */}
        <path
          d={`M ${CX + 38} ${CY - 7} L ${CRANK_CX} ${CRANK_CY - 8} L ${CRANK_CX} ${CRANK_CY + 8} L ${CX + 38} ${CY + 7} Z`}
          fill={soft}
          stroke={stroke}
          strokeWidth={0.3}
        />
        {/* Machined outer gear pinion at right hand-crank */}
        <path d={staticPinion} fill={fill} stroke={stroke} strokeWidth={0.3} />
        <circle cx={CRANK_CX} cy={CRANK_CY} r={7.2} fill={soft} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} />

        {/* Main circular brass zodiac bezel */}
        <circle cx={CX} cy={CY} r={OUTER_R} fill={fill} stroke={stroke} strokeWidth={0.34} />
        <circle cx={CX} cy={CY} r={DIAL_R} fill={dialBg} stroke={stroke} strokeWidth={0.3} />

        {/* 12 ecliptic month/zodiac ticks around brass bezel */}
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i * 10 * Math.PI) / 180;
          const major = i % 3 === 0;
          const r1 = DIAL_R;
          const r2 = DIAL_R + (major ? 4.4 : 2.2);
          return (
            <line
              key={i}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={major ? stroke : isUv ? INK.blue : TINT.muted}
              strokeWidth={major ? 0.28 : 0.18}
            />
          );
        })}

        {/* Subtle celestial crosshairs inside dial */}
        <line x1={CX - DIAL_R + 2} y1={CY} x2={CX + DIAL_R - 2} y2={CY} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.18} />
        <line x1={CX} y1={CY - DIAL_R + 2} x2={CX} y2={CY + DIAL_R - 2} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.18} />

        {/* Integrated brass plinth below the ring */}
        <path
          d="M 10 91.5 L 106 91.5 L 110 96 L 110 113.2 L 6 113.2 L 6 96 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={0.32}
        />
        <text
          x={10}
          y={98.4}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(7.8)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.05em"
        >
          {tx({ es: 'PLANETARIO · ☿ ♀ ⊕ ♂', en: 'ORRERY · ☿ ♀ ⊕ ♂' }, lang)}
        </text>
      </svg>

      {/* Interactive live orbital canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="orrery-canvas"
        tabIndex={0}
        aria-label={label(
          'Planetario mecánico de Mercurio, Venus, Tierra y Marte. Arrastra la manivela o usa las flechas para mover el tiempo.',
          'Mechanical orrery of Mercury, Venus, Earth, and Mars. Drag the crank or use arrow keys to wind orbital time.',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releaseDrag}
        onPointerCancel={releaseDrag}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') stepDays(e.shiftKey ? 60 : 15);
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') stepDays(e.shiftKey ? -60 : -15);
          else if (e.key === ' ' || e.key === 'Enter') {
            if (reducedMotion) stepDays(25);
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

      {/* Live mono date / retrograde badge */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 20 * MM,
          top: 94.3 * MM,
          fontFamily: FONT.code,
          fontSize: 2.54 * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        t 0.73{'\u2009'}a · 265{'\u2009'}d
      </output>

      {/* Mode tabs + Pause/Step */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 8.5 * MM,
          right: 18.5 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1.15fr 1.15fr 0.9fr',
          gap: 1.2 * MM,
        }}
      >
        <button type="button" className="orrery-tab" aria-pressed={mode === 'orbits'} onClick={() => setMode('orbits')}>
          {label('Órbitas', 'Orbits')}
        </button>
        <button type="button" className="orrery-tab" aria-pressed={mode === 'mars'} onClick={() => setMode('mars')}>
          {label('Marte ↺', 'Mars loop')}
        </button>
        <button type="button" className="orrery-tab" aria-pressed={mode === 'venus'} onClick={() => setMode('venus')}>
          {label('Flor Venus', 'Venus rose')}
        </button>
        <button
          type="button"
          className="orrery-tab"
          aria-pressed={reducedMotion ? undefined : running}
          onClick={() => {
            if (!active) return;
            if (reducedMotion) stepDays(25);
            else setRunning((v) => !v);
          }}
        >
          {reducedMotion ? label('+25d', '+25d') : running ? label('Pausa', 'Pause') : label('Girar', 'Run')}
        </button>
      </div>
    </div>
  );
}
