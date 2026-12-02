// Málaga marine aneroid barometer on a stepped nautical stand (104 × 118 mm).
//
// Open-heart Vidie corrugated vacuum capsule, mechanical bell-crank linkage,
// spring-damped pointer with authentic sailor's glass-tap impulse, adjustable
// reference hand (aguja testigo), and Málaga's four real Mediterranean regimes
// (Borrasca, Levante, Terral foehn wind, Anticiclón). Zero idle rAF at rest.

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  MALAGA_REGIMES,
  P_MAX,
  P_MIN,
  P_STD,
  airColumnTonnesPerM2,
  bellowsCompression,
  clampPressure,
  dialDegToPressure,
  pressureToDialDeg,
  tendencyLabel,
  type MalagaRegimeId,
} from './model';

const W = meta.size.w; // 104 mm
const H = meta.size.h; // 118 mm
const CX = 52;
const CY = 50;
const OUTER_R = 41.5;
const DIAL_R = 36.6;

export default function MalagaBarometer({ lang, active, reducedMotion, table }: ObjectProps) {
  const hatchId = `baro-h-${useId().replace(/:/g, '')}`;
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  // Start on Málaga's signature Terral regime!
  const [targetHpa, setTargetHpa] = useState(MALAGA_REGIMES.terral.hPa);
  const [tapped, setTapped] = useState(false);
  const previousPressure = useRef(targetHpa);
  const [refHpa, setRefHpa] = useState(1016.0);
  const [regimeId, setRegimeId] = useState<MalagaRegimeId | null>('terral');

  const needleRef = useRef<SVGGElement | null>(null);
  const bellowsRef = useRef<SVGGElement | null>(null);
  const leverRef = useRef<SVGLineElement | null>(null);
  const readoutRef = useRef<SVGTextElement | null>(null);

  const springRef = useRef({
    pos: MALAGA_REGIMES.terral.hPa - 1.6,
    vel: 0,
    target: MALAGA_REGIMES.terral.hPa - 1.6,
    dragging: false,
  });
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const applyVisual = useCallback((hPa: number) => {
    const deg = pressureToDialDeg(hPa);
    if (needleRef.current) {
      needleRef.current.setAttribute('transform', `rotate(${deg.toFixed(2)} ${CX} ${CY})`);
    }
    const comp = bellowsCompression(hPa);
    if (bellowsRef.current) {
      const s = 1.08 - comp * 0.16;
      bellowsRef.current.setAttribute('transform', `translate(${CX} ${CY}) scale(${s.toFixed(4)})`);
    }
    if (leverRef.current) {
      const lx = CX + 8.0 - comp * 2.4;
      const ly = CY - 7.4 + comp * 3.0;
      leverRef.current.setAttribute('x2', lx.toFixed(2));
      leverRef.current.setAttribute('y2', ly.toFixed(2));
    }
    if (readoutRef.current) {
      const tonnes = airColumnTonnesPerM2(hPa);
      const txt = `${hPa.toFixed(1)}\u2009hPa · ${tonnes.toFixed(2)}\u2009t/m²`;
      if (readoutRef.current.textContent !== txt) readoutRef.current.textContent = txt;
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      const s = springRef.current;

      // Crisp jewel-pivot barometer hairspring (underdamped ζ ≈ 0.38 so glass tap rings!)
      const acc = 140 * (s.target - s.pos) - 9.2 * s.vel;
      s.vel += acc * dt;
      s.pos = clampPressure(s.pos + s.vel * dt);
      applyVisual(s.pos);

      if (Math.abs(s.target - s.pos) > 0.04 || Math.abs(s.vel) > 0.12) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        s.pos = s.target;
        s.vel = 0;
        applyVisual(s.pos);
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, applyVisual, reducedMotion, stopLoop]);

  useEffect(() => {
    const s = springRef.current;
    if (previousPressure.current !== targetHpa) {
      const direction = Math.sign(targetHpa - previousPressure.current);
      const lag = Math.min(1.6, Math.abs(targetHpa - previousPressure.current) * .8);
      s.target = clampPressure(targetHpa - direction * lag);
      previousPressure.current = targetHpa;
    }
    if (reducedMotion || !active) {
      springRef.current.pos = s.target;
      springRef.current.vel = 0;
      applyVisual(s.target);
      stopLoop();
      return;
    }
    applyVisual(springRef.current.pos);
    ensureLoop();
    return stopLoop;
  }, [active, applyVisual, ensureLoop, reducedMotion, stopLoop, targetHpa]);

  const tapGlass = useCallback(() => {
    if (!active) return;
    const s = springRef.current;
    s.target = targetHpa;
    setTapped(true);
    if (reducedMotion) {
      s.pos = s.target;
      applyVisual(s.target);
      return;
    }
    s.vel += (s.pos <= refHpa ? -28 : 28);
    ensureLoop();
  }, [active, applyVisual, ensureLoop, reducedMotion, refHpa, targetHpa]);

  const changePressure = (value: number) => {
    if (value !== targetHpa) setTapped(false);
    setTargetHpa(value);
  };

  const setFromDialPointer = (clientX: number, clientY: number, el: Element) => {
    const box = el.getBoundingClientRect();
    const dx = ((clientX - box.left) / box.width - 0.5) * DIAL_R * 2;
    const dy = ((clientY - box.top) / box.height - 0.5) * DIAL_R * 2;
    const degFromTop = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const next = dialDegToPressure(degFromTop);
    setRegimeId(null);
    changePressure(next);
  };

  const activeRegime = regimeId ? MALAGA_REGIMES[regimeId] : null;
  const deltaHpa = targetHpa - refHpa;
  const trend = tendencyLabel(deltaHpa);
  const refDeg = pressureToDialDeg(refHpa);
  const ticks = Array.from({ length: 71 }, (_, i) => P_MIN + i);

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
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={hatchId} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="2.4" stroke={isUv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.22} />
          </pattern>
        </defs>

        {/* Top machined brass hanging suspension bail ring */}
        <circle cx={CX} cy={5.6} r={4.3} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={1.5} />
        <circle cx={CX} cy={5.6} r={4.3} fill="none" stroke={isUv ? INK.navy : TINT.paperSoft} strokeWidth={0.75} />
        <rect x={CX - 3.4} y={8.2} width={6.8} height={3.2} rx={0.7} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.3} />

        {/* Stepped marine desk pedestal cradling the circular barometer */}
        <path
          d="M 16,80 L 88,80 L 98,90 L 98,117.4 L 6,117.4 L 6,90 Z"
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.34}
        />

        {/* Circular machined marine barometer housing (Ø 83 mm) */}
        <circle cx={CX} cy={CY} r={OUTER_R} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.38} />
        <circle cx={CX} cy={CY} r={OUTER_R - 1.3} fill={`url(#${hatchId})`} opacity={isUv ? 0.25 : 0.6} />
        <circle cx={CX} cy={CY} r={DIAL_R} fill={isUv ? '#0d1a3d' : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.32} />

        {/* Standard sea-level 1013.25 hPa lime reference index */}
        <line
          x1={CX + Math.sin((pressureToDialDeg(P_STD) * Math.PI) / 180) * (DIAL_R - 5.4)}
          y1={CY - Math.cos((pressureToDialDeg(P_STD) * Math.PI) / 180) * (DIAL_R - 5.4)}
          x2={CX + Math.sin((pressureToDialDeg(P_STD) * Math.PI) / 180) * (DIAL_R - 0.5)}
          y2={CY - Math.cos((pressureToDialDeg(P_STD) * Math.PI) / 180) * (DIAL_R - 0.5)}
          stroke={INK.lime}
          strokeWidth={1.25}
        />

        {/* 970..1040 hPa graduation ticks & numerals */}
        {ticks.map((hPa) => {
          const deg = pressureToDialDeg(hPa);
          const rad = (deg * Math.PI) / 180;
          const major = hPa % 10 === 0;
          const mid = hPa % 5 === 0;
          const rOut = DIAL_R - 1.0;
          const rIn = rOut - (major ? 3.8 : mid ? 2.4 : 1.3);
          const txP = CX + Math.sin(rad) * (DIAL_R - 8.2);
          const tyP = CY - Math.cos(rad) * (DIAL_R - 8.2);
          return (
            <g key={hPa}>
              <line
                x1={CX + Math.sin(rad) * rIn}
                y1={CY - Math.cos(rad) * rIn}
                x2={CX + Math.sin(rad) * rOut}
                y2={CY - Math.cos(rad) * rOut}
                stroke={isUv ? (major ? PAPER : TINT.blueSoft) : INK.navy}
                strokeWidth={major ? 0.34 : 0.2}
              />
              {major && (
                <text
                  x={txP}
                  y={tyP + 0.9}
                  textAnchor="middle"
                  fontFamily={FONT.code}
                  fontSize={3.15}
                  fill={isUv ? PAPER : INK.navy}
                >
                  {hPa}
                </text>
              )}
            </g>
          );
        })}

        {/* Málaga station engraving inside dial */}
        <text x={CX} y={28.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={3.15} fill={isUv ? PAPER : INK.navy}>
          MÁLAGA · 36°43′N
        </text>
        <text x={29} y={39.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={3.15} fill={isUv ? TINT.blueSoft : TINT.muted}>
          {tx({ es: 'LLUVIA', en: 'RAIN' }, lang)}
        </text>
        <text x={75} y={39.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={3.15} fill={isUv ? TINT.blueSoft : TINT.muted}>
          {tx({ es: 'SECO', en: 'FAIR' }, lang)}
        </text>

        {/* Central open-heart cutaway revealing the flexing Vidie vacuum capsule */}
        <circle cx={CX} cy={CY} r={12.4} fill={isUv ? '#09132e' : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.28} />
        <g ref={bellowsRef} transform={`translate(${CX} ${CY})`}>
          <circle cx={0} cy={0} r={9.6} fill={isUv ? INK.navy : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.26} />
          <circle cx={0} cy={0} r={7.2} fill="none" stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.32} />
          <circle cx={0} cy={0} r={4.8} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.24} />
          <circle cx={0} cy={0} r={2.6} fill={isUv ? INK.blue : TINT.selectedSoft} stroke={isUv ? PAPER : INK.navy} strokeWidth={0.22} />
        </g>
        <path
          d={`M ${CX - 9},${CY - 5.2} C ${CX - 6.8},${CY - 10.2} ${CX + 6},${CY - 10.2} ${CX + 8},${CY - 6.5}`}
          fill="none"
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.42}
        />
        <line ref={leverRef} x1={CX} y1={CY} x2={CX + 6.6} y2={CY - 5.6} stroke={isUv ? PAPER : INK.blue} strokeWidth={0.36} />

        {/* Adjustable reference hand (aguja testigo) */}
        <g transform={`rotate(${refDeg.toFixed(2)} ${CX} ${CY})`}>
          <line x1={CX} y1={CY + 6} x2={CX} y2={CY - 31.5} stroke={isUv ? TINT.blueSoft : INK.blue} strokeWidth={0.44} strokeDasharray="1.4 1.0" />
          <polygon points={`${CX},${CY - 33.4} ${CX - 1.4},${CY - 29.8} ${CX + 1.4},${CY - 29.8}`} fill={isUv ? TINT.blueSoft : INK.blue} />
        </g>

        {/* Live spring-damped barometer pointer */}
        <g ref={needleRef} transform={`rotate(${pressureToDialDeg(targetHpa).toFixed(2)} ${CX} ${CY})`}>
          <line x1={CX} y1={CY + 8.5} x2={CX} y2={CY - 31} stroke={isUv ? INK.lime : INK.navy} strokeWidth={0.72} strokeLinecap="round" />
          <polygon points={`${CX},${CY - 34} ${CX - 1.7},${CY - 28.8} ${CX + 1.7},${CY - 28.8}`} fill={isUv ? INK.lime : INK.navy} />
          <circle cx={CX} cy={CY + 7.8} r={1.9} fill={isUv ? INK.navy : PAPER} stroke={isUv ? INK.lime : INK.navy} strokeWidth={0.36} />
        </g>
        <circle cx={CX} cy={CY} r={2.0} fill={isUv ? PAPER : INK.navy} stroke={isUv ? INK.navy : PAPER} strokeWidth={0.32} />

        {/* Live pressure & air-column weight readout inside lower dial arch */}
        <text
          ref={readoutRef}
          x={CX}
          y={73.5}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={3.15}
          fill={isUv ? PAPER : INK.navy}
        >
          {`${targetHpa.toFixed(1)}\u2009hPa · ${airColumnTonnesPerM2(targetHpa).toFixed(2)}\u2009t/m²`}
        </text>

        <text x={CX} y={79} textAnchor="middle" fontFamily={FONT.display} fontSize={3.15} fill={isUv ? TINT.blueSoft : INK.blue}>
          {tx(tapped ? { es: 'Aguja liberada', en: 'Needle freed' } : { es: 'Rozamiento en el eje', en: 'Pivot friction' }, lang)}
        </text>

        {/* Málaga regime wind / tendency readout line on pedestal header */}
        <text
          x={CX}
          y={114.2}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={3.15}
          fill={isUv ? TINT.blueSoft : INK.blue}
        >
          {activeRegime
            ? `${activeRegime.windDirLabel} ${activeRegime.windKmh}\u2009km/h · ${activeRegime.tempC}°C · ${activeRegime.rhPct}% ${lang === 'es' ? 'HR' : 'RH'}`
            : `Δ ${deltaHpa >= 0 ? '+' : ''}${deltaHpa.toFixed(1)}\u2009hPa · ${tx(trend, lang)}`}
        </text>
      </svg>

      {/* Interactive circular dial face: drag outer dial for pressure, click center capsule to tap glass */}
      <div
        role="slider"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: 'Esfera del barómetro de Málaga. Arrastra o usa las flechas para cambiar la presión; pulsa Espacio para dar un golpecito al cristal.',
          en: 'Málaga barometer dial. Drag or use arrow keys to adjust atmospheric pressure; press Space to tap the glass.',
        }, lang)}
        aria-valuemin={P_MIN}
        aria-valuemax={P_MAX}
        aria-valuenow={Math.round(targetHpa)}
        aria-valuetext={`${targetHpa.toFixed(1)} hPa`}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.focus({ preventScroll: true });
          const box = e.currentTarget.getBoundingClientRect();
          const dx = ((e.clientX - box.left) / box.width - 0.5) * DIAL_R * 2;
          const dy = ((e.clientY - box.top) / box.height - 0.5) * DIAL_R * 2;
          if (Math.hypot(dx, dy) < 13) {
            tapGlass();
            return;
          }
          springRef.current.dragging = true;
          setFromDialPointer(e.clientX, e.clientY, e.currentTarget);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!active || !springRef.current.dragging) return;
          setFromDialPointer(e.clientX, e.clientY, e.currentTarget);
        }}
        onPointerUp={() => { springRef.current.dragging = false; }}
        onLostPointerCapture={() => { springRef.current.dragging = false; }}
        onKeyDown={(e) => {
          if (!active) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            setRegimeId(null);
            changePressure(clampPressure(+(targetHpa + 2).toFixed(1)));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            setRegimeId(null);
            changePressure(clampPressure(+(targetHpa - 2).toFixed(1)));
          } else if (e.key === ' ' || e.key === 'Enter') {
            tapGlass();
          } else return;
          e.preventDefault();
        }}
        style={{
          position: 'absolute',
          left: (CX - DIAL_R) * MM,
          top: (CY - DIAL_R) * MM,
          width: DIAL_R * 2 * MM,
          height: DIAL_R * 2 * MM,
          borderRadius: '50%',
          cursor: 'grab',
          touchAction: 'none',
          background: 'transparent',
        }}
      />

      {/* Row 1 on pedestal: Málaga's 4 real Mediterranean regimes */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 9.5 * MM,
          right: 9.5 * MM,
          top: 93.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 0.95fr 0.85fr 1.1fr',
          gap: 1.4 * MM,
        }}
      >
        {(['borrasca', 'levante', 'terral', 'anticiclon'] as const).map((id) => {
          const r = MALAGA_REGIMES[id];
          return (
            <button
              key={id}
              type="button"
              className="baro-tab"
              data-uv={isUv ? '' : undefined}
              aria-pressed={regimeId === id}
              style={{ fontSize: 3.15 * MM }}
              onClick={() => {
                setRegimeId(id);
                changePressure(r.hPa);
              }}
            >
              {tx({ es: r.es, en: r.en }, lang)}
            </button>
          );
        })}
      </div>

      {/* Row 2 on pedestal: Tap Glass + Set Reference Hand */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 9.5 * MM,
          right: 9.5 * MM,
          top: 101.6 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 1.8 * MM,
        }}
      >
        <button
          type="button"
          className="baro-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: 3.15 * MM }}
          onClick={tapGlass}
        >
          {tx({ es: 'Dar golpecito', en: 'Tap glass' }, lang)}
        </button>
        <button
          type="button"
          className="baro-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: 3.15 * MM }}
          onClick={() => setRefHpa(targetHpa)}
        >
          {tx({ es: 'Fijar testigo', en: 'Set hand' }, lang)}
        </button>
      </div>
    </div>
  );
}
