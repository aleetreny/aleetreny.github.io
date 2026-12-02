// Circular 365-day engraved calendar wheel for the Birthday Paradox (Ø 116 mm).
//
// Pure crisp vector SVG with transparent exterior and BODY_SHADOW_FILTER.
// Plots N people around the 365-day perpetual calendar ring, highlights shared
// birthdays, shows exact pair count N(N-1)/2, plots the theoretical curve P(N)
// with the N=23 (50.7%) milestone, and runs instant ×100 room Monte Carlo batches.

import '../kit/object-style.css';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { D } from './meta';
import {
  DAYS,
  MAX_N,
  MONTH_LETTER,
  MONTH_START_DAY,
  clampN,
  drawRoom,
  exactCollisionProb,
  formatDay,
  pairCount,
  simulateBatch,
} from './model';

const CX = D / 2; // 58
const CY = D / 2; // 58
const R_OUT = 57.6;
const R_MONTH_IN = 48.8;
const R_DOT = 43.2;
const R_CORE = 37.5;

const CURVE_BOX = { x: 33.5, y: 47.8, w: 49, h: 18.5 };

function dayAngle(day: number): number {
  return (day / DAYS) * Math.PI * 2 - Math.PI / 2;
}

function polar(r: number, angle: number): { x: number; y: number } {
  return { x: CX + Math.cos(angle) * r, y: CY + Math.sin(angle) * r };
}

// Seed chosen so initial N = 23 resting display shows a clean real collision right away!
const INITIAL_SEED = 202607;

export default function BirthdayWheel({ lang, active, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [n, setN] = useState<number>(23);
  const [seed, setSeed] = useState<number>(INITIAL_SEED);
  const [sim, setSim] = useState<{ n: number; hits: number; trials: number }>({ n: 23, hits: 0, trials: 0 });

  const room = useMemo(() => drawRoom(n, seed), [n, seed]);
  const theory = useMemo(() => exactCollisionProb(n), [n]);
  const pairs = pairCount(n);

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    for (let k = 2; k <= MAX_N; k++) {
      const px = CURVE_BOX.x + ((k - 2) / (MAX_N - 2)) * CURVE_BOX.w;
      const py = CURVE_BOX.y + CURVE_BOX.h - exactCollisionProb(k) * CURVE_BOX.h;
      pts.push(`${k === 2 ? 'M' : 'L'}${px.toFixed(2)},${py.toFixed(2)}`);
    }
    return pts.join(' ');
  }, []);

  const updateN = (next: number) => {
    const clamped = clampN(next);
    setN(clamped);
    setSeed((s) => (s * 1664525 + 1013904223) >>> 0);
    setSim({ n: clamped, hits: 0, trials: 0 });
  };

  const redrawRoom = () => {
    const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
    const nextRoom = drawRoom(n, nextSeed);
    setSeed(nextSeed);
    setSim((prev) => ({
      n,
      hits: (prev.n === n ? prev.hits : 0) + (nextRoom.hasCollision ? 1 : 0),
      trials: (prev.n === n ? prev.trials : 0) + 1,
    }));
  };

  const runBatch = () => {
    const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
    const res = simulateBatch(n, 100, nextSeed);
    setSeed((nextSeed + 7919) >>> 0);
    setSim((prev) => ({
      n,
      hits: (prev.n === n ? prev.hits : 0) + res.hits,
      trials: (prev.n === n ? prev.trials : 0) + res.trials,
    }));
  };

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const edge = isUv ? TINT.blueSoft : INK.navy;
  const muted = isUv ? TINT.blueSoft : TINT.muted;

  const collidingDays = useMemo(() => new Set(room.collisions.map((c) => c.day)), [room.collisions]);
  const primaryMatch = room.collisions[0] ?? null;

  // Curve cursor coordinates
  const curX = CURVE_BOX.x + ((n - 2) / (MAX_N - 2)) * CURVE_BOX.w;
  const curY = CURVE_BOX.y + CURVE_BOX.h - theory * CURVE_BOX.h;
  const x23 = CURVE_BOX.x + ((23 - 2) / (MAX_N - 2)) * CURVE_BOX.w;
  const y50 = CURVE_BOX.y + CURVE_BOX.h * 0.5;
  const empRate = sim.n === n && sim.trials > 0 ? sim.hits / sim.trials : null;
  const empY = empRate !== null ? CURVE_BOX.y + CURVE_BOX.h - empRate * CURVE_BOX.h : null;

  // Stack dots slightly radially when multiple people share the exact same birthday
  const plottedPeople = useMemo(() => {
    const seen = new Map<number, number>();
    return room.days.map((day, idx) => {
      const tier = seen.get(day) ?? 0;
      seen.set(day, tier + 1);
      const r = R_DOT + (tier === 0 ? 0 : tier === 1 ? -2.7 : 2.7);
      const ptPos = polar(r, dayAngle(day));
      return { idx, day, tier, x: ptPos.x, y: ptPos.y, colliding: collidingDays.has(day) };
    });
  }, [collidingDays, room.days]);

  // UV handshake web sample (draw up to 36 chords so the combinatorics N(N-1)/2 shines without clutter)
  const uvWebChords = useMemo(() => {
    if (!isUv) return [];
    const chords: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const cap = Math.min(room.days.length, 14);
    for (let i = 0; i < cap; i++) {
      for (let j = i + 1; j < cap; j++) {
        if (chords.length >= 36) return chords;
        const p1 = polar(R_DOT, dayAngle(room.days[i]));
        const p2 = polar(R_DOT, dayAngle(room.days[j]));
        chords.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
      }
    }
    return chords;
  }, [isUv, room.days]);

  const monthLetters = MONTH_LETTER[lang];

  return (
    <div
      style={{
        position: 'relative',
        width: D * MM,
        height: D * MM,
        userSelect: 'none',
        filter: BODY_SHADOW_FILTER,
      }}
    >
      <svg
        viewBox={`0 0 ${D} ${D}`}
        width={D * MM}
        height={D * MM}
        role="img"
        aria-label={label(
          `Rueda de cumpleaños con ${n} personas (${pairs} pares). Probabilidad teórica ${(theory * 100).toFixed(1)} por ciento. ${primaryMatch ? `Coincidencia el ${formatDay(primaryMatch.day, 'es')}.` : 'Sin coincidencia en esta sala.'}`,
          `Birthday wheel with ${n} people (${pairs} pairs). Exact probability ${(theory * 100).toFixed(1)} percent. ${primaryMatch ? `Match on ${formatDay(primaryMatch.day, 'en')}.` : 'No match in this room.'}`,
        )}
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      >
        {/* Outer circular wheel plate (transparent outside) */}
        <circle cx={CX} cy={CY} r={R_OUT} fill={bg} stroke={edge} strokeWidth={0.38} />
        <circle cx={CX} cy={CY} r={R_OUT - 1.5} fill="none" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />

        {/* Engraved 12-month ring band */}
        <circle cx={CX} cy={CY} r={R_MONTH_IN} fill={isUv ? '#101d42' : TINT.paperSoft} stroke={edge} strokeWidth={0.26} />
        <circle cx={CX} cy={CY} r={R_CORE} fill={bg} stroke={edge} strokeWidth={0.28} />

        {/* 73 five-day perimeter calibration ticks */}
        {Array.from({ length: 73 }, (_, i) => {
          const a = dayAngle(i * 5);
          const p1 = polar(R_OUT - 1.6, a);
          const p2 = polar(R_OUT - 3.0, a);
          return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={muted} strokeOpacity={0.5} strokeWidth={0.18} />;
        })}

        {/* 12 month dividers & letters */}
        {MONTH_START_DAY.map((startDay, m) => {
          const a0 = dayAngle(startDay);
          const pIn = polar(R_MONTH_IN, a0);
          const pOut = polar(R_OUT - 1.5, a0);
          const midDay = startDay + 15;
          const pLbl = polar((R_MONTH_IN + R_OUT - 1.6) / 2, dayAngle(midDay));
          return (
            <g key={m}>
              <line x1={pIn.x} y1={pIn.y} x2={pOut.x} y2={pOut.y} stroke={edge} strokeWidth={0.24} />
              <text
                x={pLbl.x}
                y={pLbl.y + 1.0}
                textAnchor="middle"
                fontFamily={FONT.code}
                fontWeight={600}
                fontSize={pt(5.8)}
                fill={fg}
              >
                {monthLetters[m]}
              </text>
            </g>
          );
        })}

        {/* Subtle UV pairwise-comparison chord web */}
        {isUv &&
          uvWebChords.map((c, i) => (
            <line
              key={i}
              x1={c.x1}
              y1={c.y1}
              x2={c.x2}
              y2={c.y2}
              stroke={INK.blue}
              strokeOpacity={0.28}
              strokeWidth={0.2}
            />
          ))}

        {/* Radial highlight beacon for primary colliding birthday (the SINGLE lime highlight!) */}
        {primaryMatch && (() => {
          const a = dayAngle(primaryMatch.day);
          const p1 = polar(R_CORE, a);
          const p2 = polar(R_MONTH_IN, a);
          const pm = polar(R_DOT, a);
          return (
            <g>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={INK.lime} strokeWidth={1.6} />
              <circle cx={pm.x} cy={pm.y} r={4.0} fill="none" stroke={INK.lime} strokeWidth={0.65} />
            </g>
          );
        })()}

        {/* Secondary collision ticks in ultramarine (strictly keeping lime to one element!) */}
        {room.collisions.slice(1).map((col) => {
          const a = dayAngle(col.day);
          const p1 = polar(R_CORE, a);
          const p2 = polar(R_MONTH_IN, a);
          return <line key={col.day} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={INK.blue} strokeWidth={0.9} />;
        })}

        {/* Individual person dots around the 365-day track */}
        {plottedPeople.map((p) => (
          <circle
            key={p.idx}
            cx={p.x}
            cy={p.y}
            r={p.colliding ? 1.45 : 1.05}
            fill={p.colliding ? (isUv ? PAPER : INK.blue) : isUv ? TINT.blueSoft : INK.navy}
            stroke={p.colliding ? INK.navy : bg}
            strokeWidth={0.24}
          />
        ))}

        {/* ---- Inner Instrument Dial (r <= 37.5 mm) ---- */}
        <text
          x={CX}
          y={28.4}
          textAnchor="middle"
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={pt(8.2)}
          letterSpacing="0.06em"
          fill={fg}
        >
          {label('CUMPLEAÑOS', 'BIRTHDAY PARADOX')}
        </text>

        {/* Big live exact probability & pair-count insight */}
        <text
          x={CX}
          y={38.0}
          textAnchor="middle"
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={pt(15.5)}
          fill={isUv ? PAPER : INK.blue}
        >
          {`${(theory * 100).toFixed(1)}%`}
        </text>
        <text
          x={CX}
          y={43.6}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(5.8)}
          fill={fg}
        >
          {`N = ${n} · ${pairs} ${label('pares', 'pairs')}`}
        </text>

        {/* Exact theoretical probability curve P(N) with N=23 milestone */}
        <g>
          <rect
            x={CURVE_BOX.x}
            y={CURVE_BOX.y}
            width={CURVE_BOX.w}
            height={CURVE_BOX.h}
            fill={isUv ? '#101d42' : TINT.paperSoft}
            stroke={isUv ? TINT.blueSoft : TINT.line}
            strokeWidth={0.22}
          />
          {/* 50% horizontal guide & N=23 vertical guide */}
          <line
            x1={CURVE_BOX.x}
            y1={y50}
            x2={CURVE_BOX.x + CURVE_BOX.w}
            y2={y50}
            stroke={muted}
            strokeOpacity={0.55}
            strokeWidth={0.2}
            strokeDasharray="1 1"
          />
          <line
            x1={x23}
            y1={CURVE_BOX.y}
            x2={x23}
            y2={CURVE_BOX.y + CURVE_BOX.h}
            stroke={muted}
            strokeOpacity={0.55}
            strokeWidth={0.2}
            strokeDasharray="1 1"
          />
          <text x={x23 + 1.0} y={CURVE_BOX.y + CURVE_BOX.h - 1.2} fontFamily={FONT.code} fontSize={pt(5.8)} fill={muted}>
            23
          </text>
          <text x={CURVE_BOX.x + 1.0} y={y50 - 0.9} fontFamily={FONT.code} fontSize={pt(5.8)} fill={muted}>
            50%
          </text>

          {/* Exact P(N) curve */}
          <path d={curvePath} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.45} />

          {/* Current N cursor line & dot */}
          <line x1={curX} y1={CURVE_BOX.y} x2={curX} y2={CURVE_BOX.y + CURVE_BOX.h} stroke={isUv ? PAPER : INK.blue} strokeWidth={0.28} />
          <circle cx={curX} cy={curY} r={1.35} fill={isUv ? PAPER : INK.blue} stroke={INK.navy} strokeWidth={0.22} />

          {/* Empirical Monte Carlo hit-rate ring */}
          {empY !== null && (
            <circle cx={curX} cy={empY} r={2.0} fill="none" stroke={primaryMatch ? (isUv ? TINT.blueSoft : INK.navy) : INK.lime} strokeWidth={0.45} />
          )}
        </g>

        {/* Live room outcome & Monte Carlo summary */}
        <text x={CX} y={71.4} textAnchor="middle" fontFamily={FONT.code} fontWeight={600} fontSize={pt(5.8)} fill={primaryMatch ? (isUv ? PAPER : INK.blue) : muted}>
          {primaryMatch
            ? `${label('COINCIDEN', 'MATCH')}: ${formatDay(primaryMatch.day, lang)}${room.collisions.length > 1 ? ` (+${room.collisions.length - 1})` : ''}`
            : label('SIN COINCIDENCIA ESTA VEZ', 'NO MATCH THIS DRAW')}
        </text>
        <text x={CX} y={75.8} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.8)} fill={muted}>
          {empRate !== null
            ? `${label('EMPÍRICO', 'EMPIRICAL')}: ${sim.hits}/${sim.trials} (${(empRate * 100).toFixed(0)}%)`
            : label('PULSA ×100 PARA COMPROBARLO', 'PRESS ×100 TO TEST IT')}
        </text>
      </svg>

      {/* Bottom physical controls nestled cleanly inside lower inner dial */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 33 * MM,
          right: 33 * MM,
          top: 78.2 * MM,
          display: 'grid',
          gridTemplateColumns: '0.68fr 0.68fr 0.78fr 1.25fr 0.96fr',
          gap: 0.9 * MM,
        }}
      >
        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label('Quitar una persona', 'Remove one person')}
          onClick={() => active && updateN(n - 1)}
          style={{ minHeight: 6.2 * MM, padding: 0, fontSize: pt(7) * MM, color: fg, borderColor: edge, background: bg }}
        >
          −
        </button>
        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label('Añadir una persona', 'Add one person')}
          onClick={() => active && updateN(n + 1)}
          style={{ minHeight: 6.2 * MM, padding: 0, fontSize: pt(7) * MM, color: fg, borderColor: edge, background: bg }}
        >
          +
        </button>
        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label('Saltar a N igual a 23 o 50', 'Jump to N equals 23 or 50')}
          onClick={() => active && updateN(n === 23 ? 50 : 23)}
          style={{
            minHeight: 6.2 * MM,
            padding: 0,
            fontSize: pt(6.2) * MM,
            color: isUv ? PAPER : INK.blue,
            borderColor: isUv ? TINT.blueSoft : INK.blue,
            background: bg,
          }}
        >
          {n === 23 ? '50' : '23'}
        </button>
        <button
          type="button"
          className="hoja-printed-tab"
          onClick={() => active && redrawRoom()}
          style={{
            minHeight: 6.2 * MM,
            padding: 0,
            fontSize: pt(6.0) * MM,
            color: fg,
            borderColor: edge,
            background: bg,
          }}
        >
          {label('SALA ↻', 'DRAW ↻')}
        </button>
        <button
          type="button"
          className="hoja-printed-tab"
          onClick={() => active && runBatch()}
          style={{
            minHeight: 6.2 * MM,
            padding: 0,
            fontSize: pt(6.2) * MM,
            background: isUv ? INK.blue : TINT.selectedSoft,
            color: isUv ? PAPER : INK.blue,
            borderColor: isUv ? TINT.blueSoft : INK.blue,
          }}
        >
          ×100
        </button>
      </div>
    </div>
  );
}
