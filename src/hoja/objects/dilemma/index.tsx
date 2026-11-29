// Two levers — 92 × 68 mm mechanical Prisoner's Dilemma switch console.
//
// Two weighted knurled levers in milled detent tracks linked by a visible
// sliding interlock bar. Pulling either lever past its detent locks the choice
// and slides open a typeset outcome aperture.

import '../passport/object-style.css';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { tx, type Bi } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  DETENT_POS,
  createLeverBody,
  detentWarp,
  stepLever,
  type DilemmaChoice,
  type LeverBody,
} from './lever';

const W = 92;
const H = 68;
const TRACK_TOP = 18.5;
const TRACK_H = 22; // 18.5..40.5 mm
const LEFT_X = 24;
const RIGHT_X = 68;

const OUTCOME_COPY: Record<DilemmaChoice, { title: Bi; line1: Bi; line2: Bi }> = {
  cooperate: {
    title: { es: 'ELEGISTE COOPERAR', en: 'YOU CHOSE COOPERATE' },
    line1: {
      es: 'Si el otro también coopera, ambos ganáis (+3).',
      en: 'If the other cooperates too, both gain (+3).',
    },
    line2: {
      es: 'Si traiciona, pagas el precio de haber confiado (0).',
      en: 'If they betray, you pay the price of trusting (0).',
    },
  },
  betray: {
    title: { es: 'ELEGISTE TRAICIONAR', en: 'YOU CHOSE BETRAY' },
    line1: {
      es: 'Te proteges y ganas ventaja si el otro confía (+5).',
      en: 'You shield yourself and gain if they trust (+5).',
    },
    line2: {
      es: 'Pero si ambos traicionáis, perdéis los dos (+1).',
      en: 'Yet if both defect, both lose together (+1).',
    },
  },
};

export default function Dilemma({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const metalHatchId = `dil-metal-${uid}`;
  const barHatchId = `dil-bar-${uid}`;

  const [choice, setChoice] = useState<DilemmaChoice | null>(null);
  const [tally, setTally] = useState({ cooperate: 0, betray: 0 });
  const [pos, setPos] = useState({ cooperate: 0, betray: 0, shutter: 0 });

  const leversRef = useRef<Record<DilemmaChoice, LeverBody>>({
    cooperate: createLeverBody(),
    betray: createLeverBody(),
  });
  const shutterRef = useRef({ x: 0, v: 0, target: 0 });
  const choiceRef = useRef<DilemmaChoice | null>(null);
  const dragRef = useRef<{ side: DilemmaChoice; startClientY: number; startP: number; moved: boolean } | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const commitChoice = useCallback(
    (side: DilemmaChoice) => {
      if (choiceRef.current !== null) return;
      choiceRef.current = side;
      setChoice(side);
      setTally((prev) => ({ ...prev, [side]: prev[side] + 1 }));
      shutterRef.current.target = 1;
      table.emit({ type: 'custom', name: 'dilemma-choice', detail: { choice: side } });
    },
    [table],
  );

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
      const coop = leversRef.current.cooperate;
      const bet = leversRef.current.betray;

      if (stepLever(coop, dt)) moving = true;
      if (stepLever(bet, dt)) moving = true;

      if (choiceRef.current === null) {
        if (coop.well === 1 && coop.p > 0.92) commitChoice('cooperate');
        else if (bet.well === 1 && bet.p > 0.92) commitChoice('betray');
      }

      // Outcome aperture shutter spring
      const sh = shutterRef.current;
      const d = sh.target - sh.x;
      if (Math.abs(d) > 0.001 || Math.abs(sh.v) > 0.005) {
        const a = SPRING.settle.stiffness * d - SPRING.settle.damping * sh.v;
        sh.v += a * dt;
        sh.x = Math.max(0, Math.min(1, sh.x + sh.v * dt));
        if (Math.abs(sh.target - sh.x) < 0.002 && Math.abs(sh.v) < 0.01) {
          sh.x = sh.target;
          sh.v = 0;
        } else {
          moving = true;
        }
      }

      setPos({ cooperate: coop.p, betray: bet.p, shutter: sh.x });

      if (moving && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, commitChoice, stopLoop]);

  useEffect(() => {
    const leversMoving = Object.values(leversRef.current).some((lever) => Math.abs(lever.p - lever.well) > 0.002);
    const shutterMoving = Math.abs(shutterRef.current.x - shutterRef.current.target) > 0.002;
    if (active && !reducedMotion && (leversMoving || shutterMoving)) ensureLoop();
    return stopLoop;
  }, [active, ensureLoop, reducedMotion, stopLoop]);

  const throwLever = useCallback(
    (side: DilemmaChoice) => {
      if (choiceRef.current !== null) return;
      if (reducedMotion) {
        leversRef.current[side] = { p: 1, v: 0, well: 1, dragging: false };
        shutterRef.current = { x: 1, v: 0, target: 1 };
        setPos((prev) => ({ ...prev, [side]: 1, shutter: 1 }));
        commitChoice(side);
        return;
      }
      // Weighted physical impulse strong enough to climb the detent ridge and snap
      const body = leversRef.current[side];
      body.dragging = false;
      body.well = 1;
      body.v = Math.max(body.v, 3.6);
      ensureLoop();
    },
    [commitChoice, ensureLoop, reducedMotion],
  );

  const resetMechanism = useCallback(() => {
    choiceRef.current = null;
    setChoice(null);
    if (reducedMotion) {
      leversRef.current.cooperate = createLeverBody();
      leversRef.current.betray = createLeverBody();
      shutterRef.current = { x: 0, v: 0, target: 0 };
      setPos({ cooperate: 0, betray: 0, shutter: 0 });
      return;
    }
    leversRef.current.cooperate.well = 0;
    leversRef.current.cooperate.v = -2.4;
    leversRef.current.betray.well = 0;
    leversRef.current.betray.v = -2.4;
    shutterRef.current.target = 0;
    ensureLoop();
  }, [ensureLoop, reducedMotion]);

  const onLeverPointerDown = useCallback(
    (side: DilemmaChoice, e: React.PointerEvent<SVGGElement>) => {
      if (choiceRef.current !== null) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const body = leversRef.current[side];
      body.dragging = true;
      body.v = 0;
      dragRef.current = { side, startClientY: e.clientY, startP: body.p, moved: false };
    },
    [],
  );

  const onLeverPointerMove = useCallback(
    (side: DilemmaChoice, e: React.PointerEvent<SVGGElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.side !== side || choiceRef.current !== null) return;
      // Convert screen deltaY to track mm using element's actual rendered height
      const svg = e.currentTarget.ownerSVGElement;
      const rect = svg?.getBoundingClientRect();
      const pxPerMmActual = rect ? rect.height / H : MM;
      const dyMm = (e.clientY - drag.startClientY) / pxPerMmActual;
      if (Math.abs(dyMm) > 1.4) drag.moved = true;
      const raw = Math.max(0, Math.min(1, drag.startP + dyMm / TRACK_H));
      const warped = detentWarp(raw);
      leversRef.current[side].p = warped;
      setPos((prev) => ({ ...prev, [side]: warped }));
    },
    [],
  );

  const onLeverPointerUp = useCallback(
    (side: DilemmaChoice) => {
      const drag = dragRef.current;
      if (!drag || drag.side !== side) return;
      dragRef.current = null;
      const body = leversRef.current[side];
      body.dragging = false;

      if (!drag.moved) {
        // Clean click throws the lever physically through the detent
        throwLever(side);
        return;
      }

      if (body.p >= DETENT_POS) {
        body.well = 1;
        body.v = Math.max(1.8, body.v);
        if (reducedMotion) {
          body.p = 1;
          shutterRef.current = { x: 1, v: 0, target: 1 };
          setPos((prev) => ({ ...prev, [side]: 1, shutter: 1 }));
          commitChoice(side);
          return;
        }
      } else {
        // Released before detent ridge: springs back to armed position!
        body.well = 0;
        body.v = -1.6;
        if (reducedMotion) {
          body.p = 0;
          setPos((prev) => ({ ...prev, [side]: 0 }));
          return;
        }
      }
      ensureLoop();
    },
    [commitChoice, ensureLoop, reducedMotion, throwLever],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft' || e.key === '1' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        throwLever('cooperate');
      } else if (e.key === 'ArrowRight' || e.key === '2' || e.key === 'b' || e.key === 'B' || e.key === 't' || e.key === 'T') {
        e.preventDefault();
        throwLever('betray');
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'Escape') {
        if (choiceRef.current !== null) {
          e.preventDefault();
          resetMechanism();
        }
      }
    },
    [resetMechanism, throwLever],
  );

  // Sliding mechanical interlock bar shifts horizontally as either lever throws
  const interlockShift = (pos.cooperate - pos.betray) * 4.5;
  const totalDecisions = tally.cooperate + tally.betray;
  const coopShare = totalDecisions > 0 ? Math.round((tally.cooperate / totalDecisions) * 100) : 0;
  const outcome = choice ? OUTCOME_COPY[choice] : null;

  const levers: Array<{ side: DilemmaChoice; x: number; label: Bi; knobFill: string }> = [
    { side: 'cooperate', x: LEFT_X, label: { es: 'COOPERAR', en: 'COOPERATE' }, knobFill: INK.blue },
    { side: 'betray', x: RIGHT_X, label: { es: 'TRAICIONAR', en: 'BETRAY' }, knobFill: INK.navy },
  ];

  return (
    <div
      role="group"
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={
        lang === 'es'
          ? `Dos palancas: Cooperar (flecha izquierda) o Traicionar (flecha derecha). ${choice ? `Elegiste ${choice === 'cooperate' ? 'cooperar' : 'traicionar'}.` : 'Sin elegir.'}`
          : `Two levers: Cooperate (left arrow) or Betray (right arrow). ${choice ? `You chose ${choice}.` : 'Undecided.'}`
      }
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        borderRadius: 2.8 * MM,
        boxShadow: TABLE_SHADOW,
        userSelect: 'none',
      }}
    >
      <svg width={W * MM} height={H * MM} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
        <defs>
          <pattern id={metalHatchId} width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="1.2" stroke={TINT.fieldLine} strokeWidth={0.25} />
          </pattern>
          <pattern id={barHatchId} width="1.0" height="3" patternUnits="userSpaceOnUse">
            <line x1="0.5" y1="0" x2="0.5" y2="3" stroke={TINT.muted} strokeOpacity="0.45" strokeWidth={0.25} />
          </pattern>
        </defs>

        {/* Outer machined metal console base */}
        <rect
          x={0.125}
          y={0.125}
          width={W - 0.25}
          height={H - 0.25}
          rx={2.8}
          fill={TINT.paperSoft}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        <rect x={0.4} y={0.4} width={W - 0.8} height={H - 0.8} rx={2.5} fill={`url(#${metalHatchId})`} />

        {/* Recessed white switch deck */}
        <rect
          x={3.6}
          y={3.6}
          width={W - 7.2}
          height={H - 7.2}
          rx={1.4}
          fill={PAPER}
          stroke={INK.navy}
          strokeWidth={0.25}
        />

        {/* Four corner micro-screws */}
        {[
          [2.0, 2.0],
          [W - 2.0, 2.0],
          [2.0, H - 2.0],
          [W - 2.0, H - 2.0],
        ].map(([sx, sy], i) => (
          <g key={i}>
            <circle cx={sx} cy={sy} r={1.0} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
            <line x1={sx - 0.65} y1={sy - 0.4} x2={sx + 0.65} y2={sy + 0.4} stroke={INK.navy} strokeWidth={0.2} />
          </g>
        ))}

        {/* Top engraved nameplate: ELIGE UNA / PICK ONE */}
        <g>
          <rect x={6.5} y={5.0} width={W - 13} height={5.8} rx={0.7} fill={INK.navy} />
          <text
            x={W / 2}
            y={9.0}
            textAnchor="middle"
            fontFamily={FONT.display}
            fontWeight={700}
            fontSize={pt(9)}
            letterSpacing="0.1em"
            fill={PAPER}
          >
            {lang === 'es' ? 'ELIGE UNA' : 'PICK ONE'}
          </text>
          <text x={9.2} y={8.75} fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.blueSoft}>
            DL·02
          </text>

          {/* Discreet mechanical re-arm pin button when a choice is latched */}
          {choice && (
            <g
              role="button"
              aria-label={lang === 'es' ? 'Rearmar palancas' : 'Re-arm levers'}
              onClick={resetMechanism}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={W - 21.2}
                y={5.9}
                width={13.5}
                height={4.0}
                rx={0.5}
                fill={PAPER}
                stroke={INK.navy}
                strokeWidth={0.2}
              />
              <text
                x={W - 14.45}
                y={8.65}
                textAnchor="middle"
                fontFamily={FONT.code}
                fontSize={pt(5.5)}
                fill={INK.navy}
              >
                ↺ {lang === 'es' ? 'NUEVO' : 'RESET'}
              </text>
            </g>
          )}
        </g>

        {/* Central mechanical interlock cutaway window between the two levers */}
        <g>
          <text
            x={W / 2}
            y={24.8}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            fill={TINT.muted}
            letterSpacing="0.06em"
          >
            {lang === 'es' ? 'ENCLAV.' : 'LOCK'}
          </text>
          <rect
            x={34.5}
            y={26.4}
            width={23}
            height={5.2}
            rx={0.8}
            fill={INK.navy}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          {/* Sliding steel interlock bar inside cutaway */}
          <g transform={`translate(${interlockShift.toFixed(2)} 0)`}>
            <rect
              x={39.5}
              y={27.1}
              width={13}
              height={3.8}
              rx={0.45}
              fill={TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.2}
            />
            <rect x={39.8} y={27.3} width={12.4} height={3.4} fill={`url(#${barHatchId})`} />
            <circle cx={46} cy={29} r={0.75} fill={choice ? TINT.blueSoft : INK.blue} stroke={INK.navy} strokeWidth={0.2} />
          </g>
          {/* Centre registration tick */}
          <line x1={W / 2} y1={25.8} x2={W / 2} y2={26.4} stroke={INK.navy} strokeWidth={0.25} />
          <line x1={W / 2} y1={31.6} x2={W / 2} y2={32.4} stroke={INK.navy} strokeWidth={0.25} />
        </g>

        {/* Two mechanical lever assemblies */}
        {levers.map((lv) => {
          const p = pos[lv.side];
          const lockedOut = choice !== null && choice !== lv.side;
          const isChosen = choice === lv.side;

          // Pivot sits vertically centred at y = TRACK_TOP + TRACK_H/2 = 29 mm.
          // Handle slides smoothly from y = 18.5 (armed UP) to y = 39.5 (thrown DOWN).
          const pivotY = TRACK_TOP + TRACK_H / 2;
          const handleY = TRACK_TOP + 2.2 + p * (TRACK_H - 4.4);
          const detentY = TRACK_TOP + DETENT_POS * TRACK_H;
          const shaftTop = Math.min(pivotY, handleY);
          const shaftH = Math.max(1.5, Math.abs(handleY - pivotY));
          // Knob cast shadow shifts slightly with lever angle
          const shX = 0.85;
          const shY = 0.95 + (1 - p) * 0.45;

          return (
            <g key={lv.side} opacity={lockedOut ? 0.52 : 1}>
              {/* Engraved lever title above track with clean breathing room */}
              <text
                x={lv.x}
                y={14.8}
                textAnchor="middle"
                fontFamily={FONT.display}
                fontWeight={700}
                fontSize={pt(7.5)}
                letterSpacing="0.06em"
                fill={isChosen ? INK.blue : INK.navy}
              >
                {tx(lv.label, lang)}
              </text>

              {/* Recessed track escutcheon bezel */}
              <rect
                x={lv.x - 6.2}
                y={TRACK_TOP - 0.8}
                width={12.4}
                height={TRACK_H + 1.6}
                rx={1.4}
                fill={TINT.paperSoft}
                stroke={INK.navy}
                strokeWidth={0.25}
              />

              {/* Milled dark vertical slot with physical detent cam notches */}
              <rect
                x={lv.x - 2.6}
                y={TRACK_TOP}
                width={5.2}
                height={TRACK_H}
                rx={1.1}
                fill={INK.navy}
              />
              {/* Visible machined detent notch cheeks at p = DETENT_POS */}
              <polygon
                points={`${lv.x - 2.6},${detentY - 1.2} ${lv.x - 1.35},${detentY} ${lv.x - 2.6},${detentY + 1.2}`}
                fill={TINT.paperSoft}
              />
              <polygon
                points={`${lv.x + 2.6},${detentY - 1.2} ${lv.x + 1.35},${detentY} ${lv.x + 2.6},${detentY + 1.2}`}
                fill={TINT.paperSoft}
              />

              {/* Travel scale ticks beside track */}
              {[0, 0.25, DETENT_POS, 1].map((frac, tIdx) => {
                const ty = TRACK_TOP + frac * TRACK_H;
                const isDetent = frac === DETENT_POS;
                return (
                  <g key={tIdx}>
                    <line
                      x1={lv.x - 5.2}
                      y1={ty}
                      x2={lv.x - 3.3}
                      y2={ty}
                      stroke={isDetent ? INK.blue : INK.navy}
                      strokeWidth={isDetent ? 0.34 : 0.2}
                    />
                    <line
                      x1={lv.x + 3.3}
                      y1={ty}
                      x2={lv.x + 5.2}
                      y2={ty}
                      stroke={isDetent ? INK.blue : INK.navy}
                      strokeWidth={isDetent ? 0.34 : 0.2}
                    />
                  </g>
                );
              })}

              {/* Pivot collar inside slot */}
              <circle cx={lv.x} cy={pivotY} r={1.8} fill={TINT.muted} stroke={INK.navy} strokeWidth={0.2} />

              {/* Brushed-metal tapered lever shaft */}
              <rect
                x={lv.x - 1.25}
                y={shaftTop}
                width={2.5}
                height={shaftH}
                rx={0.5}
                fill={PAPER}
                stroke={INK.navy}
                strokeWidth={0.25}
              />
              <line x1={lv.x - 0.55} y1={shaftTop + 0.4} x2={lv.x - 0.55} y2={shaftTop + shaftH - 0.4} stroke={TINT.line} strokeWidth={0.4} />

              {/* Interactive knurled lever grip handle (click OR vertical drag) */}
              <g
                role="button"
                aria-label={tx(lv.label, lang)}
                onPointerDown={(e) => onLeverPointerDown(lv.side, e)}
                onPointerMove={(e) => onLeverPointerMove(lv.side, e)}
                onPointerUp={() => onLeverPointerUp(lv.side)}
                onPointerCancel={() => onLeverPointerUp(lv.side)}
                style={{ cursor: choice === null ? 'grab' : 'default' }}
              >
                {/* Invisible generous hit pad for comfortable pointer grip */}
                <rect x={lv.x - 10.5} y={handleY - 5} width={21} height={10} fill="transparent" />
                {/* Height-offset cast shadow */}
                <rect
                  x={lv.x - 8.5 + shX}
                  y={handleY - 2.9 + shY}
                  width={17}
                  height={5.8}
                  rx={1.5}
                  fill={INK.navy}
                  fillOpacity={0.24}
                />
                {/* Knurled T-bar handle body */}
                <rect
                  x={lv.x - 8.5}
                  y={handleY - 2.9}
                  width={17}
                  height={5.8}
                  rx={1.5}
                  fill={lv.knobFill}
                  stroke={INK.navy}
                  strokeWidth={0.26}
                />
                {/* Vertical machined knurling grooves */}
                {[-6.0, -4.4, -2.8, 2.8, 4.4, 6.0].map((kx) => (
                  <line
                    key={kx}
                    x1={lv.x + kx}
                    y1={handleY - 2.0}
                    x2={lv.x + kx}
                    y2={handleY + 2.0}
                    stroke={PAPER}
                    strokeOpacity={0.42}
                    strokeWidth={0.25}
                  />
                ))}
                {/* Top-left specular rim highlight */}
                <line
                  x1={lv.x - 7.0}
                  y1={handleY - 2.1}
                  x2={lv.x + 7.0}
                  y2={handleY - 2.1}
                  stroke={PAPER}
                  strokeOpacity={0.75}
                  strokeWidth={0.34}
                  strokeLinecap="round"
                />
                {/* Centre brass/white index collar */}
                <rect
                  x={lv.x - 1.2}
                  y={handleY - 2.7}
                  width={2.4}
                  height={5.4}
                  fill={isChosen ? TINT.selectedSoft : PAPER}
                  stroke={INK.navy}
                  strokeWidth={0.2}
                />
              </g>

              {/* Status indicator lamp below each track */}
              <circle
                cx={lv.x}
                cy={43.6}
                r={1.15}
                fill={isChosen ? INK.blue : TINT.line}
                stroke={INK.navy}
                strokeWidth={0.25}
              />
            </g>
          );
        })}

        {/* Bottom typeset outcome aperture window (y = 46.8..62.4 mm) */}
        <g>
          <rect
            x={6.2}
            y={46.6}
            width={W - 12.4}
            height={15.6}
            rx={1.0}
            fill={outcome ? PAPER : TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />

          {!outcome ? (
            /* Armed state: payoff matrix notation & quiet instruction */
            <g>
              <text
                x={W / 2}
                y={52.6}
                textAnchor="middle"
                fontFamily={FONT.code}
                fontSize={pt(5.5)}
                fill={INK.navy}
                letterSpacing="0.03em"
              >
                {lang === 'es' ? 'C·C +3/+3   C·T 0/+5   T·T +1/+1' : 'C·C +3/+3   C·B 0/+5   B·B +1/+1'}
              </text>
              <line x1={12} y1={54.8} x2={W - 12} y2={54.8} stroke={TINT.line} strokeWidth={0.25} />
              <text
                x={W / 2}
                y={59.0}
                textAnchor="middle"
                fontFamily={FONT.code}
                fontSize={pt(5.5)}
                fill={TINT.muted}
              >
                {lang === 'es' ? 'ARRASTRA O PULSA UNA PALANCA' : 'DRAG OR CLICK ONE LEVER'}
              </text>
            </g>
          ) : (
            /* Committed state: crisp typeset outcome words + session proportion bar */
            <g opacity={Math.max(0.2, pos.shutter)}>
              {/* Lime vertical selection bar */}
              <rect x={6.4} y={46.8} width={2.4} height={15.2} rx={0.4} fill={INK.lime} />
              <line x1={8.8} y1={46.8} x2={8.8} y2={62.0} stroke={INK.navy} strokeWidth={0.2} />

              <text
                x={11.0}
                y={50.5}
                fontFamily={FONT.display}
                fontWeight={700}
                fontSize={pt(6)}
                letterSpacing="0.04em"
                fill={INK.navy}
              >
                {tx(outcome.title, lang)}
              </text>

              {/* Right-aligned compact tally readout */}
              <text
                x={W - 8.2}
                y={50.4}
                textAnchor="end"
                fontFamily={FONT.code}
                fontSize={pt(5.5)}
                fill={TINT.muted}
              >
                {coopShare}{'\u2009%'} {lang === 'es' ? 'cooperó' : 'cooperated'} · {totalDecisions} {lang === 'es' ? 'en total' : 'in total'} · {lang === 'es' ? 'sesión' : 'session'}
              </text>

              <text x={11.0} y={54.7} fontFamily={FONT.text} fontSize={pt(6)} fill={INK.navy}>
                {tx(outcome.line1, lang)}
              </text>
              <text x={11.0} y={58.4} fontFamily={FONT.text} fontSize={pt(6)} fill={TINT.muted}>
                {tx(outcome.line2, lang)}
              </text>

              {/* Micro proportion bar along bottom of aperture */}
              <rect x={11.0} y={60.0} width={W - 19.2} height={1.1} rx={0.4} fill={TINT.line} />
              <rect
                x={11.0}
                y={60.0}
                width={((W - 19.2) * coopShare) / 100}
                height={1.1}
                rx={0.4}
                fill={INK.blue}
              />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
