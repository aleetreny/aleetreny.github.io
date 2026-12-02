// Optimal stopping (Secretary / 37% Rule) mechanical card-chute console (136 × 92 mm).
//
// Scalloped architectural dispenser silhouette with protruding top card chute
// and transparent background outside. Play through 20 hidden candidates one by
// one (Pass vs Pick, no going back!) with only relative rank shown until you
// commit — then test any look-then-leap cutoff r against the exact 1/e curve.

import '../kit/object-style.css';
import { useCallback, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import {
  DECK_SIZE,
  ONE_OVER_E,
  createDeck,
  exactWinProb,
  optimalCutoff,
  relativeRank,
  simulateCutoff,
} from './model';

const OPT_R = optimalCutoff(DECK_SIZE); // 7 out of 20 (35%)
const STRIP = { x: 8, y: 18, w: 120, h: 27 };
const CHART = { x: 70, y: 50.5, w: 58, h: 24 };

export default function SecretaryConsole({ lang, active, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const backHatchId = `sec-back-${uid}`;

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [seed, setSeed] = useState(202611);
  const [deck, setDeck] = useState<number[]>(() => createDeck(202611, DECK_SIZE));
  const [cursor, setCursor] = useState(0); // current visible card 0..19
  const [picked, setPicked] = useState<number | null>(null); // null while playing
  const [score, setScore] = useState({ wins: 0, games: 0 });

  // Theorem curve state (cutoff r in 0..19)
  const [cutoff, setCutoff] = useState<number>(OPT_R);
  const [sim, setSim] = useState<{ r: number; wins: number; trials: number }>({ r: OPT_R, wins: 0, trials: 0 });

  const exactCurve = useMemo(
    () => Array.from({ length: DECK_SIZE }, (_, r) => exactWinProb(r, DECK_SIZE)),
    [],
  );

  const revealed = picked !== null;
  const champIdx = deck.indexOf(DECK_SIZE);
  const won = revealed && picked === champIdx;
  const curRelRank = relativeRank(deck, cursor);
  const isBestSoFar = curRelRank === 1;

  // Height of each card bar: before reveal, scale seen cards strictly by relative
  // order among seen cards so the visitor cannot peek at absolute hidden rank!
  const seenScores = useMemo(() => {
    const seen = deck.slice(0, cursor + 1);
    const sorted = [...seen].sort((a, b) => a - b);
    return seen.map((v) => (sorted.indexOf(v) + 1) / Math.max(1, sorted.length));
  }, [cursor, deck]);

  const [deal, setDeal] = useState(1);

  const startNewDeck = () => {
    setDeal((current) => current + 1);
    const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
    setSeed(nextSeed);
    setDeck(createDeck(nextSeed, DECK_SIZE));
    setCursor(0);
    setPicked(null);
  };

  const commitPick = (idx: number) => {
    setPicked(idx);
    const isChamp = deck[idx] === DECK_SIZE;
    setScore((s) => ({ wins: s.wins + (isChamp ? 1 : 0), games: s.games + 1 }));
  };

  const onPass = () => {
    if (!active || revealed) return;
    if (cursor >= DECK_SIZE - 1) {
      commitPick(DECK_SIZE - 1);
    } else {
      setCursor((c) => c + 1);
    }
  };

  const onPick = () => {
    if (!active || revealed) return;
    commitPick(cursor);
  };

  const changeCutoff = (nextR: number) => {
    const clamped = Math.max(0, Math.min(DECK_SIZE - 1, Math.round(nextR)));
    setCutoff(clamped);
    setSim({ r: clamped, wins: 0, trials: 0 });
  };

  const runBatch = () => {
    const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
    setSeed(nextSeed);
    const res = simulateCutoff(cutoff, 500, nextSeed, DECK_SIZE);
    setSim((prev) => ({
      r: cutoff,
      wins: (prev.r === cutoff ? prev.wins : 0) + res.wins,
      trials: (prev.r === cutoff ? prev.trials : 0) + res.trials,
    }));
  };

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const edge = isUv ? TINT.blueSoft : INK.navy;
  const muted = isUv ? TINT.blueSoft : TINT.muted;

  const cardSlotW = STRIP.w / DECK_SIZE; // 6 mm per card
  const cutoffLineX = STRIP.x + cutoff * cardSlotW;
  const exactP = exactCurve[cutoff];
  const empP = sim.r === cutoff && sim.trials > 0 ? sim.wins / sim.trials : null;

  // Chart scaling (y from 0 to 0.45)
  const pMax = 0.45;
  const rxToX = (r: number) => CHART.x + (r / (DECK_SIZE - 1)) * CHART.w;
  const pyToY = (p: number) => CHART.y + CHART.h - (Math.min(pMax, p) / pMax) * CHART.h;

  const curvePath = exactCurve
    .map((p, r) => `${r === 0 ? 'M' : 'L'}${rxToX(r).toFixed(2)},${pyToY(p).toFixed(2)}`)
    .join(' ');

  // Scalloped architectural dispenser silhouette (protruding top chute x=42..94, chamfered shoulders)
  const shellPath =
    `M 44,0.3 H 92 L 97,9.5 H ${W - 7} L ${W - 0.3},16.5 V ${H - 6} L ${W - 6},${H - 0.3} H 6 L 0.3,${H - 6} V 16.5 L 7,9.5 H 39 Z`;
  const innerPath =
    `M 45.2,2.2 H 90.8 L 95.6,11.4 H ${W - 7.8} L ${W - 2.2},17.3 V ${H - 6.8} L ${W - 6.8},${H - 2.2} H 6.8 L 2.2,${H - 6.8} V 17.3 L 7.8,11.4 H 40.4 Z`;

  // Single-lime rule: when a game is won OR current card is best-so-far past the explore cutoff, highlight that ONE card;
  // otherwise highlight ONLY the 1/e optimal peak dot on the chart!
  const limeOnCard = revealed ? won : cursor >= cutoff && isBestSoFar;

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        userSelect: 'none',
        filter: BODY_SHADOW_FILTER,
      }}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        role="img"
        aria-label={label(
          `Regla del 37 por ciento. Carta ${cursor + 1} de ${DECK_SIZE}. Corte óptimo r igual a ${cutoff}, probabilidad exacta ${(exactP * 100).toFixed(1)} por ciento.`,
          `37 percent optimal stopping rule. Card ${cursor + 1} of ${DECK_SIZE}. Cutoff r equals ${cutoff}, exact win rate ${(exactP * 100).toFixed(1)} percent.`,
        )}
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      >
        <defs>
          <pattern id={backHatchId} width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="1.6" stroke={isUv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.35} />
          </pattern>
        </defs>

        {/* Dispenser body silhouette (transparent outside) */}
        <path d={shellPath} fill={bg} stroke={edge} strokeWidth={0.38} />
        <path d={innerPath} fill="none" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />

        {/* Protruding top card-chute header */}
        <text x={W / 2} y={7.4} textAnchor="middle" fontFamily={FONT.display} fontWeight={700} fontSize={pt(8.8)} letterSpacing="0.06em" fill={fg}>
          {label('REGLA DEL 37 % · 1/e', 'THE 37% RULE · 1/e')}
        </text>
        <text x={11} y={15.2} fontFamily={FONT.code} fontSize={2.22} fill={muted}>
          {revealed
            ? won
              ? label('¡ACERTASTE EL N.º 1!', 'YOU CAUGHT #1!')
              : label(`ELEGISTE #${DECK_SIZE + 1 - deck[picked!]} · EL N.º 1 ERA #${champIdx + 1}`, `PICKED #${DECK_SIZE + 1 - deck[picked!]} · #1 WAS CARD ${champIdx + 1}`)
            : `${label('CARTA', 'CARD')} ${String(cursor + 1).padStart(2, '0')}/${DECK_SIZE} · ${
                isBestSoFar ? label('★ MEJOR HASTA AHORA', '★ BEST SO FAR') : `${label('PUESTO', 'RANK')} ${curRelRank}/${cursor + 1}`
              }`}
        </text>
        <text x={W - 11} y={15.2} textAnchor="end" fontFamily={FONT.code} fontSize={2.22} fill={muted}>
          {`${label('TÚ', 'YOU')} ${score.wins}/${score.games} · ${label('Baraja', 'Deck')} ${deal}`}
        </text>

        {/* ---- 20-Card Sequential Candidate Strip (y = 18..45 mm) ---- */}
        <g>
          <rect
            x={STRIP.x}
            y={STRIP.y}
            width={STRIP.w}
            height={STRIP.h}
            rx={1.0}
            fill={isUv ? '#101d42' : TINT.paperSoft}
            stroke={edge}
            strokeWidth={0.25}
          />

          {/* Shaded "Look / Calibrate" zone (first r cards) */}
          {cutoff > 0 && (
            <rect
              x={STRIP.x + 0.3}
              y={STRIP.y + 0.3}
              width={Math.max(0, cutoff * cardSlotW - 0.3)}
              height={STRIP.h - 0.6}
              fill={isUv ? INK.blue : TINT.selectedSoft}
              fillOpacity={isUv ? 0.22 : 0.72}
            />
          )}

          {/* 20 individual candidate cards */}
          {deck.map((val, idx) => {
            const x = STRIP.x + idx * cardSlotW + 0.7;
            const cw = cardSlotW - 1.4;
            const isPast = !revealed && idx < cursor;
            const isCur = !revealed && idx === cursor;
            const isFuture = !revealed && idx > cursor;
            const isPicked = revealed && idx === picked;
            const isChamp = revealed && idx === champIdx;

            const cardTop = isCur || isPicked ? STRIP.y + 1.8 : STRIP.y + 3.8;
            const cardH = STRIP.h - (cardTop - STRIP.y) - 2.0;

            const fillBarFrac = revealed
              ? val / DECK_SIZE
              : isFuture
                ? 0
                : seenScores[idx] ?? 0.5;
            const barH = fillBarFrac * (cardH - 4.2);

            const isLimeCard = limeOnCard && (revealed ? isPicked && isChamp : isCur);
            const cardFill = isLimeCard
              ? INK.lime
              : isFuture
                ? bg
                : isCur || isPicked
                  ? isUv
                    ? INK.blue
                    : PAPER
                  : bg;
            const cardStroke = isCur || isPicked || isChamp ? (isUv ? PAPER : INK.blue) : isPast ? TINT.fieldLine : edge;

            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={cardTop}
                  width={cw}
                  height={cardH}
                  rx={0.5}
                  fill={cardFill}
                  stroke={cardStroke}
                  strokeWidth={isCur || isPicked || isChamp ? 0.42 : 0.22}
                />
                {isFuture ? (
                  <rect x={x + 0.5} y={cardTop + 0.5} width={cw - 1.0} height={cardH - 1.0} fill={`url(#${backHatchId})`} />
                ) : (
                  <>
                    {/* Relative (or true revealed) quality bar inside the card */}
                    <rect
                      x={x + 0.8}
                      y={cardTop + cardH - 1.0 - barH}
                      width={cw - 1.6}
                      height={Math.max(1.2, barH)}
                      fill={
                        isLimeCard
                          ? INK.navy
                          : isChamp
                            ? isUv
                              ? PAPER
                              : INK.blue
                            : isCur || isPicked
                              ? isUv
                                ? PAPER
                                : INK.blue
                              : isUv
                                ? TINT.blueSoft
                                : INK.navy
                      }
                      fillOpacity={isPast ? 0.4 : 0.92}
                    />
                    {isChamp && (
                      <text
                        x={x + cw / 2}
                        y={cardTop + 3.2}
                        textAnchor="middle"
                        fontFamily={FONT.code}
                        fontWeight={700}
                        fontSize={2.22}
                        fill={isLimeCard ? INK.navy : isUv ? PAPER : INK.blue}
                      >
                        #1
                      </text>
                    )}
                    {isCur && isBestSoFar && !revealed && (
                      <text
                        x={x + cw / 2}
                        y={cardTop + 3.2}
                        textAnchor="middle"
                        fontFamily={FONT.code}
                        fontWeight={700}
                        fontSize={2.22}
                        fill={isLimeCard ? INK.navy : isUv ? PAPER : INK.blue}
                      >
                        ★
                      </text>
                    )}
                  </>
                )}
              </g>
            );
          })}

          {/* Movable look-then-leap cutoff hairline */}
          {cutoff > 0 && (
            <g>
              <line
                x1={cutoffLineX}
                y1={STRIP.y - 0.6}
                x2={cutoffLineX}
                y2={STRIP.y + STRIP.h + 0.8}
                stroke={isUv ? PAPER : INK.blue}
                strokeWidth={0.4}
                strokeDasharray="1.2 0.8"
              />
              <text
                x={cutoffLineX + 1.2}
                y={STRIP.y + 3.4}
                fontFamily={FONT.code}
                fontSize={2.22}
                fill={isUv ? PAPER : INK.blue}
              >
                {`r=${cutoff}`}
              </text>
            </g>
          )}
        </g>

        {/* ---- Lower Right: Exact Optimal Stopping Curve P(win | r) & 1/e peak ---- */}
        <g>
          <text x={CHART.x} y={CHART.y - 1.4} fontFamily={FONT.code} fontSize={2.22} fill={fg}>
            {`${label('CORTE', 'CUTOFF')} r=${cutoff} (${Math.round((cutoff / DECK_SIZE) * 100)}%) · P ${(exactP * 100).toFixed(1)}%`}
          </text>
          <rect
            x={CHART.x}
            y={CHART.y}
            width={CHART.w}
            height={CHART.h}
            fill={isUv ? '#101d42' : TINT.paperSoft}
            stroke={edge}
            strokeWidth={0.24}
          />

          {/* 1/e = 36.8% horizontal asymptote */}
          <line
            x1={CHART.x}
            y1={pyToY(ONE_OVER_E)}
            x2={CHART.x + CHART.w}
            y2={pyToY(ONE_OVER_E)}
            stroke={muted}
            strokeOpacity={0.65}
            strokeWidth={0.22}
            strokeDasharray="1.2 1.0"
          />
          <text x={CHART.x + CHART.w - 1.2} y={pyToY(ONE_OVER_E) - 1.0} textAnchor="end" fontFamily={FONT.code} fontSize={2.22} fill={muted}>
            1/e 36.8%
          </text>

          {/* Exact discrete curve */}
          <path d={curvePath} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.48} />

          {/* Interactive vertical cutoff cursor */}
          <line
            x1={rxToX(cutoff)}
            y1={CHART.y}
            x2={rxToX(cutoff)}
            y2={CHART.y + CHART.h}
            stroke={isUv ? PAPER : INK.blue}
            strokeWidth={0.34}
          />
          <circle
            cx={rxToX(cutoff)}
            cy={pyToY(exactP)}
            r={1.6}
            fill={!limeOnCard && cutoff === OPT_R ? INK.lime : isUv ? PAPER : INK.blue}
            stroke={INK.navy}
            strokeWidth={0.28}
          />

          {/* Empirical ×500 Monte Carlo marker */}
          {empP !== null && (
            <circle cx={rxToX(cutoff)} cy={pyToY(empP)} r={2.3} fill="none" stroke={isUv ? PAPER : INK.navy} strokeWidth={0.42} />
          )}

          {/* Clickable hit-strips across the curve to scrub cutoff r directly */}
          <rect
            x={CHART.x}
            y={CHART.y}
            width={CHART.w}
            height={CHART.h}
            fill="transparent"
            data-nodrag
            style={{ cursor: 'ew-resize' }}
            onPointerDown={(e) => {
              if (!active) return;
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              changeCutoff(Math.round(frac * (DECK_SIZE - 1)));
            }}
          />

          {/* Empirical readout under curve */}
          <text x={CHART.x} y={CHART.y + CHART.h + 4.3} fontFamily={FONT.code} fontSize={2.22} fill={muted}>
            {empP !== null
              ? `${label('SIMULACIÓN', 'SIMULATED')}: ${sim.wins}/${sim.trials} (${(empP * 100).toFixed(1)}%)`
              : isUv
                ? 'P(r) ≈ −(r/N)·ln(r/N) → 1/e'
                : label('TOCA LA CURVA O SIMULA ×500', 'CLICK CURVE OR SIMULATE ×500')}
          </text>
        </g>

        {/* ---- Lower Left: Contextual Play Hint Panel ---- */}
        <g>
          <rect x={8} y={50.5} width={57.5} height={15.5} rx={1.0} fill={isUv ? '#101d42' : TINT.paperSoft} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />
          <text x={10.8} y={55.8} fontFamily={FONT.display} fontWeight={700} fontSize={pt(7.2)} fill={fg}>
            {revealed
              ? won
                ? label('¡DIANA! ATRAPASTE AL CAMPEÓN', 'BULLSEYE! CAUGHT THE #1')
                : label('OTRA CARTA ERA MEJOR', 'A BETTER CARD WAS HIDING')
              : cursor < cutoff
                ? label(`FASE DE OBSERVAR (${cursor + 1}/${cutoff})`, `CALIBRATE PHASE (${cursor + 1}/${cutoff})`)
                : isBestSoFar
                  ? label('¡SALTA! SUPERA A TODOS LOS VISTOS', 'LEAP! BEATS EVERYONE SEEN')
                  : label('SIGUE PASANDO HASTA VER UN LÍDER', 'KEEP PASSING FOR A NEW LEADER')}
          </text>
          <text x={10.8} y={62.4} fontFamily={FONT.code} fontSize={2.22} fill={muted}>
            {revealed
              ? label('Todas las cartas abiertas arriba', 'All 20 hidden cards revealed above')
              : label('Si pasas esta carta no puedes volver', 'Once passed, you can never go back')}
          </text>
        </g>
      </svg>

      {/* Left player paddle buttons (PASS / PICK / NEW DECK) */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 8 * MM,
          top: 68.5 * MM,
          width: 57.5 * MM,
          display: 'grid',
          gridTemplateColumns: revealed ? '1fr' : '1.15fr 1.15fr 0.75fr',
          gap: 1.3 * MM,
        }}
      >
        {!revealed ? (
          <>
            <button
              type="button"
              className="hoja-printed-tab"
              onClick={onPass}
              style={{
                minHeight: 7.4 * MM,
                padding: 0,
                fontSize: pt(6.8) * MM,
                background: bg,
                color: fg,
                borderColor: edge,
              }}
            >
              {label('PASAR →', 'PASS →')}
            </button>
            <button
              type="button"
              className="hoja-printed-tab"
              onClick={onPick}
              style={{
                minHeight: 7.4 * MM,
                padding: 0,
                fontSize: pt(6.8) * MM,
                background: isUv ? INK.blue : TINT.selectedSoft,
                color: isUv ? PAPER : INK.blue,
                borderColor: isUv ? TINT.blueSoft : INK.blue,
              }}
            >
              {label('ELEGIR ✓', 'PICK ✓')}
            </button>
            <button
              type="button"
              className="hoja-printed-tab"
              aria-label={label('Nueva baraja', 'New deck')}
              onClick={startNewDeck}
              style={{
                minHeight: 7.4 * MM,
                padding: 0,
                fontSize: pt(7) * MM,
                background: bg,
                color: fg,
                borderColor: edge,
              }}
            >
              ↺
            </button>
          </>
        ) : (
          <button
            type="button"
            className="hoja-printed-tab"
            onClick={startNewDeck}
            style={{
              minHeight: 7.4 * MM,
              padding: 0,
              fontSize: pt(6.8) * MM,
              background: isUv ? INK.blue : TINT.selectedSoft,
              color: isUv ? PAPER : INK.blue,
              borderColor: isUv ? TINT.blueSoft : INK.blue,
            }}
          >
            {label('NUEVA PARTIDA ↻', 'PLAY AGAIN ↻')}
          </button>
        )}
      </div>

      {/* Right theorem simulator controls (-, r=7, +, ×500) */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 70 * MM,
          top: 81.2 * MM,
          width: 58 * MM,
          display: 'grid',
          gridTemplateColumns: '0.7fr 0.7fr 1.1fr 1.3fr',
          gap: 1.1 * MM,
        }}
      >
        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label('Reducir corte r', 'Decrease cutoff r')}
          onClick={() => active && changeCutoff(cutoff - 1)}
          style={{ minHeight: 6.2 * MM, padding: 0, fontSize: pt(6.8) * MM, color: fg, borderColor: edge, background: bg }}
        >
          −
        </button>
        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label('Subir corte r', 'Increase cutoff r')}
          onClick={() => active && changeCutoff(cutoff + 1)}
          style={{ minHeight: 6.2 * MM, padding: 0, fontSize: pt(6.8) * MM, color: fg, borderColor: edge, background: bg }}
        >
          +
        </button>
        <button
          type="button"
          className="hoja-printed-tab"
          aria-pressed={cutoff === OPT_R}
          onClick={() => active && changeCutoff(OPT_R)}
          style={{
            minHeight: 6.2 * MM,
            padding: 0,
            fontSize: 2.22 * MM,
            background: cutoff === OPT_R ? (isUv ? INK.blue : TINT.selectedSoft) : bg,
            color: isUv ? PAPER : cutoff === OPT_R ? INK.blue : fg,
            borderColor: isUv ? TINT.blueSoft : cutoff === OPT_R ? INK.blue : edge,
          }}
        >
          {`r* = ${OPT_R}`}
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
          ×500
        </button>
      </div>
    </div>
  );
}
