// ISO A6 landscape (148 × 105 mm) biological scaling law instrument:
// Kleiber's 3/4 Metabolic Law & the ~1-Billion-Heartbeats Mammal Invariant.
//
// Left panel: log–log plot spanning 8 orders of magnitude (shrew 2.5 g to blue
// whale 140 t) showing Kleiber's M^(3/4) power law, optional naive Euclidean
// M^(2/3) comparison line, and 8 clickable mammals (with Human highlighted as
// the 2.9-billion-beat modern outlier).
// Right panel: live physiological pulse chamber beating at the selected
// animal's REAL resting heart rate (10 bpm blue whale up to 835 bpm shrew!)
// with mass, metabolism, heart rate, lifespan, and total lifetime beats.
// UV mode illuminates the West–Brown–Enquist space-filling fractal vascular
// branching tree that explains why life scales with exponent 3/4 instead of 2/3.

import '../kit/object-style.css';
import './kleiber.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import {
  LOG_BMR_MAX,
  LOG_BMR_MIN,
  LOG_MASS_MAX,
  LOG_MASS_MIN,
  MAMMALS,
  allometricBpm,
  allometricLifespanYr,
  formatMass,
  formatWatts,
  kleiberWatts,
  lifetimeBillions,
  surfaceWatts,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const LAYOUT = cardLayout('A6', true);
const FIG_W = LAYOUT.figure.w; // 140 mm
const FIG_H = LAYOUT.figure.h; // 80 mm

// Plot bounds (mm inside figure)
const PLOT = { x: 13, y: 5, w: 80, h: 55 } as const;
const PULSE_BOX = { x: 96, y: 5, w: 41, h: 55 } as const;

const mapX = (logM: number) => PLOT.x + ((logM - LOG_MASS_MIN) / (LOG_MASS_MAX - LOG_MASS_MIN)) * PLOT.w;
const mapY = (logP: number) => PLOT.y + PLOT.h - ((logP - LOG_BMR_MIN) / (LOG_BMR_MAX - LOG_BMR_MIN)) * PLOT.h;

/** Recursive West–Brown–Enquist fractal vascular tree SVG path (shown in UV). */
function buildVascularFractal(): string {
  const segs: string[] = [];
  const branch = (x: number, y: number, len: number, angle: number, depth: number) => {
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    segs.push(`M${x.toFixed(1)},${y.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`);
    if (depth <= 0) return;
    branch(x2, y2, len * 0.72, angle - 0.36, depth - 1);
    branch(x2, y2, len * 0.72, angle + 0.36, depth - 1);
  };
  branch(PLOT.x + 8, PLOT.y + PLOT.h - 4, 19, -0.58, 4);
  return segs.join(' ');
}

export default function KleiberPlate({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pulseCanvasRef = useRef<HTMLCanvasElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  // Start on Human (index 4) — immediately sparks curiosity when you click Shrew or Blue Whale!
  const [selectedIdx, setSelectedIdx] = useState<number | null>(4);
  const [logMass, setLogMass] = useState(() => Math.log10(MAMMALS[4].massKg));
  const [showSurface, setShowSurface] = useState(true);

  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !enabled) return;
    let intersecting = true;
    const sync = () => setOnScreen(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [enabled]);

  const active = enabled && onScreen;
  const awake = useAwake('kleiber', active);

  const activeData = useMemo(() => {
    if (selectedIdx !== null) {
      const m = MAMMALS[selectedIdx];
      return {
        name: lang === 'es' ? m.es : m.en,
        massKg: m.massKg,
        bmrW: m.bmrW,
        bpm: m.bpm,
        lifespanYr: m.lifespanYr,
        beatsB: lifetimeBillions(m.bpm, m.lifespanYr),
        outlier: Boolean(m.outlier),
      };
    }
    const massKg = Math.pow(10, logMass);
    const bpm = allometricBpm(massKg);
    const lifespanYr = allometricLifespanYr(massKg);
    return {
      name: lang === 'es' ? 'Mamífero modelo' : 'Model mammal',
      massKg,
      bmrW: kleiberWatts(massKg),
      bpm,
      lifespanYr,
      beatsB: lifetimeBillions(bpm, lifespanYr),
      outlier: false,
    };
  }, [lang, logMass, selectedIdx]);

  const bpmRef = useRef(activeData.bpm);
  const beatsRef = useRef(activeData.beatsB);
  const uvRef = useRef(isUv);
  const phaseRef = useRef(0.12);

  useEffect(() => {
    bpmRef.current = activeData.bpm;
    beatsRef.current = activeData.beatsB;
  }, [activeData.beatsB, activeData.bpm]);

  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);

  const vascularPath = useMemo(() => buildVascularFractal(), []);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  // Draw the live physiological heartbeat pulse ring & lifetime beat budget bar
  const drawPulse = useCallback(() => {
    const canvas = pulseCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
    const cw = PULSE_BOX.w;
    const ch = 26;
    const tw = Math.round(cw * scale);
    const th = Math.round(ch * scale);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const uv = uvRef.current;
    const p = phaseRef.current;
    // Double lub-dub systolic impulse envelope
    const lub = Math.exp(-Math.pow((p - 0.14) / 0.055, 2));
    const dub = 0.45 * Math.exp(-Math.pow((p - 0.28) / 0.06, 2));
    const pulse = Math.min(1, lub + dub);

    const cx = cw * 0.5;
    const cy = 12.2;
    const baseR = 4.8;
    const curR = baseR + pulse * 2.4;

    // Expanding radial shockwave ring on every beat
    if (p > 0.1 && p < 0.75) {
      const wave = (p - 0.1) / 0.65;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + wave * 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = uv
        ? `rgba(218, 239, 55, ${((1 - wave) * 0.72).toFixed(3)})`
        : `rgba(12, 74, 234, ${((1 - wave) * 0.62).toFixed(3)})`;
      ctx.lineWidth = 0.42;
      ctx.stroke();
    }

    // Subtle concentric gauge ring
    ctx.beginPath();
    ctx.arc(cx, cy, 10.2, 0, Math.PI * 2);
    ctx.strokeStyle = uv ? 'rgba(157,180,246,0.3)' : TINT.line;
    ctx.lineWidth = 0.25;
    ctx.setLineDash([1.1, 1.1]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Core beating chamber disc: it fills with ultramarine on systole (the
    // lime is kept for the animal marked on the plot).
    ctx.beginPath();
    ctx.arc(cx, cy, curR, 0, Math.PI * 2);
    ctx.fillStyle = pulse > 0.42 ? (uv ? TINT.blueSoft : INK.blue) : uv ? INK.blue : TINT.selectedSoft;
    ctx.fill();
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.36;
    ctx.stroke();

    // Inner nucleus dot
    ctx.beginPath();
    ctx.arc(cx, cy, 1.45, 0, Math.PI * 2);
    ctx.fillStyle = pulse > 0.42 ? INK.navy : uv ? PAPER : INK.blue;
    ctx.fill();

    // Mini real-time pulse spike waveform strip under the orb
    const sy = 24.2;
    ctx.beginPath();
    for (let i = 0; i <= 32; i += 1) {
      const u = i / 32;
      const x = 3 + u * (cw - 6);
      const sp = ((p - (1 - u) * 0.85) % 1 + 1) % 1;
      const v = Math.exp(-Math.pow((sp - 0.14) / 0.04, 2)) - 0.22 * Math.exp(-Math.pow((sp - 0.22) / 0.03, 2));
      const y = sy - v * 3.8;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = uv ? INK.lime : INK.blue;
    ctx.lineWidth = 0.38;
    ctx.stroke();

    canvasPainted(canvas);
  }, [pxPerMm]);

  useEffect(() => {
    drawPulse();
  }, [drawPulse, isUv, selectedIdx, logMass]);

  useEffect(() => {
    if (!awake || reducedMotion) return;
    let id = 0;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      // Real physiological BPM! Visually cap shrew flutter at 11 Hz so 60 fps canvas stays crisp, never aliased
      const visualHz = Math.min(11, bpmRef.current / 60);
      phaseRef.current = (phaseRef.current + dt * visualHz) % 1;
      drawPulse();
      id = requestAmbientFrame(step);
    };
    id = requestAmbientFrame(step);
    return () => cancelAmbientFrame(id);
  }, [awake, drawPulse, reducedMotion]);

  // Kleiber 3/4 line and naive 2/3 line endpoints in plot coordinates
  const kStart = { x: mapX(LOG_MASS_MIN), y: mapY(Math.log10(kleiberWatts(Math.pow(10, LOG_MASS_MIN)))) };
  const kEnd = { x: mapX(LOG_MASS_MAX), y: mapY(Math.log10(kleiberWatts(Math.pow(10, LOG_MASS_MAX)))) };
  const sStart = { x: mapX(LOG_MASS_MIN), y: mapY(Math.log10(surfaceWatts(Math.pow(10, LOG_MASS_MIN)))) };
  const sEnd = { x: mapX(LOG_MASS_MAX), y: mapY(Math.log10(surfaceWatts(Math.pow(10, LOG_MASS_MAX)))) };

  const curX = mapX(Math.log10(activeData.massKg));
  const curY = mapY(Math.log10(activeData.bmrW));

  const bg = isUv ? INK.navy : PAPER;
  const inkMain = isUv ? PAPER : INK.navy;
  const inkMuted = isUv ? TINT.blueSoft : TINT.muted;
  const borderCol = isUv ? TINT.blueSoft : TINT.fieldLine;

  const beatBudgetBar = Math.min(1, activeData.beatsB / 3.2);

  return (
    <Card
      size="A6"
      landscape
      code="S1·07"
      title={{ es: 'Ley de Kleiber (M³/⁴)', en: 'Kleiber’s 3/4 law' }}
      lang={lang}
      legend={
        <div
          className="hoja-card-readout"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONT.code,
            fontSize: pt(7.2) * MM,
          }}
        >
          <span>
            {`${activeData.name} · ${formatMass(activeData.massKg)} · ${formatWatts(activeData.bmrW)}`}
          </span>
          <button
            type="button"
            className="hoja-printed-tab hoja-kleiber-focus"
            aria-pressed={showSurface}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setShowSurface((v) => !v)}
            style={{
              minHeight: 5.6 * MM,
              fontSize: pt(7.2) * MM,
              background: showSurface ? TINT.selectedSoft : 'transparent',
              color: showSurface ? INK.blue : INK.navy,
              borderColor: showSurface ? INK.blue : INK.navy,
            }}
          >
            {label('VS M²/³', 'VS M²/³')}
          </button>
        </div>
      }
    >
      <div
        ref={rootRef}
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: FIG_W * MM,
          height: FIG_H * MM,
          background: bg,
          color: inkMain,
          userSelect: 'none',
        }}
      >
        <svg viewBox={`0 0 ${FIG_W} ${FIG_H}`} width={FIG_W * MM} height={FIG_H * MM} style={{ display: 'block' }}>
          {/* Perimeter hairline */}
          <rect x="0.3" y="0.3" width={FIG_W - 0.6} height={FIG_H - 0.6} fill="none" stroke={borderCol} strokeWidth="0.24" />

          {/* Plot box */}
          <rect
            x={PLOT.x}
            y={PLOT.y}
            width={PLOT.w}
            height={PLOT.h}
            fill={isUv ? '#0a1433' : TINT.paperSoft}
            stroke={inkMain}
            strokeWidth="0.28"
          />

          {/* UV mode: West–Brown–Enquist space-filling fractal vascular tree behind log-log curve */}
          {isUv && (
            <path
              d={vascularPath}
              fill="none"
              stroke={INK.lime}
              strokeOpacity="0.44"
              strokeWidth="0.42"
              strokeLinecap="round"
            />
          )}

          {/* Log–log decade grid lines */}
          {[-2, 0, 2, 4].map((dec) => {
            const x = mapX(dec);
            return (
              <g key={`gx-${dec}`}>
                <line x1={x} y1={PLOT.y} x2={x} y2={PLOT.y + PLOT.h} stroke={borderCol} strokeWidth="0.2" strokeOpacity="0.65" />
                <text
                  x={x}
                  y={PLOT.y + PLOT.h + 3.8}
                  textAnchor="middle"
                  fontFamily={FONT.code}
                  fontSize={pt(7.2)}
                  fill={inkMuted}
                >
                  {dec === -2 ? '10 g' : dec === 0 ? '1 kg' : dec === 2 ? '100 kg' : '10 t'}
                </text>
              </g>
            );
          })}
          {[-1, 1, 3].map((dec) => {
            const y = mapY(dec);
            return (
              <g key={`gy-${dec}`}>
                <line x1={PLOT.x} y1={y} x2={PLOT.x + PLOT.w} y2={y} stroke={borderCol} strokeWidth="0.2" strokeOpacity="0.65" />
                <text
                  x={PLOT.x - 1.5}
                  y={y + 0.8}
                  textAnchor="end"
                  fontFamily={FONT.code}
                  fontSize={pt(7.2)}
                  fill={inkMuted}
                >
                  {dec === -1 ? '0.1W' : dec === 1 ? '10W' : '1kW'}
                </text>
              </g>
            );
          })}

          {/* Naive surface-area M^(2/3) dashed reference line */}
          {showSurface && (
            <g>
              <line
                x1={sStart.x}
                y1={sStart.y}
                x2={sEnd.x}
                y2={sEnd.y}
                stroke={inkMuted}
                strokeWidth="0.34"
                strokeDasharray="1.6 1.2"
              />
              <text
                x={PLOT.x + PLOT.w - 3}
                y={sEnd.y + 7.2}
                textAnchor="end"
                fontFamily={FONT.code}
                fontSize={pt(7.2)}
                fill={inkMuted}
                stroke={isUv ? '#0a1433' : TINT.paperSoft}
                strokeWidth="1.2"
                paintOrder="stroke"
              >
                M²/³
              </text>
            </g>
          )}

          {/* Kleiber's exact M^(3/4) power-law regression line */}
          <line
            x1={kStart.x}
            y1={kStart.y}
            x2={kEnd.x}
            y2={kEnd.y}
            stroke={isUv ? INK.lime : INK.blue}
            strokeWidth="0.58"
          />
          <text
            x={PLOT.x + 2.8}
            y={PLOT.y + 7.6}
            fontFamily={FONT.code}
            fontSize={pt(7.2)}
            fill={isUv ? INK.lime : INK.blue}
            stroke={isUv ? '#0a1433' : TINT.paperSoft}
            strokeWidth="1.3"
            paintOrder="stroke"
          >
            {label('P ∝ M³/⁴ · FRACTAL', 'P ∝ M³/⁴ · FRACTAL')}
          </text>

          {/* Active crosshair on log-log plot */}
          <line x1={curX} y1={PLOT.y} x2={curX} y2={PLOT.y + PLOT.h} stroke={isUv ? INK.lime : INK.blue} strokeWidth="0.24" strokeDasharray="1 1" />
          <line x1={PLOT.x} y1={curY} x2={PLOT.x + PLOT.w} y2={curY} stroke={isUv ? INK.lime : INK.blue} strokeWidth="0.24" strokeDasharray="1 1" />

          {/* Eight real mammal data points */}
          {MAMMALS.map((m, idx) => {
            const x = mapX(Math.log10(m.massKg));
            const y = mapY(Math.log10(m.bmrW));
            const isSel = selectedIdx === idx;
            return (
              <g key={m.id}>
                <circle
                  cx={x}
                  cy={y}
                  r={isSel ? 2.15 : 1.35}
                  fill={isSel ? INK.lime : m.outlier ? (isUv ? TINT.blueSoft : INK.blue) : bg}
                  stroke={inkMain}
                  strokeWidth={isSel ? '0.4' : '0.3'}
                />
              </g>
            );
          })}

          {/* Continuous model marker when slider is between presets */}
          {selectedIdx === null && (
            <circle cx={curX} cy={curY} r="2.1" fill={INK.lime} stroke={inkMain} strokeWidth="0.4" />
          )}

          {/* Right-side live physiology telemetry card */}
          <rect
            x={PULSE_BOX.x}
            y={PULSE_BOX.y}
            width={PULSE_BOX.w}
            height={PULSE_BOX.h}
            fill={isUv ? '#0a1433' : PAPER}
            stroke={inkMain}
            strokeWidth="0.28"
          />

          {/* Physiology readouts below pulse canvas (y = 33..59 mm) */}
          <text x={PULSE_BOX.x + 2.4} y="35.2" fontFamily={FONT.display} fontWeight={600} fontSize={pt(9.2)} fill={inkMain}>
            {activeData.name}
          </text>
          <text x={PULSE_BOX.x + 2.4} y="41.4" fontFamily={FONT.code} fontSize={pt(7.2)} fill={isUv ? INK.lime : INK.blue}>
            {`${Math.round(activeData.bpm)}\u2009bpm`}
          </text>
          <text x={PULSE_BOX.x + PULSE_BOX.w - 2.4} y="41.4" textAnchor="end" fontFamily={FONT.code} fontSize={pt(7.2)} fill={inkMuted}>
            {`${activeData.lifespanYr < 10 ? activeData.lifespanYr.toFixed(1) : Math.round(activeData.lifespanYr)}\u2009${label('a', 'yr')}`}
          </text>

          {/* Lifetime heartbeat budget bar (~1.0 B mark vs human 2.9 B outlier!) */}
          <text x={PULSE_BOX.x + 2.4} y="48.2" fontFamily={FONT.code} fontSize={pt(7.2)} fill={inkMuted}>
            {label('LATIDOS VIDA', 'LIFE BEATS')}
          </text>
          <rect
            x={PULSE_BOX.x + 2.4}
            y="50.0"
            width={PULSE_BOX.w - 4.8}
            height="3.2"
            fill={isUv ? '#15285f' : TINT.paperSoft}
            stroke={borderCol}
            strokeWidth="0.22"
          />
          <rect
            x={PULSE_BOX.x + 2.4}
            y="50.0"
            width={(PULSE_BOX.w - 4.8) * beatBudgetBar}
            height="3.2"
            fill={activeData.outlier ? (isUv ? TINT.blueSoft : INK.navy) : isUv ? TINT.blueSoft : INK.blue}
          />
          {/* 1.0 Billion benchmark hairline tick */}
          <line
            x1={PULSE_BOX.x + 2.4 + (PULSE_BOX.w - 4.8) * (1 / 3.2)}
            y1="49.2"
            x2={PULSE_BOX.x + 2.4 + (PULSE_BOX.w - 4.8) * (1 / 3.2)}
            y2="54.0"
            stroke={inkMain}
            strokeWidth="0.3"
          />
          <text
            x={PULSE_BOX.x + PULSE_BOX.w - 2.4}
            y="58.0"
            textAnchor="end"
            fontFamily={FONT.code}
            fontSize={pt(7.2)}
            fill={activeData.outlier ? (isUv ? INK.lime : INK.blue) : inkMain}
          >
            {`${activeData.beatsB.toFixed(2)}\u2009×\u200910⁹`}
          </text>
        </svg>

        {/* Live physiological heartbeat canvas nestled inside upper right telemetry box */}
        <canvas
          ref={pulseCanvasRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: PULSE_BOX.x * MM,
            top: (PULSE_BOX.y + 1) * MM,
            width: PULSE_BOX.w * MM,
            height: 26 * MM,
            display: 'block',
            pointerEvents: 'none',
          }}
        />

        {/* Clickable hit targets directly over all 8 mammals on the log–log plot */}
        {MAMMALS.map((m, idx) => {
          const x = mapX(Math.log10(m.massKg));
          const y = mapY(Math.log10(m.bmrW));
          return (
            <button
              key={m.id}
              type="button"
              className="hoja-kleiber-focus"
              aria-pressed={selectedIdx === idx}
              aria-label={label(
                `${m.es}: ${formatMass(m.massKg)}, ${m.bpm} latidos por minuto, ${lifetimeBillions(m.bpm, m.lifespanYr).toFixed(1)} mil millones de latidos`,
                `${m.en}: ${formatMass(m.massKg)}, ${m.bpm} bpm, ${lifetimeBillions(m.bpm, m.lifespanYr).toFixed(1)} billion heartbeats`,
              )}
              onClick={() => {
                setSelectedIdx(idx);
                setLogMass(Math.log10(m.massKg));
              }}
              style={{
                position: 'absolute',
                left: (x - 3.2) * MM,
                top: (y - 3.2) * MM,
                width: 6.4 * MM,
                height: 6.4 * MM,
                borderRadius: '50%',
                background: 'transparent',
                border: 0,
                padding: 0,
                cursor: 'pointer',
              }}
            />
          );
        })}

        {/* Bottom mass sweep slider + quick iconic mammal buttons */}
        <div
          style={{
            position: 'absolute',
            left: 3.5 * MM,
            right: 3.5 * MM,
            bottom: 2.2 * MM,
            display: 'flex',
            alignItems: 'center',
            gap: 1.6 * MM,
          }}
        >
          <div style={{ display: 'flex', gap: 1.2 * MM }}>
            {[0, 4, 6, 7].map((idx) => {
              const m = MAMMALS[idx];
              const isSel = selectedIdx === idx;
              return (
                <button
                  key={m.id}
                  type="button"
                  className="hoja-printed-tab hoja-kleiber-focus"
                  aria-pressed={isSel}
                  onClick={() => {
                    setSelectedIdx(idx);
                    setLogMass(Math.log10(m.massKg));
                  }}
                  style={{
                    minHeight: 5.8 * MM,
                    padding: `0 ${1.3 * MM}px`,
                    fontSize: pt(7.2) * MM,
                    background: isSel ? (isUv ? 'transparent' : TINT.selectedSoft) : 'transparent',
                    borderColor: isSel ? (isUv ? TINT.blueSoft : INK.blue) : inkMain,
                    color: isSel ? (isUv ? TINT.blueSoft : INK.blue) : inkMain,
                  }}
                >
                  {idx === 0
                    ? label('MUSAR.', 'SHREW')
                    : idx === 4
                      ? label('HUMANO', 'HUMAN')
                      : idx === 6
                        ? label('ELEF.', 'ELEPH.')
                        : label('BALLENA', 'WHALE')}
                </button>
              );
            })}
          </div>

          <label
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1.4 * MM,
              fontFamily: FONT.code,
              fontSize: pt(7.2) * MM,
              color: inkMuted,
            }}
          >
            <span>log M</span>
            <input
              type="range"
              className="hoja-kleiber-slider hoja-kleiber-focus"
              data-uv={isUv ? '' : undefined}
              aria-label={label('Masa corporal en escala logarítmica', 'Body mass on logarithmic scale')}
              aria-valuetext={formatMass(activeData.massKg)}
              min={LOG_MASS_MIN}
              max={LOG_MASS_MAX}
              step={0.05}
              value={logMass}
              onChange={(e) => {
                setSelectedIdx(null);
                setLogMass(Number(e.target.value));
              }}
              style={{ flex: 1, minHeight: 5.8 * MM }}
            />
          </label>
        </div>
      </div>
    </Card>
  );
}
