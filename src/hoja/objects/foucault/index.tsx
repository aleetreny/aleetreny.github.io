// Top-down Foucault pendulum observatory well set by default at Málaga's latitude (36°43′N).
// Octagonal brass compass ring with 4 cardinal mounting lugs, 24 knock-down perimeter pegs,
// live Coriolis rosette trail, and geographic latitude switcher (Málaga / N. Pole / Equator / Buenos Aires).

import '../kit/object-style.css';
import './foucault.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  PEG_COUNT,
  STATIONS,
  bobHitsPeg,
  foucaultBobPosition,
  fullRotationHours,
  pegAngleRad,
  precessionDegPerHour,
  type StationId,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 112 mm
const H = meta.size.h; // 118 mm
const CX = 56;
const CY = 48.5;
const OUTER_R = 47;
const PIT_R = 35.8;
const PEG_R = 31.4;
const AMP_R = 30.8;
const TRAIL_MAX = 320;
const STATION_ORDER: readonly StationId[] = ['malaga', 'pole', 'equator', 'ba'];

function octagonPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 8 }, (_, i) => {
    const a = ((i * 45 + 22.5) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

type SimState = {
  simHours: number;
  oscPhase: number;
  startAngle: number;
  /** 0 = upright, >0..1 = toppling radially outward */
  pegs: number[];
  trail: Array<{ x: number; y: number }>;
};

function makeInitialSim(latDeg: number, startAngle = -Math.PI / 2): SimState {
  const sim: SimState = {
    simHours: 0,
    oscPhase: 0,
    startAngle,
    pegs: new Array<number>(PEG_COUNT).fill(0),
    trail: [],
  };
  // Pre-seed ~2.8 simulated hours so 2–3 pairs of pegs are already knocked over on first glance!
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    sim.simHours = (i / steps) * 2.8;
    sim.oscPhase = (i / steps) * 14 * Math.PI;
    const pos = foucaultBobPosition(sim.simHours, sim.oscPhase, sim.startAngle, latDeg, AMP_R);
    sim.trail.push({ x: CX + pos.x, y: CY + pos.y });
    for (let p = 0; p < PEG_COUNT; p++) {
      if (sim.pegs[p] === 0 && bobHitsPeg(pos.x, pos.y, p, PEG_R, 3.0)) {
        sim.pegs[p] = 1;
      }
    }
  }
  return sim;
}

export default function FoucaultPendulum({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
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
  const awake = useAwake('foucault', active);

  const [stationId, setStationId] = useState<StationId>('malaga');
  const [running, setRunning] = useState(true);
  const stationRef = useRef(STATIONS.malaga);
  const simRef = useRef<SimState>(makeInitialSim(STATIONS.malaga.latDeg));
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);
  const lastReadoutRef = useRef(0);

  const station = STATIONS[stationId];
  useEffect(() => { stationRef.current = station; }, [station]);
  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);

  const outerOct = useMemo(() => octagonPoints(CX, CY, OUTER_R), []);
  const innerOct = useMemo(() => octagonPoints(CX, CY, OUTER_R - 2.6), []);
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
    const sim = simRef.current;
    const st = stationRef.current;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, PIT_R - 0.3, 0, Math.PI * 2);
    ctx.clip();

    // Rosette / swing-plane trail on observatory floor
    if (sim.trail.length > 1) {
      ctx.save();
      ctx.lineWidth = 0.28;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.blue;
      const chunks = 4;
      const stride = Math.ceil(sim.trail.length / chunks);
      for (let c = 0; c < chunks; c++) {
        const sIdx = Math.max(0, c * stride - 1);
        const eIdx = Math.min(sim.trail.length - 1, (c + 1) * stride);
        if (eIdx <= sIdx) continue;
        ctx.globalAlpha = (uv ? 0.55 : 0.38) * ((c + 1) / chunks);
        ctx.beginPath();
        ctx.moveTo(sim.trail[sIdx].x, sim.trail[sIdx].y);
        for (let i = sIdx + 1; i <= eIdx; i++) {
          ctx.lineTo(sim.trail[i].x, sim.trail[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Current instantaneous precession plane diameter line
    const bob = foucaultBobPosition(sim.simHours, sim.oscPhase, sim.startAngle, st.latDeg, AMP_R);
    ctx.save();
    ctx.strokeStyle = uv ? INK.lime : INK.navy;
    ctx.globalAlpha = uv ? 0.45 : 0.32;
    ctx.lineWidth = 0.26;
    ctx.setLineDash([1.3, 1.3]);
    ctx.beginPath();
    ctx.moveTo(CX - Math.cos(bob.planeAngleRad) * (PIT_R - 2), CY - Math.sin(bob.planeAngleRad) * (PIT_R - 2));
    ctx.lineTo(CX + Math.cos(bob.planeAngleRad) * (PIT_R - 2), CY + Math.sin(bob.planeAngleRad) * (PIT_R - 2));
    ctx.stroke();
    ctx.restore();

    // 24 brass perimeter pegs: upright pins vs knocked flat radially outward
    for (let i = 0; i < PEG_COUNT; i++) {
      const a = pegAngleRad(i);
      const px = CX + Math.cos(a) * PEG_R;
      const py = CY + Math.sin(a) * PEG_R;
      const fallen = sim.pegs[i];
      if (fallen > 0.05) {
        // Knocked flat radially outward onto observatory marble
        const len = 3.2 * fallen;
        const tipX = px + Math.cos(a) * len;
        const tipY = py + Math.sin(a) * len;
        ctx.save();
        ctx.strokeStyle = uv ? TINT.blueSoft : TINT.muted;
        ctx.lineWidth = 0.95;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.fillStyle = uv ? INK.navy : PAPER;
        ctx.beginPath();
        ctx.arc(px, py, 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Standing upright brass peg with tiny top-left-lit shadow
        ctx.save();
        ctx.fillStyle = INK.navy;
        ctx.globalAlpha = uv ? 0.35 : 0.16;
        ctx.beginPath();
        ctx.ellipse(px + 0.65, py + 0.8, 0.95, 0.65, 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = uv ? PAPER : INK.navy;
        ctx.beginPath();
        ctx.arc(px, py, 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = uv ? INK.blue : PAPER;
        ctx.beginPath();
        ctx.arc(px - 0.25, py - 0.25, 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Bob floor shadow (offset along top-left LIGHT)
    const bx = CX + bob.x;
    const by = CY + bob.y;
    ctx.save();
    ctx.fillStyle = INK.navy;
    ctx.globalAlpha = uv ? 0.38 : 0.16;
    ctx.beginPath();
    ctx.arc(bx + 1.8, by + 2.2, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Long dome suspension wire seen in slight top-down perspective toward zenith (CX, CY)
    ctx.save();
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 0.24;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Machined brass Foucault bob
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(bx, by, 4.0, 0, Math.PI * 2);
    ctx.fillStyle = uv ? INK.navy : TINT.paperSoft;
    ctx.fill();
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.38;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = uv ? INK.blue : PAPER;
    ctx.fill();
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.24;
    ctx.stroke();

    // Single lime plumb-point center cap
    ctx.beginPath();
    ctx.arc(bx, by, 1.15, 0, Math.PI * 2);
    ctx.fillStyle = INK.lime;
    ctx.fill();
    ctx.strokeStyle = INK.navy;
    ctx.lineWidth = 0.22;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    const now = performance.now();
    if (readoutRef.current && now - lastReadoutRef.current > 90) {
      lastReadoutRef.current = now;
      const rate = precessionDegPerHour(st.latDeg);
      const knocked = sim.pegs.filter((p) => p > 0.5).length;
      const sign = rate > 0.01 ? '↻ +' : rate < -0.01 ? '↺ ' : '· ';
      const text = `${sign}${rate.toFixed(2)}\u2009°/h · ${sim.simHours.toFixed(1)}\u2009h · ${knocked}/${PEG_COUNT}`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, []);

  useEffect(() => {
    draw();
  }, [draw, isUv, pxPerMm, stationId]);

  useEffect(() => {
    if (!awake || reducedMotion || !running) return;
    let rafId = 0;
    let last = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.045, (now - last) / 1000);
      last = now;

      const sim = simRef.current;
      const st = stationRef.current;
      // Accelerated time: 1 simulated hour every ~2.4 seconds, natural pendulum cadence ~0.55 Hz
      sim.simHours = (sim.simHours + dt * 0.42) % 999;
      sim.oscPhase += dt * 3.6;

      const pos = foucaultBobPosition(sim.simHours, sim.oscPhase, sim.startAngle, st.latDeg, AMP_R);
      sim.trail.push({ x: CX + pos.x, y: CY + pos.y });
      if (sim.trail.length > TRAIL_MAX) sim.trail.shift();

      for (let i = 0; i < PEG_COUNT; i++) {
        if (sim.pegs[i] === 0 && bobHitsPeg(pos.x, pos.y, i, PEG_R, 3.0)) {
          sim.pegs[i] = 0.15;
        } else if (sim.pegs[i] > 0 && sim.pegs[i] < 1) {
          sim.pegs[i] = Math.min(1, sim.pegs[i] + dt * 5.2);
        }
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

  const resetPit = (newLatDeg = station.latDeg, startAngle = -Math.PI / 2) => {
    simRef.current = {
      simHours: 0,
      oscPhase: 0,
      startAngle,
      pegs: new Array<number>(PEG_COUNT).fill(0),
      trail: [{ x: CX + Math.cos(startAngle) * AMP_R, y: CY + Math.sin(startAngle) * AMP_R }],
    };
    const pos = foucaultBobPosition(0, 0, startAngle, newLatDeg, AMP_R);
    for (let i = 0; i < PEG_COUNT; i++) {
      if (bobHitsPeg(pos.x, pos.y, i, PEG_R, 3.0)) simRef.current.pegs[i] = 1;
    }
    draw();
  };

  const stepOneHour = () => {
    const sim = simRef.current;
    const st = stationRef.current;
    for (let k = 0; k < 48; k++) {
      sim.simHours += 1 / 48;
      sim.oscPhase += (Math.PI * 2) / 12;
      const pos = foucaultBobPosition(sim.simHours, sim.oscPhase, sim.startAngle, st.latDeg, AMP_R);
      sim.trail.push({ x: CX + pos.x, y: CY + pos.y });
      if (sim.trail.length > TRAIL_MAX) sim.trail.shift();
      for (let i = 0; i < PEG_COUNT; i++) {
        if (sim.pegs[i] === 0 && bobHitsPeg(pos.x, pos.y, i, PEG_R, 3.0)) sim.pegs[i] = 1;
      }
    }
    draw();
  };

  const onPitClick = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W - CX;
    const y = ((e.clientY - box.top) / box.height) * H - CY;
    if (Math.hypot(x, y) > PIT_R) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    const heading = Math.atan2(y, x);
    resetPit(station.latDeg, heading);
    if (!reducedMotion) setRunning(true);
  };

  const period = fullRotationHours(station.latDeg);
  const periodLabel = Number.isFinite(period) ? `T ${period.toFixed(1)}\u2009h` : 'T ∞';
  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const fill = isUv ? INK.navy : PAPER;
  const pitBg = isUv ? '#0d1a3d' : TINT.paperSoft;

  return (
    <div
      data-foucault-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Octagonal brass observatory well with cardinal mounting lugs & lower station plinth */}
      <svg
        aria-hidden="true"
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        {/* 4 cardinal brass anchor lugs seated flush into the octagon flats */}
        {[
          { x: CX - 5.5, y: 1.0, w: 11, h: 6.0 },
          { x: CX - 5.5, y: 89.5, w: 11, h: 6.5 },
          { x: 7.2, y: CY - 5.5, w: 7.0, h: 11 },
          { x: W - 14.2, y: CY - 5.5, w: 7.0, h: 11 },
        ].map((lug, idx) => (
          <rect key={idx} x={lug.x} y={lug.y} width={lug.w} height={lug.h} rx={1.2} fill={pitBg} stroke={stroke} strokeWidth={0.3} />
        ))}

        {/* Octagonal outer brass gallery */}
        <polygon points={outerOct} fill={fill} stroke={stroke} strokeWidth={0.34} strokeLinejoin="round" />
        <polygon points={innerOct} fill="none" stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} />

        {/* Recessed circular observatory floor pit */}
        <circle cx={CX} cy={CY} r={PIT_R} fill={pitBg} stroke={stroke} strokeWidth={0.32} />
        <circle cx={CX} cy={CY} r={PEG_R} fill="none" stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} strokeDasharray="1.1 1.3" />
        <circle cx={CX} cy={CY} r={15} fill="none" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.2} />

        {/* 24 azimuth degree ticks & cardinal letters */}
        {Array.from({ length: 24 }, (_, i) => {
          const a = pegAngleRad(i);
          const major = i % 6 === 0;
          const r1 = PIT_R;
          const r2 = PIT_R + (major ? 2.1 : 1.3);
          return (
            <line
              key={i}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={major ? stroke : isUv ? INK.blue : TINT.muted}
              strokeWidth={major ? 0.3 : 0.2}
            />
          );
        })}

        {/* Compass axes inside floor */}
        <line x1={CX - PIT_R + 2} y1={CY} x2={CX + PIT_R - 2} y2={CY} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.2} />
        <line x1={CX} y1={CY - PIT_R + 2} x2={CX} y2={CY + PIT_R - 2} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.2} />

        {/* Cardinal markers centred cleanly inside the wide octagonal brass bezel */}
        <text x={CX} y={CY - 39.2} textAnchor="middle" dominantBaseline="central" fontFamily={FONT.code} fontSize={2.65} fill={isUv ? PAPER : INK.navy}>N</text>
        <text x={CX} y={CY + 39.2} textAnchor="middle" dominantBaseline="central" fontFamily={FONT.code} fontSize={2.65} fill={isUv ? TINT.blueSoft : TINT.muted}>S</text>
        <text x={CX - 39.6} y={CY} textAnchor="middle" dominantBaseline="central" fontFamily={FONT.code} fontSize={2.65} fill={isUv ? TINT.blueSoft : TINT.muted}>{lang === 'es' ? 'O' : 'W'}</text>
        <text x={CX + 39.6} y={CY} textAnchor="middle" dominantBaseline="central" fontFamily={FONT.code} fontSize={2.65} fill={isUv ? TINT.blueSoft : TINT.muted}>E</text>

        {/* Centre medallion engraved with station coordinate */}
        <text x={CX} y={CY - 17.5} textAnchor="middle" fontFamily={FONT.code} fontSize={2.65} fill={isUv ? TINT.blueSoft : TINT.muted}>
          {`${station.coordLabel} · ${periodLabel}`}
        </text>
        <circle cx={CX} cy={CY} r={1.6} fill={fill} stroke={stroke} strokeWidth={0.25} />

        {/* Lower control apron integrated onto bottom of octagon */}
        <path
          d="M 8 94.5 L 104 94.5 L 108 99 L 108 117.2 L 4 117.2 L 4 99 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={0.32}
        />
        <text
          x={8.5}
          y={101.6}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(7.8)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.05em"
        >
          {tx({ es: 'FOUCAULT', en: 'FOUCAULT' }, lang)}
        </text>
      </svg>

      {/* Live canvas for pegs, Coriolis trace, wire & bob */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="foucault-canvas"
        tabIndex={0}
        aria-label={label(
          `Péndulo de Foucault en ${station.nameEs} (${station.coordLabel}). Pulsa en el foso para cambiar el rumbo de lanzamiento.`,
          `Foucault pendulum in ${station.nameEn} (${station.coordLabel}). Click inside the pit to launch along a new heading.`,
        )}
        onPointerDown={onPitClick}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === ' ' || e.key === 'Enter') {
            if (reducedMotion) stepOneHour();
            else setRunning((v) => !v);
          } else if (e.key === 'r' || e.key === 'R') {
            resetPit();
          } else return;
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          cursor: 'crosshair',
          touchAction: 'none',
        }}
      />

      {/* Imperative mono telemetry readout */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 8.5 * MM,
          top: 97.6 * MM,
          fontFamily: FONT.code,
          fontSize: 2.65 * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        ↻ +8.99{'\u2009'}°/h · 2.8{'\u2009'}h · 4/24
      </output>

      {/* Latitude selector + Pause/Reset buttons */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 6.5 * MM,
          right: 6.5 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1.15fr 1fr 1.15fr 1.15fr 0.95fr 0.9fr',
          gap: 1.0 * MM,
        }}
      >
        {STATION_ORDER.map((id) => {
          const st = STATIONS[id];
          return (
            <button
              key={id}
              type="button"
              className="foucault-tab"
              aria-pressed={stationId === id}
              onClick={() => {
                setStationId(id);
                resetPit(st.latDeg);
              }}
            >
              {lang === 'es' ? st.nameEs : st.nameEn}
            </button>
          );
        })}

        <button
          type="button"
          className="foucault-tab"
          aria-pressed={reducedMotion ? undefined : running}
          onClick={() => {
            if (!active) return;
            if (reducedMotion) stepOneHour();
            else setRunning((v) => !v);
          }}
        >
          {reducedMotion ? label('+1h', '+1h') : running ? label('Pausa', 'Pause') : label('Girar', 'Run')}
        </button>

        <button
          type="button"
          className="foucault-tab"
          aria-label={label('Reponer los 24 pivotes', 'Reset all 24 pegs')}
          onClick={() => resetPit()}
        >
          ↻
        </button>
      </div>
    </div>
  );
}
