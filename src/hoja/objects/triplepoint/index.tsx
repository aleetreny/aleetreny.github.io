// Phase diagram of water & circular pressure sight-glass cell (124 × 96 mm).
//
// Asymmetric silhouette: notched brass-framed P-T phase plate with a protruding
// bolted Ø 46 mm circular sight-glass viewport showing 48 live H2O molecules
// freezing into hexagonal ice, boiling & freezing simultaneously at the triple
// point (0.01 °C, 612 Pa), or merging into a supercritical fluid (>374 °C, 22 MPa).

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  CRITICAL_LOG_P,
  CRITICAL_T,
  LOG_P_MAX,
  LOG_P_MIN,
  PHASE_PRESETS,
  TRIPLE_LOG_P,
  TRIPLE_T,
  T_MAX,
  T_MIN,
  classifyPhase,
  formatPressure,
  meltingTempC,
  sublimationLogP,
  vaporizationLogP,
  type PhasePresetId,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 124 mm
const H = meta.size.h; // 96 mm

// P-T diagram plot box in mm
const PLOT = { x: 10, y: 20, w: 62, h: 52 };
// Circular bolted sight-glass porthole in mm
const PORT = { cx: 98, cy: 29, rOuter: 23.5, rGlass: 18.8 };

const tToX = (t: number) => PLOT.x + ((t - T_MIN) / (T_MAX - T_MIN)) * PLOT.w;
const pToY = (logP: number) => PLOT.y + PLOT.h - ((logP - LOG_P_MIN) / (LOG_P_MAX - LOG_P_MIN)) * PLOT.h;
const xToT = (x: number) => Math.max(T_MIN, Math.min(T_MAX, T_MIN + ((x - PLOT.x) / PLOT.w) * (T_MAX - T_MIN)));
const yToP = (y: number) => Math.max(LOG_P_MIN, Math.min(LOG_P_MAX, LOG_P_MIN + ((PLOT.y + PLOT.h - y) / PLOT.h) * (LOG_P_MAX - LOG_P_MIN)));

type Molecule = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hx: number;
  hy: number;
  angle: number;
  role: number; // 0..2 used at triple point (ice / liquid / gas)
};

function createMolecules(): Molecule[] {
  const list: Molecule[] = [];
  // Build 48 hexagonal lattice home positions inside the circular porthole
  const pitch = 4.6;
  const homes: Array<[number, number]> = [];
  for (let row = -4; row <= 4; row += 1) {
    for (let col = -4; col <= 4; col += 1) {
      const hx = (col + (row % 2 === 0 ? 0 : 0.5)) * pitch;
      const hy = row * pitch * 0.866;
      if (Math.hypot(hx, hy) <= PORT.rGlass - 3.0) homes.push([hx, hy]);
    }
  }
  const count = Math.min(44, homes.length);
  for (let i = 0; i < count; i += 1) {
    const [hx, hy] = homes[i];
    const ang = (i * 2.39996) % (Math.PI * 2);
    list.push({
      x: hx,
      y: hy,
      vx: Math.cos(ang) * 14,
      vy: Math.sin(ang) * 14,
      hx,
      hy,
      angle: ang,
      role: i % 3,
    });
  }
  return list;
}

export default function TriplePointCell({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const awake = useAwake('triplepoint', active);
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [point, setPoint] = useState({ tempC: TRIPLE_T, logP: TRIPLE_LOG_P });
  const [preset, setPreset] = useState<PhasePresetId | null>('triple');

  const pointRef = useRef({ tempC: TRIPLE_T, logP: TRIPLE_LOG_P });
  const moleculesRef = useRef<Molecule[]>(createMolecules());
  const draggingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const timeRef = useRef(0);

  // Precompute exact thermodynamic phase boundary polylines in mm
  const curves = useMemo(() => {
    const sub: string[] = [];
    for (let i = 0; i <= 24; i += 1) {
      const t = T_MIN + ((TRIPLE_T - T_MIN) * i) / 24;
      const lp = sublimationLogP(t);
      if (lp >= LOG_P_MIN) sub.push(`${tToX(t).toFixed(2)},${pToY(lp).toFixed(2)}`);
    }
    const melt: string[] = [];
    for (let i = 0; i <= 20; i += 1) {
      const lp = TRIPLE_LOG_P + ((LOG_P_MAX - TRIPLE_LOG_P) * i) / 20;
      const t = meltingTempC(lp);
      melt.push(`${tToX(t).toFixed(2)},${pToY(lp).toFixed(2)}`);
    }
    const vap: string[] = [];
    for (let i = 0; i <= 36; i += 1) {
      const t = TRIPLE_T + ((CRITICAL_T - TRIPLE_T) * i) / 36;
      const lp = vaporizationLogP(t);
      vap.push(`${tToX(t).toFixed(2)},${pToY(lp).toFixed(2)}`);
    }
    return { sub: sub.join(' '), melt: melt.join(' '), vap: vap.join(' ') };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
    const sideMm = PORT.rGlass * 2;
    const target = Math.round(sideMm * scale);
    if (canvas.width !== target || canvas.height !== target) {
      canvas.width = target;
      canvas.height = target;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, sideMm, sideMm);

    const { tempC, logP } = pointRef.current;
    const phase = classifyPhase(tempC, logP);
    const mols = moleculesRef.current;
    const r = PORT.rGlass;

    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 0.25, 0, Math.PI * 2);
    ctx.clip();

    // Chamber background by phase
    ctx.fillStyle = isUv ? '#0d1a3d' : (phase === 'supercritical' ? TINT.selectedSoft : PAPER);
    ctx.fillRect(0, 0, sideMm, sideMm);

    // Phase-specific ambient liquid body or supercritical shimmer
    if (phase === 'liquid' || phase === 'triple') {
      const meniscusY = phase === 'triple' ? r + 1.5 : r - 3.5;
      ctx.fillStyle = isUv ? 'rgba(12, 74, 234, 0.32)' : TINT.selectedSoft;
      ctx.beginPath();
      ctx.moveTo(0, meniscusY);
      for (let x = 0; x <= sideMm; x += 2) {
        const wave = Math.sin(x * 0.45 + timeRef.current * (phase === 'triple' ? 9 : 3.2)) * (phase === 'triple' ? 0.95 : 0.35);
        ctx.lineTo(x, meniscusY + wave);
      }
      ctx.lineTo(sideMm, sideMm);
      ctx.lineTo(0, sideMm);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
      ctx.lineWidth = 0.32;
      ctx.stroke();
    } else if (phase === 'supercritical') {
      // Density fluctuation opalescence bands (critical opalescence!)
      for (let k = 0; k < 5; k += 1) {
        const ox = r + Math.cos(timeRef.current * 1.4 + k * 1.3) * 6;
        const oy = r + Math.sin(timeRef.current * 1.7 + k * 1.9) * 6;
        ctx.beginPath();
        ctx.arc(ox, oy, 7 + (k % 3) * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = isUv ? 'rgba(157, 180, 246, 0.14)' : 'rgba(12, 74, 234, 0.08)';
        ctx.fill();
      }
    }

    // Hydrogen-bond network lines in solid ice (and on the floating ice raft at triple point)
    if (phase === 'solid' || phase === 'triple') {
      ctx.strokeStyle = isUv ? TINT.blueSoft : TINT.blueSoft;
      ctx.lineWidth = 0.25;
      ctx.setLineDash([0.8, 0.7]);
      ctx.beginPath();
      for (let i = 0; i < mols.length; i += 1) {
        if (phase === 'triple' && mols[i].role !== 0) continue;
        for (let j = i + 1; j < mols.length; j += 1) {
          if (phase === 'triple' && mols[j].role !== 0) continue;
          const d = Math.hypot(mols[i].x - mols[j].x, mols[i].y - mols[j].y);
          if (d < 5.6) {
            ctx.moveTo(r + mols[i].x, r + mols[i].y);
            ctx.lineTo(r + mols[j].x, r + mols[j].y);
          }
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Boiling vapour bubbles rising at triple point!
    if (phase === 'triple') {
      for (let b = 0; b < 6; b += 1) {
        const u = ((timeRef.current * 0.9 + b * 0.17) % 1);
        const bx = r - 7 + b * 2.8 + Math.sin(timeRef.current * 6 + b) * 0.7;
        const by = sideMm - 4 - u * (r - 4);
        ctx.beginPath();
        ctx.arc(bx, by, 0.8 + u * 0.7, 0, Math.PI * 2);
        ctx.fillStyle = isUv ? INK.lime : PAPER;
        ctx.fill();
        ctx.strokeStyle = isUv ? PAPER : INK.navy;
        ctx.lineWidth = 0.22;
        ctx.stroke();
      }
    }

    // Draw H2O molecules (oxygen sphere + two angled hydrogen lobes)
    for (let i = 0; i < mols.length; i += 1) {
      const m = mols[i];
      const mx = r + m.x;
      const my = r + m.y;
      const isIce = phase === 'solid' || (phase === 'triple' && m.role === 0);
      const isGas = phase === 'gas' || (phase === 'triple' && m.role === 2);

      // Two H atoms at 104.5° bond angle
      const hDist = 1.18;
      const a1 = m.angle - 0.91;
      const a2 = m.angle + 0.91;
      ctx.fillStyle = isUv ? TINT.blueSoft : PAPER;
      ctx.strokeStyle = isUv ? PAPER : INK.navy;
      ctx.lineWidth = 0.2;
      for (const a of [a1, a2]) {
        ctx.beginPath();
        ctx.arc(mx + Math.cos(a) * hDist, my + Math.sin(a) * hDist, 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Central O atom
      ctx.beginPath();
      ctx.arc(mx, my, 1.05, 0, Math.PI * 2);
      ctx.fillStyle = isIce
        ? (isUv ? PAPER : TINT.blueSoft)
        : isGas
          ? (isUv ? TINT.blueSoft : INK.navy)
          : phase === 'supercritical'
            ? (i % 7 === 0 ? INK.lime : INK.blue)
            : INK.blue;
      ctx.fill();
      ctx.strokeStyle = isUv ? PAPER : INK.navy;
      ctx.lineWidth = 0.22;
      ctx.stroke();
    }

    // Glass porthole specular arc (top-left LIGHT)
    ctx.beginPath();
    ctx.arc(r, r, r - 2.2, Math.PI * 1.12, Math.PI * 1.44);
    ctx.strokeStyle = PAPER;
    ctx.globalAlpha = isUv ? 0.35 : 0.78;
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();
    canvasPainted(canvas);
  }, [isUv, pxPerMm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAmbientFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const stepMolecules = useCallback((dt: number) => {
    const { tempC, logP } = pointRef.current;
    const phase = classifyPhase(tempC, logP);
    const mols = moleculesRef.current;
    const bound = PORT.rGlass - 2.3;
    const thermal = 0.55 + Math.max(0, (tempC - T_MIN) / (T_MAX - T_MIN)) * 1.85;
    timeRef.current += dt;

    for (let i = 0; i < mols.length; i += 1) {
      const m = mols[i];
      if (phase === 'solid') {
        // Spring tightly onto hexagonal ice-Ih lattice with subtle zero-point/thermal jitter
        const jitterX = Math.sin(timeRef.current * 14 + i * 2.1) * 0.28 * thermal;
        const jitterY = Math.cos(timeRef.current * 13 + i * 1.7) * 0.28 * thermal;
        m.x += (m.hx + jitterX - m.x) * Math.min(1, dt * 8);
        m.y += (m.hy + jitterY - m.y) * Math.min(1, dt * 8);
        m.angle += Math.sin(timeRef.current * 5 + i) * dt * 0.4;
      } else if (phase === 'triple') {
        if (m.role === 0) {
          // Floating hexagonal ice cluster bobbing at the meniscus!
          const txPos = m.hx * 0.48 - 3.5;
          const tyPos = m.hy * 0.48 + 1.0 + Math.sin(timeRef.current * 3.5) * 0.8;
          m.x += (txPos - m.x) * Math.min(1, dt * 5);
          m.y += (tyPos - m.y) * Math.min(1, dt * 5);
        } else if (m.role === 1) {
          // Boiling liquid in lower half
          m.x += m.vx * dt * 0.65;
          m.y += m.vy * dt * 0.65;
          if (m.y < 2.2) { m.y = 2.2; m.vy = Math.abs(m.vy); }
          const dist = Math.hypot(m.x, m.y);
          if (dist > bound) {
            m.x = (m.x / dist) * bound;
            m.y = (m.y / dist) * bound;
            m.vx = -m.vx;
            m.vy = -m.vy;
          }
        } else {
          // Rising vapour in upper half
          m.x += m.vx * dt * 1.3;
          m.y += m.vy * dt * 1.3;
          if (m.y > 0.5) { m.y = 0.5; m.vy = -Math.abs(m.vy); }
          const dist = Math.hypot(m.x, m.y);
          if (dist > bound) {
            m.x = (m.x / dist) * bound;
            m.y = (m.y / dist) * bound;
            m.vx = -m.vx;
            m.vy = -m.vy;
          }
        }
        m.angle += dt * 1.8;
      } else if (phase === 'liquid') {
        // Sloshing dense liquid in lower 65% of porthole
        m.x += m.vx * dt * 0.55 * thermal;
        m.y += m.vy * dt * 0.55 * thermal;
        if (m.y < -3.2) { m.y = -3.2; m.vy = Math.abs(m.vy); }
        const dist = Math.hypot(m.x, m.y);
        if (dist > bound) {
          m.x = (m.x / dist) * bound;
          m.y = (m.y / dist) * bound;
          m.vx = -m.vx;
          m.vy = -m.vy;
        }
        m.angle += dt * 1.5;
      } else {
        // Fast ballistic gas or dense swirling supercritical fluid
        const speedMul = phase === 'supercritical' ? 1.45 : 1.75 * thermal;
        m.x += m.vx * dt * speedMul;
        m.y += m.vy * dt * speedMul;
        const dist = Math.hypot(m.x, m.y);
        if (dist > bound) {
          const nx = m.x / dist;
          const ny = m.y / dist;
          m.x = nx * bound;
          m.y = ny * bound;
          const dot = m.vx * nx + m.vy * ny;
          m.vx -= 2 * dot * nx;
          m.vy -= 2 * dot * ny;
        }
        m.angle += dt * 3.5;
      }
    }
  }, []);

  useEffect(() => {
    pointRef.current = point;
    if (reducedMotion) {
      stepMolecules(0.08);
    }
    draw();
  }, [draw, point, isUv, pxPerMm, reducedMotion, stepMolecules]);

  useEffect(() => {
    if (!awake || reducedMotion || pxPerMm < 1.2) {
      stopLoop();
      return;
    }
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      stepMolecules(dt);
      draw();
      rafRef.current = requestAmbientFrame(tick);
    };
    rafRef.current = requestAmbientFrame(tick);
    return stopLoop;
  }, [awake, draw, pxPerMm, reducedMotion, stepMolecules, stopLoop]);

  const updateFromPointer = (clientX: number, clientY: number, el: Element) => {
    const box = el.getBoundingClientRect();
    const mx = ((clientX - box.left) / box.width) * PLOT.w + PLOT.x;
    const my = ((clientY - box.top) / box.height) * PLOT.h + PLOT.y;
    const next = { tempC: Math.round(xToT(mx) * 10) / 10, logP: yToP(my) };
    pointRef.current = next;
    setPreset(null);
    setPoint(next);
  };

  const pickPreset = (id: PhasePresetId) => {
    const p = PHASE_PRESETS[id];
    const next = { tempC: p.tempC, logP: p.logP };
    pointRef.current = next;
    setPreset(id);
    setPoint(next);
  };

  const phase = classifyPhase(point.tempC, point.logP);
  const phaseTitle =
    phase === 'triple'
      ? tx({ es: 'PUNTO TRIPLE · 3 FASES', en: 'TRIPLE POINT · 3 PHASES' }, lang)
      : phase === 'supercritical'
        ? tx({ es: 'FLUIDO SUPERCRÍTICO', en: 'SUPERCRITICAL FLUID' }, lang)
        : phase === 'solid'
          ? tx({ es: 'HIELO Ih · SÓLIDO', en: 'ICE Ih · SOLID' }, lang)
          : phase === 'liquid'
            ? tx({ es: 'AGUA LÍQUIDA', en: 'LIQUID WATER' }, lang)
            : tx({ es: 'VAPOR DE AGUA', en: 'WATER VAPOUR' }, lang);

  const curX = tToX(point.tempC);
  const curY = pToY(point.logP);
  const tpX = tToX(TRIPLE_T);
  const tpY = pToY(TRIPLE_LOG_P);
  const cpX = tToX(CRITICAL_T);
  const cpY = pToY(CRITICAL_LOG_P);

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        background: 'transparent',
        userSelect: 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Asymmetric pressure-vessel instrument chassis + circular protruding porthole */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
        aria-hidden="true"
      >
        {/* Main notched instrument plate silhouette (cut down on top-left so porthole stands proud!) */}
        <path
          d="M 8,12 L 76,12 L 82,22 L 122,22 L 122,95.4 L 2,95.4 L 2,18 Z"
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.34}
        />
        <text x={10} y={17.6} fontFamily={FONT.display} fontWeight={600} fontSize={pt(9.2)} fill={isUv ? PAPER : INK.navy}>
          {tx({ es: 'DIAGRAMA P–T · H₂O', en: 'P–T DIAGRAM · H₂O' }, lang)}
        </text>

        {/* P-T Plot interior */}
        <rect
          x={PLOT.x}
          y={PLOT.y}
          width={PLOT.w}
          height={PLOT.h}
          fill={isUv ? '#0d1a3d' : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.28}
        />

        {/* Supercritical shaded corner zone above critical point */}
        <rect
          x={cpX}
          y={PLOT.y}
          width={PLOT.x + PLOT.w - cpX}
          height={cpY - PLOT.y}
          fill={isUv ? 'rgba(12, 74, 234, 0.35)' : TINT.selectedSoft}
        />
        <line x1={cpX} y1={PLOT.y} x2={cpX} y2={cpY} stroke={isUv ? TINT.blueSoft : INK.blue} strokeWidth={0.22} strokeDasharray="1 1" />
        <line x1={cpX} y1={cpY} x2={PLOT.x + PLOT.w} y2={cpY} stroke={isUv ? TINT.blueSoft : INK.blue} strokeWidth={0.22} strokeDasharray="1 1" />

        {/* 1 atm horizontal reference dashed line */}
        <line
          x1={PLOT.x}
          y1={pToY(Math.log10(101_325))}
          x2={PLOT.x + PLOT.w}
          y2={pToY(Math.log10(101_325))}
          stroke={isUv ? 'rgba(157, 180, 246, 0.35)' : TINT.fieldLine}
          strokeWidth={0.22}
          strokeDasharray="1.3 1.1"
        />

        {/* Real thermodynamic phase curves: Sublimation, Negative-slope Melting, Vaporization */}
        <polyline points={curves.sub} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.44} />
        <polyline points={curves.melt} fill="none" stroke={isUv ? INK.lime : INK.blue} strokeWidth={0.48} />
        <polyline points={curves.vap} fill="none" stroke={isUv ? PAPER : INK.navy} strokeWidth={0.48} />

        {/* Region annotations inside plot */}
        <text x={11.8} y={34} fontFamily={FONT.code} fontSize={pt(6.6)} fill={isUv ? TINT.blueSoft : TINT.muted}>
          {tx({ es: 'HIELO', en: 'ICE' }, lang)}
        </text>
        <text x={32} y={34} fontFamily={FONT.code} fontSize={pt(6.6)} fill={isUv ? PAPER : INK.blue}>
          {tx({ es: 'LÍQUIDO', en: 'LIQUID' }, lang)}
        </text>
        <text x={45} y={64} fontFamily={FONT.code} fontSize={pt(6.6)} fill={isUv ? TINT.blueSoft : TINT.muted}>
          {tx({ es: 'VAPOR', en: 'GAS' }, lang)}
        </text>

        {/* Triple point & Critical point landmark dots */}
        <circle cx={tpX} cy={tpY} r={1.25} fill={PAPER} stroke={INK.navy} strokeWidth={0.35} />
        <text x={tpX + 2.2} y={tpY + 3.4} fontFamily={FONT.code} fontSize={pt(6.2)} fill={isUv ? TINT.blueSoft : INK.navy}>
          PT
        </text>
        <circle cx={cpX} cy={cpY} r={1.25} fill={INK.blue} stroke={PAPER} strokeWidth={0.3} />
        <text x={cpX - 2.2} y={cpY - 1.8} textAnchor="end" fontFamily={FONT.code} fontSize={pt(6.2)} fill={isUv ? TINT.blueSoft : INK.blue}>
          PC
        </text>

        {/* Axis labels */}
        <text x={PLOT.x} y={76.2} fontFamily={FONT.code} fontSize={pt(6.4)} fill={isUv ? TINT.blueSoft : TINT.muted}>−60°C</text>
        <text x={PLOT.x + PLOT.w} y={76.2} textAnchor="end" fontFamily={FONT.code} fontSize={pt(6.4)} fill={isUv ? TINT.blueSoft : TINT.muted}>440°C</text>
        <text x={5.4} y={PLOT.y + PLOT.h / 2} textAnchor="middle" transform={`rotate(-90 5.4 ${PLOT.y + PLOT.h / 2})`} fontFamily={FONT.code} fontSize={pt(6.4)} fill={isUv ? TINT.blueSoft : TINT.muted}>
          log P
        </text>

        {/* Live cursor crosshair & single lime state beacon! */}
        <line x1={curX} y1={PLOT.y} x2={curX} y2={PLOT.y + PLOT.h} stroke={isUv ? TINT.blueSoft : INK.blue} strokeWidth={0.22} opacity={0.55} />
        <line x1={PLOT.x} y1={curY} x2={PLOT.x + PLOT.w} y2={curY} stroke={isUv ? TINT.blueSoft : INK.blue} strokeWidth={0.22} opacity={0.55} />
        <circle cx={curX} cy={curY} r={2.2} fill={INK.lime} stroke={INK.navy} strokeWidth={0.36} />

        {/* Bolted circular pressure-vessel porthole bezel protruding at top-right */}
        <circle cx={PORT.cx} cy={PORT.cy} r={PORT.rOuter} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.36} />
        <circle cx={PORT.cx} cy={PORT.cy} r={PORT.rGlass + 0.5} fill={isUv ? '#0d1a3d' : PAPER} stroke={isUv ? PAPER : INK.navy} strokeWidth={0.28} />
        {/* 8 machined flange bolts around the porthole ring */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const bx = PORT.cx + Math.cos(a) * (PORT.rGlass + 2.6);
          const by = PORT.cy + Math.sin(a) * (PORT.rGlass + 2.6);
          return (
            <circle key={i} cx={bx} cy={by} r={1.05} fill={isUv ? INK.blue : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} />
          );
        })}

        {/* Phase readout box right below circular porthole */}
        <rect x={75.5} y={55.5} width={43.5} height={16.5} fill={isUv ? '#0d1a3d' : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.24} />
        <text x={97.25} y={61.2} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={pt(8.2)} fill={isUv ? PAPER : INK.navy}>
          {phaseTitle}
        </text>
        <text x={97.25} y={68.0} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(7.2)} fill={isUv ? TINT.blueSoft : INK.blue}>
          {`${point.tempC.toFixed(1)}°C · ${formatPressure(point.logP)}`}
        </text>
      </svg>

      {/* Live H2O molecular viewport canvas centered inside circular porthole */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: (PORT.cx - PORT.rGlass) * MM,
          top: (PORT.cy - PORT.rGlass) * MM,
          width: PORT.rGlass * 2 * MM,
          height: PORT.rGlass * 2 * MM,
          borderRadius: '50%',
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {/* Interactive draggable P-T plot surface */}
      <div
        role="application"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: `Diagrama de fases del agua en ${point.tempC.toFixed(1)} grados y ${formatPressure(point.logP)}. Arrastra o usa las flechas.`,
          en: `Water phase diagram at ${point.tempC.toFixed(1)} degrees Celsius and ${formatPressure(point.logP)}. Drag or use arrow keys.`,
        }, lang)}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.focus({ preventScroll: true });
          draggingRef.current = true;
          updateFromPointer(e.clientX, e.clientY, e.currentTarget);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!active || !draggingRef.current) return;
          updateFromPointer(e.clientX, e.clientY, e.currentTarget);
        }}
        onPointerUp={() => { draggingRef.current = false; }}
        onLostPointerCapture={() => { draggingRef.current = false; }}
        onKeyDown={(e) => {
          if (!active) return;
          const stepT = e.shiftKey ? 25 : 8;
          const stepP = e.shiftKey ? 0.45 : 0.16;
          if (e.key === 'ArrowRight') setPoint((p) => ({ ...p, tempC: Math.min(T_MAX, +(p.tempC + stepT).toFixed(1)) }));
          else if (e.key === 'ArrowLeft') setPoint((p) => ({ ...p, tempC: Math.max(T_MIN, +(p.tempC - stepT).toFixed(1)) }));
          else if (e.key === 'ArrowUp') setPoint((p) => ({ ...p, logP: Math.min(LOG_P_MAX, p.logP + stepP) }));
          else if (e.key === 'ArrowDown') setPoint((p) => ({ ...p, logP: Math.max(LOG_P_MIN, p.logP - stepP) }));
          else return;
          setPreset(null);
          e.preventDefault();
        }}
        style={{
          position: 'absolute',
          left: PLOT.x * MM,
          top: PLOT.y * MM,
          width: PLOT.w * MM,
          height: PLOT.h * MM,
          cursor: 'crosshair',
          touchAction: 'none',
          background: 'transparent',
        }}
      />

      {/* Four physical preset tabs along bottom edge */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 6 * MM,
          right: 6 * MM,
          top: 84.5 * MM,
          display: 'grid',
          gridTemplateColumns: '1.15fr 0.9fr 1fr 1.05fr',
          gap: 1.8 * MM,
        }}
      >
        {(['malaga', 'everest', 'triple', 'supercritical'] as const).map((id) => (
          <button
            key={id}
            type="button"
            className="tp-tab"
            data-uv={isUv ? '' : undefined}
            aria-pressed={preset === id}
            style={{ fontSize: pt(7.6) * MM }}
            onClick={() => pickPreset(id)}
          >
            {tx({ es: PHASE_PRESETS[id].es, en: PHASE_PRESETS[id].en }, lang)}
          </button>
        ))}
      </div>
    </div>
  );
}
