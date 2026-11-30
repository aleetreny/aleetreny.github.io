// Iterated Prisoner's Dilemma — 92 × 68 mm mechanical switch console.
//
// Two weighted knurled levers in milled detent tracks linked by an interlock
// bar. Each throw plays one round against a selectable Axelrod strategy
// (Tit-for-Tat, Grim Trigger, Pavlov, Always Defect), appends the pair of moves
// to a live tape inside the lower aperture, and springs back armed for the next
// round.

import '../kit/object-style.css';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { tx, type Bi } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  DETENT_POS,
  STRATEGIES,
  createLeverBody,
  detentWarp,
  matchTotals,
  playRound,
  stepLever,
  type DilemmaChoice,
  type LeverBody,
  type RoundRecord,
  type StrategyId,
} from './lever';

const W = 92;
const H = 68;
const TRACK_TOP = 18.5;
const TRACK_H = 22; // 18.5..40.5 mm
const LEFT_X = 24;
const RIGHT_X = 68;
const REARM_DELAY_MS = 420;

const STRATEGY_LABEL: Record<StrategyId, { short: Bi; full: Bi }> = {
  tft: { short: { es: 'OJO×OJO', en: 'TIT·TAT' }, full: { es: 'Ojo por ojo', en: 'Tit-for-Tat' } },
  grim: { short: { es: 'RENCOR', en: 'GRIM' }, full: { es: 'Rencorosa', en: 'Grim Trigger' } },
  pavlov: { short: { es: 'PAVLOV', en: 'PAVLOV' }, full: { es: 'Pavlov (WSLS)', en: 'Pavlov (WSLS)' } },
  defect: { short: { es: 'SIEMPRE T', en: 'ALL DEF.' }, full: { es: 'Siempre traiciona', en: 'Always Defect' } },
};

export default function Dilemma({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const metalHatchId = `dil-metal-${uid}`;
  const barHatchId = `dil-bar-${uid}`;

  const [strategy, setStrategy] = useState<StrategyId>('tft');
  const [history, setHistory] = useState<RoundRecord[]>([]);
  const [latched, setLatched] = useState<DilemmaChoice | null>(null);
  const [pos, setPos] = useState({ cooperate: 0, betray: 0 });

  const strategyRef = useRef<StrategyId>('tft');
  const historyRef = useRef<RoundRecord[]>([]);
  const latchedRef = useRef<DilemmaChoice | null>(null);
  const leversRef = useRef<Record<DilemmaChoice, LeverBody>>({
    cooperate: createLeverBody(),
    betray: createLeverBody(),
  });
  const dragRef = useRef<{ side: DilemmaChoice; startClientY: number; startP: number; moved: boolean } | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const rearmTimerRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const clearRearm = useCallback(() => {
    if (rearmTimerRef.current !== null) {
      window.clearTimeout(rearmTimerRef.current);
      rearmTimerRef.current = null;
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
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

      if (latchedRef.current === null) {
        const picked: DilemmaChoice | null =
          coop.well === 1 && coop.p > 0.92 ? 'cooperate'
            : bet.well === 1 && bet.p > 0.92 ? 'betray' : null;
        if (picked) {
          latchedRef.current = picked;
          setLatched(picked);
          const record = playRound(strategyRef.current, historyRef.current, picked);
          const nextHistory = [...historyRef.current, record];
          historyRef.current = nextHistory;
          setHistory(nextHistory);
          table.emit({
            type: 'custom',
            name: 'dilemma-choice',
            detail: { choice: picked, opponent: record.opponent, strategy: strategyRef.current, round: nextHistory.length },
          });
          clearRearm();
          rearmTimerRef.current = window.setTimeout(() => {
            rearmTimerRef.current = null;
            latchedRef.current = null;
            setLatched(null);
            leversRef.current.cooperate.well = 0;
            leversRef.current.cooperate.v = -2.6;
            leversRef.current.betray.well = 0;
            leversRef.current.betray.v = -2.6;
          }, REARM_DELAY_MS);
        }
      }

      setPos({ cooperate: coop.p, betray: bet.p });

      if (moving && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, clearRearm, reducedMotion, stopLoop, table]);

  const commitRound = useCallback(
    (side: DilemmaChoice) => {
      if (latchedRef.current !== null) return;
      latchedRef.current = side;
      setLatched(side);
      const record = playRound(strategyRef.current, historyRef.current, side);
      const nextHistory = [...historyRef.current, record];
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      table.emit({
        type: 'custom',
        name: 'dilemma-choice',
        detail: { choice: side, opponent: record.opponent, strategy: strategyRef.current, round: nextHistory.length },
      });

      clearRearm();
      rearmTimerRef.current = window.setTimeout(() => {
        rearmTimerRef.current = null;
        latchedRef.current = null;
        setLatched(null);
        leversRef.current.cooperate = createLeverBody();
        leversRef.current.betray = createLeverBody();
        setPos({ cooperate: 0, betray: 0 });
      }, 80);
    },
    [clearRearm, table],
  );

  useEffect(() => {
    const leversMoving = Object.values(leversRef.current).some((lever) => Math.abs(lever.p - lever.well) > 0.002);
    if (active && !reducedMotion && leversMoving) ensureLoop();
    return () => {
      stopLoop();
    };
  }, [active, ensureLoop, latched, reducedMotion, stopLoop]);

  useEffect(() => () => {
    clearRearm();
    stopLoop();
  }, [clearRearm, stopLoop]);

  const throwLever = useCallback(
    (side: DilemmaChoice) => {
      if (!active || latchedRef.current !== null) return;
      if (reducedMotion) {
        leversRef.current[side] = { p: 1, v: 0, well: 1, dragging: false };
        setPos((prev) => ({ ...prev, [side]: 1 }));
        commitRound(side);
        return;
      }
      const body = leversRef.current[side];
      body.dragging = false;
      body.well = 1;
      body.v = Math.max(body.v, 3.8);
      ensureLoop();
    },
    [active, commitRound, ensureLoop, reducedMotion],
  );

  const resetMatch = useCallback(
    (nextStrategy?: StrategyId) => {
      clearRearm();
      latchedRef.current = null;
      setLatched(null);
      historyRef.current = [];
      setHistory([]);
      if (nextStrategy) {
        strategyRef.current = nextStrategy;
        setStrategy(nextStrategy);
      }
      if (reducedMotion) {
        leversRef.current.cooperate = createLeverBody();
        leversRef.current.betray = createLeverBody();
        setPos({ cooperate: 0, betray: 0 });
        return;
      }
      leversRef.current.cooperate.well = 0;
      leversRef.current.cooperate.v = -2.4;
      leversRef.current.betray.well = 0;
      leversRef.current.betray.v = -2.4;
      ensureLoop();
    },
    [clearRearm, ensureLoop, reducedMotion],
  );

  const cycleStrategy = useCallback(() => {
    const next = STRATEGIES[(STRATEGIES.indexOf(strategyRef.current) + 1) % STRATEGIES.length];
    resetMatch(next);
  }, [resetMatch]);

  const onLeverPointerDown = useCallback(
    (side: DilemmaChoice, e: React.PointerEvent<SVGGElement>) => {
      if (!active || !e.isPrimary || e.button !== 0 || latchedRef.current !== null) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const body = leversRef.current[side];
      body.dragging = true;
      body.v = 0;
      dragRef.current = { side, startClientY: e.clientY, startP: body.p, moved: false };
    },
    [active],
  );

  const onLeverPointerMove = useCallback(
    (side: DilemmaChoice, e: React.PointerEvent<SVGGElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.side !== side || latchedRef.current !== null) return;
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
        throwLever(side);
        return;
      }
      if (body.p >= DETENT_POS) {
        body.well = 1;
        body.v = Math.max(1.8, body.v);
        if (reducedMotion) {
          body.p = 1;
          setPos((prev) => ({ ...prev, [side]: 1 }));
          commitRound(side);
          return;
        }
      } else {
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
    [commitRound, ensureLoop, reducedMotion, throwLever],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft' || e.key === '1' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        throwLever('cooperate');
      } else if (e.key === 'ArrowRight' || e.key === '2' || e.key === 'b' || e.key === 'B' || e.key === 't' || e.key === 'T') {
        e.preventDefault();
        throwLever('betray');
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        cycleStrategy();
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'Escape') {
        if (historyRef.current.length > 0) {
          e.preventDefault();
          resetMatch();
        }
      }
    },
    [cycleStrategy, resetMatch, throwLever],
  );

  const interlockShift = (pos.cooperate - pos.betray) * 4.5;
  const totals = matchTotals(history);
  const lastRound = history[history.length - 1] ?? null;
  const recent = history.slice(-10);
  const moveCode = (m: DilemmaChoice) => (m === 'cooperate' ? 'C' : lang === 'es' ? 'T' : 'D');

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
          ? `Dilema iterado contra ${tx(STRATEGY_LABEL[strategy].full, lang)}. Rondas: ${totals.rounds}. Puntos ${totals.player} a ${totals.opponent}.`
          : `Iterated dilemma against ${tx(STRATEGY_LABEL[strategy].full, lang)}. Rounds: ${totals.rounds}. Score ${totals.player} to ${totals.opponent}.`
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
        <rect x={0.125} y={0.125} width={W - 0.25} height={H - 0.25} rx={2.8} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
        <rect x={0.4} y={0.4} width={W - 0.8} height={H - 0.8} rx={2.5} fill={`url(#${metalHatchId})`} />

        {/* Recessed white switch deck */}
        <rect x={3.6} y={3.6} width={W - 7.2} height={H - 7.2} rx={1.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />

        {/* Corner micro-screws */}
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

        {/* Top engraved nameplate with strategy selector & reset */}
        <g>
          <rect x={6.0} y={4.8} width={W - 12} height={6.2} rx={0.7} fill={INK.navy} />
          <text
            x={8.4}
            y={8.9}
            fontFamily={FONT.display}
            fontWeight={700}
            fontSize={pt(7.5)}
            letterSpacing="0.08em"
            fill={PAPER}
          >
            {lang === 'es' ? 'ITERADO' : 'ITERATED'}
          </text>

          {/* Opponent strategy selector button (≥ 4.4 mm tall) */}
          <g
            role="button"
            tabIndex={0}
            aria-label={
              lang === 'es'
                ? `Cambiar estrategia rival: ${tx(STRATEGY_LABEL[strategy].full, lang)}`
                : `Switch rival strategy: ${tx(STRATEGY_LABEL[strategy].full, lang)}`
            }
            onClick={(e) => {
              e.stopPropagation();
              cycleStrategy();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                cycleStrategy();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect x={32.0} y={5.7} width={35.5} height={4.4} rx={0.5} fill={PAPER} stroke={INK.navy} strokeWidth={0.2} />
            <text x={49.75} y={8.7} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={INK.navy}>
              {lang === 'es' ? 'RIVAL:' : 'OPP:'} {tx(STRATEGY_LABEL[strategy].short, lang)}
            </text>
          </g>

          {/* Reset button (≥ 4.4 mm tall) */}
          <g
            role="button"
            tabIndex={0}
            aria-label={lang === 'es' ? 'Reiniciar partida' : 'Reset match'}
            onClick={(e) => {
              e.stopPropagation();
              resetMatch();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                resetMatch();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect x={69.5} y={5.7} width={15.0} height={4.4} rx={0.5} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.2} />
            <text x={77.0} y={8.7} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={INK.navy}>
              ↺ {lang === 'es' ? 'CERO' : 'ZERO'}
            </text>
          </g>
        </g>

        {/* Central mechanical interlock cutaway window */}
        <g>
          <text x={W / 2} y={24.8} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted} letterSpacing="0.06em">
            {`R·${String(totals.rounds).padStart(2, '0')}`}
          </text>
          <rect x={34.5} y={26.4} width={23} height={5.2} rx={0.8} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
          <g transform={`translate(${interlockShift.toFixed(2)} 0)`}>
            <rect x={39.5} y={27.1} width={13} height={3.8} rx={0.45} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.2} />
            <rect x={39.8} y={27.3} width={12.4} height={3.4} fill={`url(#${barHatchId})`} />
            <circle cx={46} cy={29} r={0.75} fill={latched ? TINT.blueSoft : INK.blue} stroke={INK.navy} strokeWidth={0.2} />
          </g>
          <line x1={W / 2} y1={25.8} x2={W / 2} y2={26.4} stroke={INK.navy} strokeWidth={0.25} />
          <line x1={W / 2} y1={31.6} x2={W / 2} y2={32.4} stroke={INK.navy} strokeWidth={0.25} />
          <text x={W / 2} y={37.2} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={INK.navy}>
            {totals.player}–{totals.opponent}
          </text>
        </g>

        {/* Two mechanical lever assemblies */}
        {levers.map((lv) => {
          const p = pos[lv.side];
          const lockedOut = latched !== null && latched !== lv.side;
          const isChosen = latched === lv.side;
          const pivotY = TRACK_TOP + TRACK_H / 2;
          const handleY = TRACK_TOP + 2.2 + p * (TRACK_H - 4.4);
          const detentY = TRACK_TOP + DETENT_POS * TRACK_H;
          const shaftTop = Math.min(pivotY, handleY);
          const shaftH = Math.max(1.5, Math.abs(handleY - pivotY));
          const shX = 0.85;
          const shY = 0.95 + (1 - p) * 0.45;

          return (
            <g key={lv.side} opacity={lockedOut ? 0.52 : 1}>
              <text
                x={lv.x}
                y={15.2}
                textAnchor="middle"
                fontFamily={FONT.display}
                fontWeight={700}
                fontSize={pt(7.5)}
                letterSpacing="0.06em"
                fill={isChosen ? INK.blue : INK.navy}
              >
                {tx(lv.label, lang)}
              </text>

              <rect x={lv.x - 6.2} y={TRACK_TOP - 0.8} width={12.4} height={TRACK_H + 1.6} rx={1.4} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
              <rect x={lv.x - 2.6} y={TRACK_TOP} width={5.2} height={TRACK_H} rx={1.1} fill={INK.navy} />
              <polygon points={`${lv.x - 2.6},${detentY - 1.2} ${lv.x - 1.35},${detentY} ${lv.x - 2.6},${detentY + 1.2}`} fill={TINT.paperSoft} />
              <polygon points={`${lv.x + 2.6},${detentY - 1.2} ${lv.x + 1.35},${detentY} ${lv.x + 2.6},${detentY + 1.2}`} fill={TINT.paperSoft} />

              {[0, 0.25, DETENT_POS, 1].map((frac, tIdx) => {
                const ty = TRACK_TOP + frac * TRACK_H;
                const isDetent = frac === DETENT_POS;
                return (
                  <g key={tIdx}>
                    <line x1={lv.x - 5.2} y1={ty} x2={lv.x - 3.3} y2={ty} stroke={isDetent ? INK.blue : INK.navy} strokeWidth={isDetent ? 0.34 : 0.2} />
                    <line x1={lv.x + 3.3} y1={ty} x2={lv.x + 5.2} y2={ty} stroke={isDetent ? INK.blue : INK.navy} strokeWidth={isDetent ? 0.34 : 0.2} />
                  </g>
                );
              })}

              <circle cx={lv.x} cy={pivotY} r={1.8} fill={TINT.muted} stroke={INK.navy} strokeWidth={0.2} />
              <rect x={lv.x - 1.25} y={shaftTop} width={2.5} height={shaftH} rx={0.5} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
              <line x1={lv.x - 0.55} y1={shaftTop + 0.4} x2={lv.x - 0.55} y2={shaftTop + shaftH - 0.4} stroke={TINT.line} strokeWidth={0.4} />

              <g
                role="button"
                tabIndex={0}
                className="science-focus"
                aria-label={tx(lv.label, lang)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  event.stopPropagation();
                  if (!event.repeat) throwLever(lv.side);
                }}
                onPointerDown={(e) => onLeverPointerDown(lv.side, e)}
                onPointerMove={(e) => onLeverPointerMove(lv.side, e)}
                onPointerUp={() => onLeverPointerUp(lv.side)}
                onPointerCancel={() => {
                  if (dragRef.current?.side !== lv.side) return;
                  dragRef.current = null;
                  leversRef.current[lv.side] = createLeverBody();
                  setPos((prev) => ({ ...prev, [lv.side]: 0 }));
                }}
                style={{ cursor: latched === null ? 'grab' : 'default' }}
              >
                <rect x={lv.x - 10.5} y={handleY - 5} width={21} height={10} fill="transparent" />
                <rect x={lv.x - 8.5 + shX} y={handleY - 2.9 + shY} width={17} height={5.8} rx={1.5} fill={INK.navy} fillOpacity={0.24} />
                <rect x={lv.x - 8.5} y={handleY - 2.9} width={17} height={5.8} rx={1.5} fill={lv.knobFill} stroke={INK.navy} strokeWidth={0.26} />
                {[-6.0, -4.4, -2.8, 2.8, 4.4, 6.0].map((kx) => (
                  <line key={kx} x1={lv.x + kx} y1={handleY - 2.0} x2={lv.x + kx} y2={handleY + 2.0} stroke={PAPER} strokeOpacity={0.42} strokeWidth={0.25} />
                ))}
                <line x1={lv.x - 7.0} y1={handleY - 2.1} x2={lv.x + 7.0} y2={handleY - 2.1} stroke={PAPER} strokeOpacity={0.75} strokeWidth={0.34} strokeLinecap="round" />
                <rect x={lv.x - 1.2} y={handleY - 2.7} width={2.4} height={5.4} fill={isChosen ? TINT.selectedSoft : PAPER} stroke={INK.navy} strokeWidth={0.2} />
              </g>

              <circle cx={lv.x} cy={43.6} r={1.15} fill={isChosen ? INK.blue : TINT.line} stroke={INK.navy} strokeWidth={0.25} />
            </g>
          );
        })}

        {/* Bottom iterated tape aperture (y = 46.6..62.2 mm) */}
        <g>
          <rect x={6.2} y={46.6} width={W - 12.4} height={15.6} rx={1.0} fill={lastRound ? PAPER : TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
          {!lastRound ? (
            <g>
              <text x={W / 2} y={52.6} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={INK.navy} letterSpacing="0.03em">
                {lang === 'es' ? 'C·C +3/+3   C·T 0/+5   T·T +1/+1' : 'C·C +3/+3   C·D 0/+5   D·D +1/+1'}
              </text>
              <line x1={12} y1={54.8} x2={W - 12} y2={54.8} stroke={TINT.line} strokeWidth={0.25} />
              <text x={W / 2} y={59.0} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>
                {lang === 'es' ? 'TIRA DE UNA PALANCA PARA JUGAR RONDA 1' : 'PULL ONE LEVER TO PLAY ROUND 1'}
              </text>
            </g>
          ) : (
            <g>
              {/* Single lime indicator bar on left edge for live match */}
              <rect x={6.4} y={46.8} width={2.2} height={15.2} rx={0.4} fill={INK.lime} />
              <line x1={8.6} y1={46.8} x2={8.6} y2={62.0} stroke={INK.navy} strokeWidth={0.2} />

              <text x={10.8} y={50.6} fontFamily={FONT.code} fontSize={pt(5.5)} fill={INK.navy}>
                {`${lang === 'es' ? 'ÚLTIMA' : 'LAST'} ${moveCode(lastRound.player)}·${moveCode(lastRound.opponent)} (+${lastRound.playerPayoff}/+${lastRound.opponentPayoff})`}
              </text>
              <text x={W - 8.0} y={50.6} textAnchor="end" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>
                {`${lang === 'es' ? 'TÚ' : 'YOU'} ${totals.player} · ${lang === 'es' ? 'RIVAL' : 'OPP'} ${totals.opponent}`}
              </text>

              {/* Move history tape (last 10 rounds: top row player, bottom row opponent) */}
              <text x={10.8} y={55.3} fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>{lang === 'es' ? 'TÚ' : 'YU'}</text>
              <text x={10.8} y={59.9} fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>{lang === 'es' ? 'RV' : 'OP'}</text>

              {recent.map((r, i) => {
                const cx = 18.8 + i * 6.5;
                const isLatest = i === recent.length - 1;
                return (
                  <g key={i}>
                    <rect
                      x={cx - 2.4}
                      y={52.2}
                      width={4.8}
                      height={3.6}
                      rx={0.4}
                      fill={r.player === 'cooperate' ? TINT.selectedSoft : TINT.paperSoft}
                      stroke={isLatest ? INK.blue : INK.navy}
                      strokeWidth={isLatest ? 0.34 : 0.2}
                    />
                    <text x={cx} y={54.9} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={r.player === 'cooperate' ? INK.blue : INK.navy}>
                      {moveCode(r.player)}
                    </text>
                    <rect
                      x={cx - 2.4}
                      y={56.8}
                      width={4.8}
                      height={3.6}
                      rx={0.4}
                      fill={r.opponent === 'cooperate' ? TINT.selectedSoft : TINT.paperSoft}
                      stroke={isLatest ? INK.blue : INK.navy}
                      strokeWidth={isLatest ? 0.34 : 0.2}
                    />
                    <text x={cx} y={59.5} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={r.opponent === 'cooperate' ? INK.blue : INK.navy}>
                      {moveCode(r.opponent)}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
