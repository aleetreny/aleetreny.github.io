// Curiosity machine — 86 × 124 mm mechanical thermal-paper ticket dispenser.
//
// Turn the side crank (click, drag, or Space/Enter) to advance the 57 mm
// thermal paper roll and print an open bilingual question. Click the printed
// ticket (or press T) to tear it cleanly off the serrated steel bar.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { hashString, mulberry32 } from '../../../lib/world/rng';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { CURIOSITY_PROMPTS } from './questions';

const TOTAL_W = 86;
const TOTAL_H = 112;
const BODY_W = 72;
const BODY_H = 64;
const ROLL_W = 57; // Standard 57 mm thermal receipt roll
const ROLL_X = (BODY_W - ROLL_W) / 2; // 7.5 mm
const TICKET_H = 44; // mm printed ticket height

type Spring1D = { x: number; v: number; target: number };

function stepSpring(s: Spring1D, dt: number, stiffness: number, damping: number): boolean {
  const d = s.target - s.x;
  if (Math.abs(d) < 0.001 && Math.abs(s.v) < 0.005) {
    s.x = s.target;
    s.v = 0;
    return false;
  }
  const a = stiffness * d - damping * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
  return true;
}

/** Build a sawtooth serrated tear-bar path spanning [x0..x1] at y. */
function sawtoothPath(x0: number, x1: number, y: number, toothW: number, toothH: number): string {
  const count = Math.floor((x1 - x0) / toothW);
  const step = (x1 - x0) / count;
  const parts: string[] = [`M${x0.toFixed(2)},${y.toFixed(2)}`];
  for (let i = 0; i < count; i += 1) {
    const mid = x0 + (i + 0.5) * step;
    const end = x0 + (i + 1) * step;
    parts.push(`L${mid.toFixed(2)},${(y + toothH).toFixed(2)} L${end.toFixed(2)},${y.toFixed(2)}`);
  }
  return parts.join(' ');
}

export default function Curiosity({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const metalHatchId = `cur-metal-${uid}`;
  const bladeHatchId = `cur-blade-${uid}`;

  const [ticketIndex, setTicketIndex] = useState(-1); // -1 = only paper leader tongue showing
  const [issuedCount, setIssuedCount] = useState(0);
  const [tornCount, setTornCount] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'printing' | 'ready' | 'tearing'>('idle');

  const [anim, setAnim] = useState({
    crankRad: 0.78, // Rest ergonomic 45° upward so the full crank arm reads clearly
    feed: 0, // 0 = leader tongue only, 1 = full 52 mm ticket out
    tear: 0, // 0 = attached, 1 = torn away
  });

  const crankSp = useRef<Spring1D>({ x: 0.78, v: 0, target: 0.78 });
  const feedSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });
  const tearSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });
  const phaseRef = useRef<'idle' | 'printing' | 'ready' | 'tearing'>('idle');
  const nextIdxRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const crankDragRef = useRef<{ startY: number; triggered: boolean } | null>(null);

  const bladeTeethD = useMemo(() => sawtoothPath(ROLL_X, ROLL_X + ROLL_W, BODY_H - 1.2, 1.9, 1.3), []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));

      let moving = false;
      if (stepSpring(crankSp.current, dt, 95, 16)) moving = true;
      if (stepSpring(feedSp.current, dt, SPRING.fold.stiffness, SPRING.fold.damping)) moving = true;
      if (stepSpring(tearSp.current, dt, 180, 22)) moving = true;

      // Transition printing → ready when feed finishes
      if (phaseRef.current === 'printing' && feedSp.current.x > 0.985 && Math.abs(feedSp.current.v) < 0.08) {
        phaseRef.current = 'ready';
        setPhase('ready');
      }

      // Transition tearing → idle once the torn paper separates away
      if (phaseRef.current === 'tearing' && tearSp.current.x > 0.96) {
        phaseRef.current = 'idle';
        setPhase('idle');
        setTicketIndex(-1);
        feedSp.current = { x: 0, v: 0, target: 0 };
        tearSp.current = { x: 0, v: 0, target: 0 };
      }

      setAnim({
        crankRad: crankSp.current.x,
        feed: Math.max(0, Math.min(1.04, feedSp.current.x)),
        tear: Math.max(0, Math.min(1, tearSp.current.x)),
      });

      if (moving && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, stopLoop]);

  useEffect(() => {
    if (!active) stopLoop();
    return stopLoop;
  }, [active, stopLoop]);

  const crank = useCallback(() => {
    // Advance cleanly to next prompt (never repeats back-to-back)
    const idx = nextIdxRef.current % CURIOSITY_PROMPTS.length;
    nextIdxRef.current += 1;
    const item = CURIOSITY_PROMPTS[idx];

    setTicketIndex(idx);
    setIssuedCount((c) => c + 1);
    table.emit({ type: 'custom', name: 'curiosity-print', detail: { id: item.id, code: item.code } });

    if (reducedMotion) {
      phaseRef.current = 'ready';
      setPhase('ready');
      crankSp.current = { x: crankSp.current.target + Math.PI * 2, v: 0, target: crankSp.current.target + Math.PI * 2 };
      feedSp.current = { x: 1, v: 0, target: 1 };
      tearSp.current = { x: 0, v: 0, target: 0 };
      setAnim({ crankRad: crankSp.current.x, feed: 1, tear: 0 });
      return;
    }

    phaseRef.current = 'printing';
    setPhase('printing');
    crankSp.current.target += Math.PI * 2;
    crankSp.current.v = Math.max(crankSp.current.v, 10);
    // Start feeding from slot (0 → 1) smoothly
    feedSp.current = { x: 0.06, v: 0.4, target: 1 };
    tearSp.current = { x: 0, v: 0, target: 0 };
    ensureLoop();
  }, [ensureLoop, reducedMotion, table]);

  const tearOff = useCallback(() => {
    if (ticketIndex < 0 || phaseRef.current === 'tearing') return;
    const item = CURIOSITY_PROMPTS[ticketIndex];
    setTornCount((c) => c + 1);
    table.emit({ type: 'custom', name: 'curiosity-tear', detail: { id: item.id, code: item.code } });

    if (reducedMotion) {
      phaseRef.current = 'idle';
      setPhase('idle');
      setTicketIndex(-1);
      feedSp.current = { x: 0, v: 0, target: 0 };
      tearSp.current = { x: 0, v: 0, target: 0 };
      setAnim((a) => ({ ...a, feed: 0, tear: 0 }));
      return;
    }

    phaseRef.current = 'tearing';
    setPhase('tearing');
    tearSp.current.target = 1;
    tearSp.current.v = 3.2;
    ensureLoop();
  }, [ensureLoop, reducedMotion, table, ticketIndex]);

  const onCrankDown = useCallback((e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    crankDragRef.current = { startY: e.clientY, triggered: false };
  }, []);

  const onCrankMove = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      const drag = crankDragRef.current;
      if (!drag || drag.triggered) return;
      if (Math.abs(e.clientY - drag.startY) > 14) {
        drag.triggered = true;
        crank();
      }
    },
    [crank],
  );

  const onCrankUp = useCallback(() => {
    const drag = crankDragRef.current;
    if (!drag) return;
    crankDragRef.current = null;
    if (!drag.triggered) crank();
  }, [crank]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        crank();
      } else if ((e.key === 't' || e.key === 'T' || e.key === 'Backspace') && ticketIndex >= 0) {
        e.preventDefault();
        tearOff();
      }
    },
    [crank, tearOff, ticketIndex],
  );

  const currentPrompt = ticketIndex >= 0 ? CURIOSITY_PROMPTS[ticketIndex] : null;
  const rollSpinDeg = (anim.crankRad * 180) / Math.PI;

  // Orthographic crank kinematics: arm pivots at (BODY_W + 4.5, 32), sweeps vertically
  const crankCy = 32;
  const crankSwingY = crankCy - Math.sin(anim.crankRad) * 11.5;
  const crankDepth = Math.cos(anim.crankRad); // +1 toward viewer, -1 tucked under
  const handleScaleY = 0.82 + 0.18 * (0.5 + 0.5 * crankDepth);
  const armTop = Math.min(crankCy, crankSwingY);
  const armH = Math.max(2.4, Math.abs(crankSwingY - crankCy));

  // Ticket geometry below y = BODY_H (64 mm)
  const visibleTicketH = currentPrompt ? Math.max(8, anim.feed * TICKET_H) : 9.5;
  const tearOffsetY = anim.tear * 11;
  const tearRotate = anim.tear * 5.5;
  const tearOpacity = Math.max(0, 1 - anim.tear * 1.15);

  const ariaLabel =
    lang === 'es'
      ? `Máquina de curiosidad. Pulsa espacio o gira la manivela para imprimir un ticket. ${currentPrompt ? `Pregunta actual: ${currentPrompt.prompt.es}` : 'Sin ticket impreso.'}`
      : `Curiosity ticket dispenser. Press space or turn crank to print a ticket. ${currentPrompt ? `Current question: ${currentPrompt.prompt.en}` : 'No ticket printed yet.'}`;

  return (
    <div
      role="group"
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={ariaLabel}
      style={{
        position: 'relative',
        width: TOTAL_W * MM,
        height: TOTAL_H * MM,
        userSelect: 'none',
        outlineOffset: 3,
      }}
    >
      {/* Thermal ticket slot & extruded paper below y = 64 mm */}
      <div
        style={{
          position: 'absolute',
          left: ROLL_X * MM,
          top: (BODY_H - 0.6) * MM,
          width: ROLL_W * MM,
          height: (TOTAL_H - BODY_H + 2) * MM,
          overflow: 'visible',
        }}
      >
        {!currentPrompt ? (
          /* Quiet paper leader tongue peeking 9.5 mm out of the serrated bar */
          <button
            type="button"
            onClick={crank}
            aria-label={lang === 'es' ? 'Girar manivela para imprimir' : 'Turn crank to print'}
            style={{
              width: ROLL_W * MM,
              height: 9.8 * MM,
              padding: `${1.8 * MM}px ${2.5 * MM}px 0`,
              background: PAPER,
              border: `${0.25 * MM}px solid ${INK.navy}`,
              borderTop: 0,
              borderRadius: `0 0 ${0.7 * MM}px ${0.7 * MM}px`,
              boxShadow: TABLE_SHADOW,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              fontFamily: FONT.code,
              fontSize: pt(5.2) * MM,
              color: TINT.muted,
              letterSpacing: '0.06em',
            }}
          >
            <span>{lang === 'es' ? 'GIRAR MANIVELA ↻' : 'TURN CRANK ↻'}</span>
            <span>{tornCount > 0 ? `×${tornCount}` : '57 mm'}</span>
          </button>
        ) : (
          /* Printed 57 mm thermal-paper ticket that feeds out & tears off */
          <div
            style={{
              width: ROLL_W * MM,
              height: visibleTicketH * MM,
              overflow: 'hidden',
              transform: `translateY(${tearOffsetY * MM}px) rotate(${tearRotate.toFixed(2)}deg)`,
              transformOrigin: '10% 0%',
              opacity: tearOpacity,
            }}
          >
            <button
              type="button"
              onClick={tearOff}
              aria-label={lang === 'es' ? 'Arrancar ticket impreso' : 'Tear off printed ticket'}
              style={{
                position: 'relative',
                width: ROLL_W * MM,
                height: TICKET_H * MM,
                marginTop: (visibleTicketH - TICKET_H) * MM,
                padding: `${3.2 * MM}px ${3.6 * MM}px ${2.8 * MM}px`,
                background: PAPER,
                color: INK.navy,
                border: `${0.25 * MM}px solid ${INK.navy}`,
                borderTop: `${0.22 * MM}px dashed ${TINT.muted}`,
                borderRadius: `0 0 ${0.6 * MM}px ${0.6 * MM}px`,
                boxShadow: TABLE_SHADOW,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {/* Ticket header: serial & micro barcode ticks */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: `${0.2 * MM}px dashed ${TINT.fieldLine}`,
                  paddingBottom: 1.8 * MM,
                  fontFamily: FONT.code,
                  fontSize: pt(5.2) * MM,
                  color: TINT.muted,
                }}
              >
                <span style={{ color: INK.navy, fontWeight: 500 }}>
                  Nº {String(issuedCount).padStart(3, '0')} · {currentPrompt.code}/16
                </span>
                <span>T·57</span>
              </div>

              {/* Open philosophical question set in crisp Barlow */}
              <p
                style={{
                  margin: 0,
                  fontFamily: FONT.text,
                  fontWeight: 500,
                  fontSize: pt(8.5) * MM,
                  lineHeight: 1.32,
                  color: INK.navy,
                }}
              >
                {tx(currentPrompt.prompt, lang)}
              </p>

              {/* Micro thermal footer: tear affordance + deterministic specimen barcode */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderTop: `${0.2 * MM}px solid ${TINT.line}`,
                  paddingTop: 1.8 * MM,
                  fontFamily: FONT.code,
                  fontSize: pt(5) * MM,
                  color: INK.blue,
                  letterSpacing: '0.05em',
                }}
              >
                <span>{lang === 'es' ? '— ARRANCAR' : '— TEAR OFF'}</span>
                <svg
                  aria-hidden
                  width={16 * MM}
                  height={3.2 * MM}
                  viewBox="0 0 16 3.2"
                  style={{ display: 'block', flexShrink: 0 }}
                >
                  {(() => {
                    const rand = mulberry32(hashString(currentPrompt.id));
                    const bars: Array<{ x: number; w: number }> = [];
                    let x = 0;
                    while (x < 15.2) {
                      const w = rand() > 0.55 ? 0.55 : 0.25;
                      bars.push({ x, w });
                      x += w + (rand() > 0.5 ? 0.45 : 0.25);
                    }
                    return bars.map((b, i) => (
                      <rect key={i} x={b.x.toFixed(2)} y={0} width={b.w.toFixed(2)} height={3.2} fill={INK.navy} />
                    ));
                  })()}
                </svg>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Main dispenser body (72 × 64 mm) + right-hand mechanical crank (72..86 mm) */}
      <svg
        width={TOTAL_W * MM}
        height={BODY_H * MM + 2.5 * MM}
        viewBox={`0 0 ${TOTAL_W} ${BODY_H + 2.5}`}
        style={{ position: 'absolute', left: 0, top: 0, display: 'block', overflow: 'visible' }}
      >
        <defs>
          <pattern id={metalHatchId} width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="1.2" stroke={TINT.fieldLine} strokeWidth="0.16" />
          </pattern>
          <pattern id={bladeHatchId} width="0.9" height="0.9" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <line x1="0" y1="0" x2="0" y2="0.9" stroke={TINT.muted} strokeOpacity="0.45" strokeWidth="0.14" />
          </pattern>
        </defs>

        {/* Dispenser housing drop shadow */}
        <rect x={1.1} y={1.5} width={BODY_W} height={BODY_H} rx={2.8} fill={INK.navy} fillOpacity={0.14} />

        {/* Outer matte white chassis (72 × 64 mm) */}
        <rect
          x={0.125}
          y={0.125}
          width={BODY_W - 0.25}
          height={BODY_H - 0.25}
          rx={2.8}
          fill={PAPER}
          stroke={INK.navy}
          strokeWidth={0.25}
        />

        {/* Machined metal side cheeks & recessed deck */}
        <rect
          x={2.8}
          y={2.8}
          width={BODY_W - 5.6}
          height={BODY_H - 5.6}
          rx={1.6}
          fill={TINT.paperSoft}
          stroke={INK.navy}
          strokeWidth={0.22}
        />
        <rect x={3.0} y={3.0} width={BODY_W - 6.0} height={BODY_H - 6.0} rx={1.4} fill={`url(#${metalHatchId})`} />

        {/* Top header plate: title, serial counter drum, lime status LED */}
        <g>
          <rect x={5.2} y={5.0} width={BODY_W - 10.4} height={8.8} rx={1.0} fill={PAPER} stroke={INK.navy} strokeWidth={0.24} />
          <text
            x={8.0}
            y={10.8}
            fontFamily={FONT.display}
            fontWeight={700}
            fontSize={pt(9)}
            letterSpacing="0.08em"
            fill={INK.navy}
          >
            {lang === 'es' ? 'CURIOSIDAD' : 'CURIOSITY'}
          </text>

          {/* Feed/ready lime LED */}
          <circle
            cx={47.5}
            cy={9.4}
            r={1.3}
            fill={phase === 'printing' || phase === 'ready' ? INK.lime : TINT.line}
            stroke={INK.navy}
            strokeWidth={0.22}
          />

          {/* 3-digit mechanical counter window */}
          <rect x={51.5} y={6.7} width={12.8} height={5.4} rx={0.6} fill={INK.navy} />
          <text
            x={57.9}
            y={10.5}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(6)}
            fontWeight={500}
            fill={PAPER}
            letterSpacing="0.08em"
          >
            {String(issuedCount).padStart(3, '0')}
          </text>
        </g>

        {/* Glass inspection window showing the 57 mm coiled thermal paper roll */}
        <g>
          <rect
            x={ROLL_X}
            y={16.6}
            width={ROLL_W}
            height={30.0}
            rx={1.4}
            fill={INK.navy}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          {/* White wound thermal paper cylinder inside window (with live rotation markings) */}
          <rect
            x={ROLL_X + 1.4}
            y={18.0}
            width={ROLL_W - 2.8}
            height={27.2}
            rx={0.9}
            fill={PAPER}
            stroke={INK.navy}
            strokeWidth={0.22}
          />
          {/* Cylindrical paper shading stripes top & bottom */}
          <rect x={ROLL_X + 1.6} y={18.2} width={ROLL_W - 3.2} height={4.4} fill={TINT.paperSoft} />
          <rect x={ROLL_X + 1.6} y={39.4} width={ROLL_W - 3.2} height={5.6} fill={TINT.line} />
          <line x1={ROLL_X + 1.6} y1={22.6} x2={ROLL_X + ROLL_W - 1.6} y2={22.6} stroke={TINT.fieldLine} strokeWidth={0.18} />
          <line x1={ROLL_X + 1.6} y1={39.4} x2={ROLL_X + ROLL_W - 1.6} y2={39.4} stroke={TINT.fieldLine} strokeWidth={0.18} />

          {/* Animated thermal roll motion lines (move downward as the crank turns) */}
          {[0, 1, 2, 3].map((i) => {
            const offset = (((rollSpinDeg / 90) + i * 0.25) % 1 + 1) % 1;
            const yLine = 19.4 + offset * 24.4;
            return (
              <g key={i} opacity={Math.sin(offset * Math.PI) * 0.85}>
                <line
                  x1={ROLL_X + 4.5}
                  y1={yLine.toFixed(2)}
                  x2={ROLL_X + ROLL_W - 4.5}
                  y2={yLine.toFixed(2)}
                  stroke={TINT.fieldLine}
                  strokeWidth={0.2}
                  strokeDasharray="2.2 1.6"
                />
                <circle cx={ROLL_X + 3.2} cy={yLine} r={0.35} fill={INK.blue} />
                <circle cx={ROLL_X + ROLL_W - 3.2} cy={yLine} r={0.35} fill={INK.blue} />
              </g>
            );
          })}

          {/* Paper roll end-spindle indicator marks */}
          <text
            x={BODY_W / 2}
            y={32.8}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5)}
            fill={TINT.muted}
            letterSpacing="0.08em"
          >
            {lang === 'es' ? 'ROLLO TÉRMICO · 57 MM' : 'THERMAL ROLL · 57 MM'}
          </text>

          {/* Clear inspection glass diagonal hairline reflections */}
          <g pointerEvents="none">
            <line
              x1={ROLL_X + 4.5}
              y1={44.2}
              x2={ROLL_X + 19.5}
              y2={18.8}
              stroke={PAPER}
              strokeOpacity={0.82}
              strokeWidth={0.36}
              strokeLinecap="round"
            />
            <line
              x1={ROLL_X + 7.8}
              y1={44.2}
              x2={ROLL_X + 22.8}
              y2={18.8}
              stroke={TINT.blueSoft}
              strokeOpacity={0.68}
              strokeWidth={0.2}
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Lower feed platen & precision serrated steel tear-off blade */}
        <g>
          <rect
            x={ROLL_X - 1.2}
            y={49.5}
            width={ROLL_W + 2.4}
            height={11.8}
            rx={0.9}
            fill={PAPER}
            stroke={INK.navy}
            strokeWidth={0.24}
          />
          <text
            x={ROLL_X + 2.2}
            y={54.4}
            fontFamily={FONT.code}
            fontSize={pt(4.8)}
            fill={TINT.muted}
          >
            {lang === 'es' ? '16 PREGUNTAS ABIERTAS' : '16 OPEN QUESTIONS'}
          </text>
          <text
            x={ROLL_X + ROLL_W - 2.2}
            y={54.4}
            textAnchor="end"
            fontFamily={FONT.code}
            fontSize={pt(4.8)}
            fill={tornCount > 0 ? INK.blue : TINT.muted}
          >
            {tornCount > 0 ? `${lang === 'es' ? 'ARRANCADOS' : 'TORN'} ${tornCount}` : 'DIN 57'}
          </text>

          {/* Machined steel serrated tear bar */}
          <rect
            x={ROLL_X}
            y={57.6}
            width={ROLL_W}
            height={5.2}
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.24}
          />
          <rect x={ROLL_X + 0.2} y={57.8} width={ROLL_W - 0.4} height={4.8} fill={`url(#${bladeHatchId})`} />
          <path d={bladeTeethD} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.24} strokeLinejoin="miter" />
        </g>

        {/* Right-hand interactive machined crank (x = 72..86 mm) */}
        <g
          role="button"
          aria-label={lang === 'es' ? 'Girar manivela' : 'Turn hand crank'}
          onPointerDown={onCrankDown}
          onPointerMove={onCrankMove}
          onPointerUp={onCrankUp}
          onPointerCancel={onCrankUp}
          style={{ cursor: 'grab' }}
        >
          {/* Generous invisible pointer hit target */}
          <rect x={BODY_W - 1} y={14} width={16} height={36} fill="transparent" />

          {/* Cast shadow of crank assembly */}
          <rect
            x={BODY_W + 1.0}
            y={crankCy - 2.4 + 1.1}
            width={7.2}
            height={4.8}
            rx={0.6}
            fill={INK.navy}
            fillOpacity={0.16}
          />

          {/* Steel spindle collar exiting right wall */}
          <rect
            x={BODY_W}
            y={crankCy - 3.6}
            width={3.6}
            height={7.2}
            rx={0.5}
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <line x1={BODY_W + 1.8} y1={crankCy - 3.4} x2={BODY_W + 1.8} y2={crankCy + 3.4} stroke={TINT.fieldLine} strokeWidth={0.22} />

          {/* Crank arm sweeping orthogonally with angle */}
          <rect
            x={BODY_W + 3.2}
            y={armTop.toFixed(2)}
            width={3.4}
            height={armH.toFixed(2)}
            rx={1.0}
            fill={PAPER}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <circle cx={BODY_W + 4.9} cy={crankCy} r={1.0} fill={INK.navy} />

          {/* Knurled ultramarine cylindrical grip handle */}
          <g transform={`translate(${BODY_W + 6.4} ${crankSwingY.toFixed(2)}) scale(1 ${handleScaleY.toFixed(3)})`}>
            {/* Handle shadow */}
            <rect x={0.7} y={-2.5} width={7.2} height={6.6} rx={1.6} fill={INK.navy} fillOpacity={0.22} />
            {/* Handle cylinder */}
            <rect
              x={0}
              y={-3.3}
              width={7.4}
              height={6.6}
              rx={1.6}
              fill={INK.blue}
              stroke={INK.navy}
              strokeWidth={0.26}
            />
            {/* Knurling grip grooves */}
            {[1.6, 3.0, 4.4, 5.8].map((gx) => (
              <line key={gx} x1={gx} y1={-2.3} x2={gx} y2={2.3} stroke={PAPER} strokeOpacity={0.45} strokeWidth={0.24} />
            ))}
            {/* Top specular highlight */}
            <line x1={1.1} y1={-2.4} x2={6.3} y2={-2.4} stroke={PAPER} strokeOpacity={0.8} strokeWidth={0.34} strokeLinecap="round" />
          </g>

          {/* Subtle directional crank hint arrow */}
          <text
            x={BODY_W + 9.5}
            y={17.5}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5)}
            fill={TINT.muted}
          >
            ↻
          </text>
        </g>
      </svg>
    </div>
  );
}
