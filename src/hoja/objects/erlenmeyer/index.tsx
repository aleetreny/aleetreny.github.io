// Real-scale 100 mL borosilicate Erlenmeyer titration flask + burette on a
// retort stand (88 × 132 mm, irregular transparent silhouette).
//
// Bromothymol Blue (pKa 7.10) shifts along the three-ink spectrum:
// acid lime (#daef37) -> equivalence overprint emerald (#0a4532) -> alkaline
// ultramarine (#0c4aea). Every falling NaOH drop triggers a physical surface
// ripple and swirling convection plume that mixes into the bulk solution.

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, OVERPRINT, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  ACID_VOL_ML,
  DROP_ML,
  FLASK_BOT_Y,
  FLASK_CX,
  FLASK_NECK_Y,
  FLASK_TOP_Y,
  MAX_ADDED_ML,
  flaskInnerHalfWidth,
  indicatorBasicFraction,
  indicatorRgb,
  liquidSurfaceY,
  titrationPh,
  titrationZone,
} from './model';

const W = meta.size.w; // 88 mm
const H = meta.size.h; // 132 mm
const INITIAL_ADDED = 22.0; // starts near cliff so drops build real suspense!

type FallingDrop = { y: number; vy: number; volume: number; size: number };
type Plume = { x: number; y: number; r: number; alpha: number; angle: number };

const OUTER_FLASK_PATH =
  'M 33.2,45.2 C 33.2,44.4 34.4,44.4 35.0,45.4 L 35.0,61.0 L 11.4,103.5 '
  + 'C 10.6,105.6 12.1,108.0 14.8,108.0 L 73.2,108.0 '
  + 'C 75.9,108.0 77.4,105.6 76.6,103.5 L 53.0,61.0 L 53.0,45.4 '
  + 'C 53.6,44.4 54.8,44.4 54.8,45.2 L 54.8,46.6 L 52.4,46.6 L 52.4,61.2 '
  + 'L 75.4,103.2 C 76.0,104.8 74.9,106.6 73.0,106.6 L 15.0,106.6 '
  + 'C 13.1,106.6 12.0,104.8 12.6,103.2 L 35.6,61.2 L 35.6,46.6 L 33.2,46.6 Z';

const INNER_FLASK_PATH =
  'M 35.9,46.4 L 52.1,46.4 L 52.1,61.2 L 74.9,103.1 '
  + 'C 75.5,104.6 74.5,106.3 72.8,106.3 L 15.2,106.3 '
  + 'C 13.5,106.3 12.5,104.6 13.1,103.1 L 35.9,61.2 Z';

export default function Erlenmeyer({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readoutRef = useRef<HTMLOutputElement | null>(null);
  const curveDotRef = useRef<SVGCircleElement | null>(null);
  const buretteFillRef = useRef<SVGRectElement | null>(null);

  const [valveOpen, setValveOpen] = useState(false);
  const [zone, setZone] = useState(() => titrationZone(titrationPh(INITIAL_ADDED)));

  const stateRef = useRef({
    addedMl: INITIAL_ADDED,
    visualFrac: indicatorBasicFraction(titrationPh(INITIAL_ADDED)),
    sloshPos: 0,
    sloshVel: 0,
    rippleAmp: 0,
    ripplePhase: 0,
    drops: [] as FallingDrop[],
    plumes: [] as Plume[],
    dripTimer: 0,
    valveOpen: false,
    uvFlash: 0,
    lastPointerX: null as number | null,
  });

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const syncDom = useCallback(() => {
    const s = stateRef.current;
    const ph = titrationPh(s.addedMl);
    if (readoutRef.current) {
      const text = `pH ${ph.toFixed(2)} · ${s.addedMl.toFixed(2)}\u2009mL`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }
    if (curveDotRef.current) {
      const cx = 8 + (s.addedMl / MAX_ADDED_ML) * 32;
      const cy = 120.5 - (ph / 14) * 9.5;
      curveDotRef.current.setAttribute('cx', cx.toFixed(2));
      curveDotRef.current.setAttribute('cy', cy.toFixed(2));
    }
    if (buretteFillRef.current) {
      const remFrac = Math.max(0.05, 1 - s.addedMl / MAX_ADDED_ML);
      const colH = 22.5 * remFrac;
      buretteFillRef.current.setAttribute('y', (24.5 - colH).toFixed(2));
      buretteFillRef.current.setAttribute('height', colH.toFixed(2));
    }
    const nextZone = titrationZone(ph);
    setZone((prev) => (prev === nextZone ? prev : nextZone));
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(16, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const s = stateRef.current;
    const surfY = liquidSurfaceY(s.addedMl);
    const [r, g, b] = indicatorRgb(s.visualFrac, isUv);

    // 1. Clipped liquid body inside the conical Erlenmeyer interior
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(35.9, FLASK_TOP_Y);
    ctx.lineTo(52.1, FLASK_TOP_Y);
    ctx.lineTo(52.1, FLASK_NECK_Y);
    ctx.lineTo(74.9, 103.1);
    ctx.quadraticCurveTo(75.5, FLASK_BOT_Y, 72.8, FLASK_BOT_Y);
    ctx.lineTo(15.2, FLASK_BOT_Y);
    ctx.quadraticCurveTo(12.5, FLASK_BOT_Y, 13.1, 103.1);
    ctx.lineTo(35.9, FLASK_NECK_Y);
    ctx.closePath();
    ctx.clip();

    // Liquid wave surface
    const halfW = flaskInnerHalfWidth(surfY) + 3;
    ctx.beginPath();
    const segs = 28;
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      const x = FLASK_CX - halfW + u * halfW * 2;
      const nx = (x - FLASK_CX) / Math.max(1, halfW);
      const tilt = s.sloshPos * nx * 2.8;
      const ripple = Math.cos(Math.abs(nx) * 9 - s.ripplePhase) * s.rippleAmp * (1 - Math.abs(nx) * 0.45);
      const y = surfY + tilt + ripple;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(78, FLASK_BOT_Y + 2);
    ctx.lineTo(10, FLASK_BOT_Y + 2);
    ctx.closePath();
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fill();

    // Conical right-wall shading from top-left LIGHT (parallels the glass wall cleanly)
    ctx.beginPath();
    ctx.moveTo(FLASK_CX + flaskInnerHalfWidth(surfY) * 0.42, surfY - 4);
    ctx.lineTo(78, surfY - 4);
    ctx.lineTo(78, FLASK_BOT_Y + 2);
    ctx.lineTo(FLASK_CX + flaskInnerHalfWidth(FLASK_BOT_Y - 3) * 0.48, FLASK_BOT_Y + 2);
    ctx.closePath();
    ctx.fillStyle = isUv ? 'rgba(23, 41, 89, 0.22)' : 'rgba(23, 41, 89, 0.1)';
    ctx.fill();

    // Swirling indicator convection plumes (blue locally where NaOH hits acid!)
    for (let i = 0; i < s.plumes.length; i += 1) {
      const p = s.plumes[i];
      if (p.alpha <= 0.01) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = p.alpha * (isUv ? 0.85 : 0.72);
      ctx.fillStyle = isUv ? INK.lime : s.visualFrac < 0.5 ? INK.blue : OVERPRINT.blueOnLime;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.45, p.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isUv ? PAPER : INK.navy;
      ctx.lineWidth = 0.2;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp meniscus ellipse & top surface highlight
    const wSurf = flaskInnerHalfWidth(surfY);
    ctx.beginPath();
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      const x = FLASK_CX - wSurf + u * wSurf * 2;
      const nx = (x - FLASK_CX) / Math.max(1, wSurf);
      const y = surfY + s.sloshPos * nx * 2.8
        + Math.cos(Math.abs(nx) * 9 - s.ripplePhase) * s.rippleAmp * (1 - Math.abs(nx) * 0.45);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = isUv ? (s.uvFlash > 0.05 ? INK.lime : TINT.blueSoft) : INK.navy;
    ctx.lineWidth = isUv ? 0.45 : 0.32;
    ctx.stroke();

    // Delicate specular highlight along left meniscus wall
    ctx.beginPath();
    ctx.moveTo(FLASK_CX - wSurf + 1.5, surfY + 1.3);
    ctx.lineTo(FLASK_CX - wSurf + 6.5, surfY + 1.3);
    ctx.strokeStyle = PAPER;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 0.5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();

    // 2. Falling titrant drops travelling from burette tip (y = 42) to meniscus
    for (let i = 0; i < s.drops.length; i += 1) {
      const d = s.drops[i];
      ctx.save();
      ctx.translate(FLASK_CX, d.y);
      ctx.beginPath();
      ctx.moveTo(0, -d.size * 1.45);
      ctx.quadraticCurveTo(d.size, 0, 0, d.size);
      ctx.quadraticCurveTo(-d.size, 0, 0, -d.size * 1.45);
      ctx.closePath();
      ctx.fillStyle = isUv ? INK.lime : INK.blue;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.22;
      ctx.stroke();
      ctx.restore();
    }

    canvasPainted(canvas);
  }, [isUv, pxPerMm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const spawnDrop = useCallback((volumeMl: number) => {
    const s = stateRef.current;
    if (s.addedMl >= MAX_ADDED_ML - 1e-6) return;
    if (reducedMotion) {
      s.addedMl = Math.min(MAX_ADDED_ML, +(s.addedMl + volumeMl).toFixed(3));
      s.visualFrac = indicatorBasicFraction(titrationPh(s.addedMl));
      syncDom();
      draw();
      return;
    }
    if (s.drops.length < 10) {
      s.drops.push({
        y: 42.2,
        vy: 38,
        volume: volumeMl,
        size: volumeMl >= 0.5 ? 1.55 : 1.05,
      });
    } else {
      // Under extreme rapid clicking, apply volume directly without unbounded queue
      s.addedMl = Math.min(MAX_ADDED_ML, +(s.addedMl + volumeMl).toFixed(3));
    }
  }, [draw, reducedMotion, syncDom]);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      const s = stateRef.current;

      // Continuous drip while burette stopcock is open
      if (s.valveOpen && s.addedMl < MAX_ADDED_ML - 1e-6) {
        s.dripTimer += dt;
        if (s.dripTimer >= 0.22) {
          s.dripTimer -= 0.22;
          spawnDrop(DROP_ML * 2); // 0.10 mL steady laboratory stream
        }
      } else if (s.valveOpen && s.addedMl >= MAX_ADDED_ML - 1e-6) {
        s.valveOpen = false;
        setValveOpen(false);
      }

      // Advance falling drops under gravity
      const surfY = liquidSurfaceY(s.addedMl);
      for (let i = s.drops.length - 1; i >= 0; i -= 1) {
        const d = s.drops[i];
        d.vy += 320 * dt;
        d.y += d.vy * dt;
        if (d.y >= surfY) {
          s.drops.splice(i, 1);
          s.addedMl = Math.min(MAX_ADDED_ML, +(s.addedMl + d.volume).toFixed(3));
          s.rippleAmp = Math.min(1.6, s.rippleAmp + (d.volume >= 0.5 ? 1.1 : 0.65));
          s.uvFlash = 1.0;
          if (s.plumes.length < 12) {
            s.plumes.push({
              x: FLASK_CX + (Math.sin(s.addedMl * 37) * 3.5),
              y: surfY + 3.2,
              r: d.volume >= 0.5 ? 3.8 : 2.3,
              alpha: 0.92,
              angle: Math.sin(s.addedMl * 19) * 0.7,
            });
          }
          syncDom();
        }
      }

      // Advance liquid colour toward true equilibrium Bromothymol Blue fraction
      const targetFrac = indicatorBasicFraction(titrationPh(s.addedMl));
      const mixRate = 4.2 + Math.abs(s.sloshVel) * 3.0;
      s.visualFrac += (targetFrac - s.visualFrac) * Math.min(1, dt * mixRate);

      // Damped harmonic slosh & surface ripple
      const sloshAcc = -58 * s.sloshPos - 6.8 * s.sloshVel;
      s.sloshVel += sloshAcc * dt;
      s.sloshPos += s.sloshVel * dt;
      s.ripplePhase += dt * 15;
      s.rippleAmp *= Math.exp(-3.4 * dt);
      s.uvFlash *= Math.exp(-2.8 * dt);

      // Convect and dissipate swirling plumes
      for (let i = s.plumes.length - 1; i >= 0; i -= 1) {
        const p = s.plumes[i];
        p.y = Math.min(FLASK_BOT_Y - 3, p.y + dt * 7.5);
        p.x += (s.sloshVel * 3.5 + Math.sin(p.angle * 3 + p.y * 0.3) * 3.2) * dt;
        p.r += dt * (4.2 + Math.abs(s.sloshVel) * 2.5);
        p.angle += dt * (1.8 + s.sloshVel * 1.4);
        p.alpha -= dt * (0.68 + Math.abs(s.sloshVel) * 0.85);
        if (p.alpha <= 0.01) s.plumes.splice(i, 1);
      }

      draw();

      const busy =
        s.valveOpen
        || s.drops.length > 0
        || s.plumes.length > 0
        || Math.abs(targetFrac - s.visualFrac) > 0.002
        || Math.abs(s.sloshPos) > 0.004
        || Math.abs(s.sloshVel) > 0.008
        || s.rippleAmp > 0.015
        || s.uvFlash > 0.02;

      if (busy && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        s.visualFrac = targetFrac;
        s.sloshPos = 0;
        s.sloshVel = 0;
        s.rippleAmp = 0;
        s.uvFlash = 0;
        draw();
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, draw, reducedMotion, spawnDrop, stopLoop, syncDom]);

  useEffect(() => {
    syncDom();
    draw();
    if (!active) {
      stateRef.current.valveOpen = false;
      stopLoop();
    }
    return stopLoop;
  }, [active, draw, pxPerMm, isUv, stopLoop, syncDom]);

  const addDrops = useCallback((volMl: number) => {
    if (!active) return;
    spawnDrop(volMl);
    ensureLoop();
  }, [active, ensureLoop, spawnDrop]);

  const toggleValve = useCallback(() => {
    if (!active) return;
    if (reducedMotion) {
      spawnDrop(0.5);
      return;
    }
    const next = !stateRef.current.valveOpen;
    stateRef.current.valveOpen = next;
    stateRef.current.dripTimer = 0.2;
    setValveOpen(next);
    if (next) ensureLoop();
  }, [active, ensureLoop, reducedMotion, spawnDrop]);

  const swirl = useCallback((impulse = 1.8) => {
    if (!active) return;
    const s = stateRef.current;
    if (reducedMotion) {
      s.visualFrac = indicatorBasicFraction(titrationPh(s.addedMl));
      s.plumes = [];
      draw();
      return;
    }
    s.sloshVel += (s.sloshVel >= 0 ? 1 : -1) * impulse;
    s.rippleAmp = Math.min(1.3, s.rippleAmp + 0.45);
    ensureLoop();
  }, [active, draw, ensureLoop, reducedMotion]);

  const reset = useCallback(() => {
    const s = stateRef.current;
    s.valveOpen = false;
    setValveOpen(false);
    s.drops = [];
    s.plumes = [];
    s.addedMl = INITIAL_ADDED;
    s.visualFrac = indicatorBasicFraction(titrationPh(INITIAL_ADDED));
    s.sloshPos = 0;
    s.sloshVel = 0.9;
    s.rippleAmp = 0.5;
    syncDom();
    draw();
    if (active && !reducedMotion) ensureLoop();
  }, [active, draw, ensureLoop, reducedMotion, syncDom]);

  // Precomputed static SVG polyline for the exact S-shaped titration curve (0..40 mL)
  const curvePoints = (() => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i += 1) {
      const ml = (i / 80) * MAX_ADDED_ML;
      const ph = titrationPh(ml);
      const x = 8 + (ml / MAX_ADDED_ML) * 32;
      const y = 120.5 - (ph / 14) * 9.5;
      pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
    return pts.join(' ');
  })();

  const equivX = 8 + (ACID_VOL_ML / MAX_ADDED_ML) * 32;
  const equivY = 120.5 - (7 / 14) * 9.5;

  const effectiveValveOpen = active && valveOpen;
  const zoneLabel =
    zone === 'acid'
      ? tx({ es: 'ÁCIDO', en: 'ACID' }, lang)
      : zone === 'equiv'
        ? tx({ es: 'EQUIV.', en: 'EQUIV.' }, lang)
        : tx({ es: 'BASE', en: 'BASE' }, lang);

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
      {/* Back glass, retort stand rod, clamp & baseplate silhouette */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        {/* Steel retort rod & burette bosshead clamp (x = 76 mm) */}
        <rect
          x={74.6}
          y={4}
          width={2.6}
          height={104.5}
          fill={isUv ? INK.navy : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />
        <line x1={75.4} y1={4.5} x2={75.4} y2={108} stroke={PAPER} strokeWidth={0.4} opacity={isUv ? 0.25 : 0.9} />
        {/* Horizontal burette clamp arm */}
        <rect
          x={47.7}
          y={11.8}
          width={27.5}
          height={2.2}
          fill={isUv ? INK.navy : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />
        <rect
          x={73.2}
          y={10.2}
          width={5.4}
          height={5.4}
          rx={0.5}
          fill={isUv ? INK.blue : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />
        {/* Burette glass cylinder (top y = 1..42 mm) */}
        <path
          d="M 39.2,1.2 L 48.8,1.2 L 47.6,3.2 L 47.6,34.5 L 45.1,42.0 L 42.9,42.0 L 40.4,34.5 L 40.4,3.2 Z"
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.28}
        />
        {/* NaOH titrant liquid column inside burette */}
        <rect
          ref={buretteFillRef}
          x={41.0}
          y={12}
          width={6.0}
          height={12.5}
          fill={isUv ? INK.blue : TINT.selectedSoft}
          stroke={isUv ? TINT.blueSoft : INK.blue}
          strokeWidth={0.18}
        />
        {/* Burette graduations */}
        {[6, 10, 14, 18, 22].map((gy, idx) => (
          <line
            key={gy}
            x1={40.6}
            y1={gy}
            x2={idx % 2 === 0 ? 44.0 : 42.6}
            y2={gy}
            stroke={isUv ? TINT.blueSoft : INK.navy}
            strokeWidth={0.2}
          />
        ))}
        <text
          x={38.8}
          y={14.5}
          textAnchor="end"
          fontFamily={FONT.code}
          fontSize={2.95}
          fill={isUv ? TINT.blueSoft : TINT.muted}
        >
          NaOH
        </text>
        {/* Stopcock valve body + rotating lever */}
        <rect
          x={38.8}
          y={27.5}
          width={10.4}
          height={4.2}
          rx={0.8}
          fill={isUv ? INK.navy : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.25}
        />
        <g transform={`translate(44 29.6) rotate(${effectiveValveOpen ? 90 : 0})`}>
          <rect
            x={-7.8}
            y={-1.2}
            width={15.6}
            height={2.4}
            rx={0.7}
            fill={effectiveValveOpen ? INK.blue : (isUv ? TINT.blueSoft : PAPER)}
            stroke={isUv ? PAPER : INK.navy}
            strokeWidth={0.25}
          />
          <circle cx={0} cy={0} r={1.25} fill={isUv ? PAPER : INK.navy} />
        </g>

        {/* Borosilicate Erlenmeyer flask glass backplate */}
        <path d={INNER_FLASK_PATH} fill={isUv ? INK.navy : PAPER} />
        <path d={OUTER_FLASK_PATH} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.25} />

        {/* Retort Stand Baseplate (y = 108..132 mm) */}
        <rect
          x={3}
          y={108}
          width={82}
          height={23.8}
          rx={1.2}
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.3}
        />
        <line x1={3.4} y1={109.8} x2={84.6} y2={109.8} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.25} />

        {/* Etched miniature S-curve titration plot (left side of baseplate) */}
        <rect
          x={7.5}
          y={110.8}
          width={33}
          height={10.2}
          fill={isUv ? '#0d1a3d' : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : TINT.fieldLine}
          strokeWidth={0.2}
        />
        {/* pH 7 equivalence crosshairs */}
        <line x1={equivX} y1={110.8} x2={equivX} y2={121.0} stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth={0.2} strokeDasharray="0.8 0.8" />
        <line x1={7.5} y1={equivY} x2={40.5} y2={equivY} stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth={0.2} strokeDasharray="0.8 0.8" />
        <polyline points={curvePoints} fill="none" stroke={isUv ? PAPER : INK.blue} strokeWidth={0.42} />
        <circle
          ref={curveDotRef}
          cx={8 + (INITIAL_ADDED / MAX_ADDED_ML) * 32}
          cy={120.5 - (titrationPh(INITIAL_ADDED) / 14) * 9.5}
          r={1.1}
          fill={isUv ? INK.lime : INK.navy}
          stroke={PAPER}
          strokeWidth={0.25}
        />
        <text x={43} y={114.8} fontFamily={FONT.display} fontWeight={600} fontSize={pt(8.5)} fill={isUv ? PAPER : INK.navy}>
          {tx({ es: 'AZUL BROMOTIMOL', en: 'BROMOTHYMOL BLUE' }, lang)}
        </text>
        <text x={82.5} y={114.8} textAnchor="end" fontFamily={FONT.code} fontSize={2.95} fill={isUv ? TINT.blueSoft : INK.blue}>
          {zoneLabel}
        </text>
      </svg>

      {/* Live DPR-aware liquid, wave, plume & falling-drop canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          pointerEvents: 'none',
          display: 'block',
        }}
      />

      {/* Foreground borosilicate glass specular highlights & mL etchings */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <path d={OUTER_FLASK_PATH} fill="none" stroke={isUv ? PAPER : INK.navy} strokeWidth={0.28} />
        {/* Blown-glass specular reflection along left conical wall (top-left LIGHT) */}
        <path
          d="M 36.8,63.0 L 16.5,101.2"
          fill="none"
          stroke={PAPER}
          strokeOpacity={isUv ? 0.45 : 0.82}
          strokeWidth={0.95}
          strokeLinecap="round"
        />
        <path
          d="M 38.4,64.8 L 19.8,100.2"
          fill="none"
          stroke={TINT.blueSoft}
          strokeOpacity={0.5}
          strokeWidth={0.28}
          strokeLinecap="round"
        />
        {/* Etched borosilicate volume ticks (75 / 50 / 25 mL) */}
        {[
          { y: 74, label: '75' },
          { y: 83, label: '50' },
          { y: 92, label: '25' },
        ].map((tick) => {
          const xr = FLASK_CX + flaskInnerHalfWidth(tick.y) - 1.5;
          return (
            <g key={tick.label}>
              <line x1={xr - 4.2} y1={tick.y} x2={xr} y2={tick.y} stroke={isUv ? PAPER : INK.navy} strokeWidth={0.26} />
              <text
                x={xr - 5.2}
                y={tick.y + 0.9}
                textAnchor="end"
                fontFamily={FONT.code}
                fontSize={2.95}
                fill={isUv ? PAPER : INK.navy}
                stroke={isUv ? INK.navy : PAPER}
                strokeWidth={0.85}
                paintOrder="stroke"
              >
                {tick.label}
              </text>
            </g>
          );
        })}
        <text
          x={FLASK_CX}
          y={57.5}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={2.95}
          fill={isUv ? TINT.blueSoft : TINT.muted}
        >
          100 mL
        </text>
      </svg>

      {/* Interactive stopcock tap hotspot (top burette) */}
      <button
        type="button"
        data-nodrag
        aria-pressed={effectiveValveOpen}
        aria-label={tx({
          es: effectiveValveOpen ? 'Cerrar llave de la bureta' : 'Abrir llave de la bureta para gotear NaOH',
          en: effectiveValveOpen ? 'Close burette stopcock' : 'Open burette stopcock to drip NaOH',
        }, lang)}
        onClick={toggleValve}
        style={{
          position: 'absolute',
          left: 33 * MM,
          top: 23 * MM,
          width: 22 * MM,
          height: 14 * MM,
          background: 'transparent',
          border: 0,
          cursor: 'pointer',
          padding: 0,
        }}
      />

      {/* Interactive flask body: click to drop +1 drop, drag across to swirl physically */}
      <div
        role="button"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: reducedMotion ? 'Matraz Erlenmeyer. Pulsa o da a Espacio para echar una gota.'
            : 'Matraz Erlenmeyer. Pulsa para echar una gota. Mueve el puntero o pulsa S para agitar.',
          en: reducedMotion ? 'Erlenmeyer flask. Click or press Space to add one drop.'
            : 'Erlenmeyer flask. Click to add a drop. Move the pointer or press S to swirl.',
        }, lang)}
        onClick={() => addDrops(DROP_ML)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            addDrops(DROP_ML);
          } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            addDrops(1.0);
          } else if (!reducedMotion && e.key.toLowerCase() === 's') {
            e.preventDefault();
            swirl();
          } else if (e.key === 'r' || e.key === 'R') {
            e.preventDefault();
            reset();
          }
        }}
        onPointerMove={(e) => {
          if (!active || reducedMotion) return;
          const prev = stateRef.current.lastPointerX;
          stateRef.current.lastPointerX = e.clientX;
          if (prev === null) return;
          const dx = e.clientX - prev;
          if (Math.abs(dx) > 2.5) {
            stateRef.current.sloshVel = Math.max(-4.5, Math.min(4.5, stateRef.current.sloshVel + dx * 0.04));
            ensureLoop();
          }
        }}
        onPointerLeave={() => { stateRef.current.lastPointerX = null; }}
        style={{
          position: 'absolute',
          left: 12 * MM,
          top: 56 * MM,
          width: 64 * MM,
          height: 51 * MM,
          cursor: 'pointer',
          background: 'transparent',
        }}
      />

      {/* Live tabular readout on the retort baseplate */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          left: 43 * MM,
          top: 116.3 * MM,
          width: 41 * MM,
          fontFamily: FONT.code,
          fontSize: 2.95 * MM,
          color: isUv ? PAPER : INK.navy,
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '-.02em',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {`pH ${titrationPh(INITIAL_ADDED).toFixed(2)} · ${INITIAL_ADDED.toFixed(2)}\u2009mL`}
      </output>

      {/* Four physical printed tabs along bottom of baseplate */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 5 * MM,
          right: 5 * MM,
          top: 123 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 0.9fr 0.95fr 0.85fr',
          gap: 1.4 * MM,
        }}
      >
        <button
          type="button"
          className="erl-btn"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: 2.95 * MM }}
          onClick={() => addDrops(DROP_ML)}
        >
          {tx({ es: '+1 gota', en: '+1 drop' }, lang)}
        </button>
        <button
          type="button"
          className="erl-btn"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: 2.95 * MM }}
          onClick={() => addDrops(1.0)}
        >
          +1{'\u2009'}mL
        </button>
        <button
          type="button"
          className="erl-btn"
          data-uv={isUv ? '' : undefined}
          aria-pressed={effectiveValveOpen}
          style={{ fontSize: 2.95 * MM }}
          onClick={toggleValve}
        >
          {effectiveValveOpen ? tx({ es: 'Parar', en: 'Stop' }, lang) : tx({ es: 'Gotear', en: 'Drip' }, lang)}
        </button>
        <button
          type="button"
          className="erl-btn"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: 2.95 * MM }}
          onClick={reset}
          title={tx({ es: 'Agitar y reiniciar a pH ácido', en: 'Reset to acidic sample' }, lang)}
        >
          {tx({ es: 'HCl', en: 'Reset' }, lang)}
        </button>
      </div>
    </div>
  );
}
