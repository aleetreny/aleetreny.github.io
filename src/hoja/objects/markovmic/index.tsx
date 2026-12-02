// Vintage broadcast condenser microphone (84 × 132 mm sculptural silhouette).
//
// Inspired by Alejandro's podcast «Un Poco Absurdo». Transparent outside the
// pill-shaped wire-mesh capsule, yoke arms, tapered telemetry chassis, and
// weighted circular base. Displays the live conditional probability fan
// P(next | context) as each improvised word rolls onto the teleprompter.

import '../kit/object-style.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import {
  generateQuote,
  type GeneratedQuote,
  type MarkovOrder,
  type TemperaturePreset,
} from './model';

const TEMPS: readonly TemperaturePreset[] = [0.4, 1.0, 2.2];

function wrapLines(words: readonly string[], maxChars = 25): string[] {
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const raw = i === 0 ? words[i].charAt(0).toUpperCase() + words[i].slice(1) : words[i];
    const token = i === words.length - 1 ? `${raw}.` : raw;
    if (!cur) {
      cur = token;
    } else if (cur.length + 1 + token.length <= maxChars) {
      cur += ' ' + token;
    } else {
      lines.push(cur);
      cur = token;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

export default function MarkovMic({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const meshId = `mm-mesh-${uid}`;

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [order, setOrder] = useState<MarkovOrder>(1);
  const [tempIdx, setTempIdx] = useState<number>(1); // default T = 1.0
  const [seed, setSeed] = useState<number>(202307);
  const [state, setState] = useState<{
    lang: typeof lang;
    quote: GeneratedQuote;
    shown: number;
    broadcasting: boolean;
  }>(() => {
    const initial = generateQuote(lang, 1, 1.0, 202307);
    return { lang, quote: initial, shown: initial.words.length, broadcasting: false };
  });

  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const temperature = TEMPS[tempIdx];

  const triggerBroadcast = useCallback(
    (nextLang: typeof lang, nextOrder: MarkovOrder, nextTemp: number, nextSeed: number) => {
      clearTimer();
      const fresh = generateQuote(nextLang, nextOrder, nextTemp, nextSeed);
      if (reducedMotion || !active) {
        setState({ lang: nextLang, quote: fresh, shown: fresh.words.length, broadcasting: false });
        return;
      }
      setState({ lang: nextLang, quote: fresh, shown: 1, broadcasting: true });
      let k = 1;
      timerRef.current = window.setInterval(() => {
        k += 1;
        if (k >= fresh.words.length) {
          setState({ lang: nextLang, quote: fresh, shown: fresh.words.length, broadcasting: false });
          clearTimer();
        } else {
          setState({ lang: nextLang, quote: fresh, shown: k, broadcasting: true });
        }
      }, 210);
    },
    [active, clearTimer, reducedMotion],
  );

  // Stop timer immediately whenever off-screen/inactive or unmounted
  useEffect(() => {
    if (!active) clearTimer();
    return clearTimer;
  }, [active, clearTimer]);

  // If the visitor switched the site language since the last broadcast, derive
  // the matching quote cleanly without calling setState inside an effect.
  const quote = state.lang === lang ? state.quote : generateQuote(lang, order, temperature, seed);
  const shownCount = state.lang === lang ? state.shown : quote.words.length;
  const broadcasting = active && state.lang === lang && state.broadcasting;

  const onAir = () => {
    const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
    setSeed(nextSeed);
    triggerBroadcast(lang, order, temperature, nextSeed);
  };

  const toggleOrder = () => {
    const nextOrder: MarkovOrder = order === 1 ? 2 : 1;
    const nextSeed = (seed + 7919) >>> 0;
    setOrder(nextOrder);
    setSeed(nextSeed);
    triggerBroadcast(lang, nextOrder, temperature, nextSeed);
  };

  const cycleTemp = () => {
    const nextIdx = (tempIdx + 1) % TEMPS.length;
    const nextSeed = (seed + 3571) >>> 0;
    setTempIdx(nextIdx);
    setSeed(nextSeed);
    triggerBroadcast(lang, order, TEMPS[nextIdx], nextSeed);
  };

  // While broadcasting follow each word live; once finished, showcase the richest
  // multi-branch step of the quote so the Markov probability fan is always vivid!
  const stepIndex = broadcasting
    ? Math.max(0, Math.min(quote.steps.length - 1, shownCount - 1))
    : quote.steps.reduce(
        (bestIdx, st, idx, arr) =>
          st.candidates.length > arr[bestIdx].candidates.length ||
          (st.candidates.length === arr[bestIdx].candidates.length && st.entropy > arr[bestIdx].entropy)
            ? idx
            : bestIdx,
        0,
      );
  const currentStep = quote.steps[stepIndex];
  const visibleWords = quote.words.slice(0, shownCount);
  const lines = wrapLines(visibleWords, 28);

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const edge = isUv ? TINT.blueSoft : INK.navy;
  const muted = isUv ? TINT.blueSoft : TINT.muted;

  const tempTag =
    temperature < 0.6
      ? label('FRÍO', 'COLD')
      : temperature > 1.5
        ? label('ABSURDO', 'ABSURD')
        : label('NORMAL', 'BALANCED');

  // Single-lime rule: ON AIR tally lamp glows lime while broadcasting (or in UV mode when idle)
  const lampLime = broadcasting || isUv;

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
          `Micrófono de Markov Un Poco Absurdo. Frase actual: ${quote.sentence}`,
          `Un Poco Absurdo Markov studio mic. Current line: ${quote.sentence}`,
        )}
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      >
        <defs>
          <pattern id={meshId} width="2.4" height="2.4" patternUnits="userSpaceOnUse">
            <path d="M 0,1.2 L 1.2,0 L 2.4,1.2 L 1.2,2.4 Z" fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeOpacity={isUv ? 0.55 : 0.32} strokeWidth={0.22} />
          </pattern>
        </defs>

        {/* ---- Yoke mounting arms cradling the vintage capsule ---- */}
        <path
          d="M 21,23 C 17,23 16,28 16,35 L 16,46 L 23,46 L 23,35 C 23,30 24,27 26,27"
          fill={isUv ? '#101d42' : TINT.paperSoft}
          stroke={edge}
          strokeWidth={0.32}
        />
        <path
          d="M 63,23 C 67,23 68,28 68,35 L 68,46 L 61,46 L 61,35 C 61,30 60,27 58,27"
          fill={isUv ? '#101d42' : TINT.paperSoft}
          stroke={edge}
          strokeWidth={0.32}
        />
        {/* Side knurled pivot thumb-screws */}
        <rect x={12.5} y={20.8} width={4.2} height={4.6} rx={0.9} fill={bg} stroke={edge} strokeWidth={0.28} />
        <rect x={67.3} y={20.8} width={4.2} height={4.6} rx={0.9} fill={bg} stroke={edge} strokeWidth={0.28} />

        {/* ---- Pill-shaped wire-mesh acoustic condenser capsule (top) ---- */}
        <g
          role="button"
          tabIndex={0}
          data-nodrag
          aria-label={label('Pulsar cápsula para improvisar nueva frase', 'Press mic capsule to improvise a new line')}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onAir}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onAir();
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x={25.5} y={1.5} width={33} height={38.5} rx={16.5} fill={bg} stroke={edge} strokeWidth={0.38} />
          <rect x={27.3} y={3.3} width={29.4} height={34.9} rx={14.7} fill={`url(#${meshId})`} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} />
          {/* Horizontal studio capsule band with ON AIR tally indicator */}
          <rect x={25.5} y={18.8} width={33} height={5.2} fill={isUv ? '#0d193d' : INK.navy} stroke={edge} strokeWidth={0.28} />
          <circle cx={31.2} cy={21.4} r={1.25} fill={lampLime ? INK.lime : TINT.muted} stroke={PAPER} strokeWidth={0.22} />
          <text
            x={44}
            y={22.4}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontWeight={600}
            fontSize={pt(5.8)}
            letterSpacing="0.08em"
            fill={PAPER}
          >
            ON AIR
          </text>
          {/* Capsule specular arch */}
          <path d="M 31,14 A 12,12 0 0 1 42,5.5" fill="none" stroke={PAPER} strokeOpacity={isUv ? 0.35 : 0.85} strokeWidth={0.6} strokeLinecap="round" />
        </g>

        {/* ---- Tapered Studio Telemetry Body (y = 43..113 mm) ---- */}
        <path
          d="M 11,43 H 73 L 79,49 V 107 L 72,113 H 12 L 5,107 V 49 Z"
          fill={bg}
          stroke={edge}
          strokeWidth={0.38}
        />
        <path
          d="M 12.6,45 H 71.4 L 77,50.3 V 105.7 L 70.8,111 H 13.2 L 7,105.7 V 50.3 Z"
          fill="none"
          stroke={isUv ? INK.blue : TINT.line}
          strokeWidth={0.22}
        />

        {/* Body header strip */}
        <text x={11} y={50.8} fontFamily={FONT.display} fontWeight={700} fontSize={pt(8.2)} letterSpacing="0.05em" fill={fg}>
          {label('CADENA DE MARKOV', 'MARKOV CHAIN')}
        </text>
        <text x={73} y={50.6} textAnchor="end" fontFamily={FONT.code} fontSize={pt(5.5)} fill={muted}>
          {`k=${order} · H=${currentStep ? currentStep.entropy.toFixed(1) : '0.0'}b`}
        </text>

        {/* ---- Upper Cutaway: Live Conditional Transition Fan P(next | ctx) ---- */}
        <rect
          x={9.5}
          y={53}
          width={65}
          height={25.5}
          rx={1.2}
          fill={isUv ? '#101d42' : TINT.paperSoft}
          stroke={edge}
          strokeWidth={0.25}
        />

        {currentStep && (
          <g>
            {/* Left anchor context token box */}
            <rect
              x={11.5}
              y={61.2}
              width={21.5}
              height={9.2}
              rx={0.9}
              fill={bg}
              stroke={edge}
              strokeWidth={0.28}
            />
            <text
              x={22.25}
              y={64.6}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(4.8)}
              fill={muted}
            >
              {label('ESTADO', 'STATE')}
            </text>
            <text
              x={22.25}
              y={68.9}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontWeight={700}
              fontSize={pt(6.6)}
              fill={fg}
            >
              {currentStep.context.length > 13 ? `${currentStep.context.slice(0, 12)}…` : currentStep.context}
            </text>

            {/* Right 4 probability branches */}
            {currentStep.candidates.map((cand, idx) => {
              const count = currentStep.candidates.length;
              const ySpan = 19.5;
              const cy = count === 1 ? 65.8 : 56.2 + (idx / Math.max(1, count - 1)) * ySpan;
              const picked = idx === currentStep.chosenIndex;
              const barMaxW = 8.4;
              const barW = Math.max(1.2, cand.prob * barMaxW);
              const strokeCol = picked ? (isUv ? PAPER : INK.blue) : isUv ? TINT.blueSoft : TINT.fieldLine;
              const wordText = cand.word.length > 10 ? `${cand.word.slice(0, 9)}…` : cand.word;

              return (
                <g key={`${cand.word}-${idx}`}>
                  {/* Bezier transition arc weighted by probability */}
                  <path
                    d={`M 33,65.8 C 36.8,65.8 36.8,${cy.toFixed(1)} 40.4,${cy.toFixed(1)}`}
                    fill="none"
                    stroke={strokeCol}
                    strokeWidth={picked ? 0.55 + cand.prob * 0.6 : 0.25 + cand.prob * 0.35}
                    strokeDasharray={picked ? undefined : '1 0.8'}
                  />
                  {/* Candidate word & probability bar */}
                  <text
                    x={41.2}
                    y={cy + 0.9}
                    fontFamily={FONT.text}
                    fontWeight={picked ? 700 : 400}
                    fontSize={pt(5.8)}
                    fill={picked ? (isUv ? PAPER : INK.blue) : fg}
                  >
                    {wordText}
                  </text>
                  <rect
                    x={56.2}
                    y={cy - 1.2}
                    width={barW}
                    height={2.2}
                    rx={0.4}
                    fill={picked ? INK.blue : isUv ? '#1f367a' : TINT.blueSoft}
                  />
                  <text
                    x={73.4}
                    y={cy + 0.8}
                    textAnchor="end"
                    fontFamily={FONT.code}
                    fontSize={pt(5.0)}
                    fill={picked ? fg : muted}
                  >
                    {`${Math.round(cand.prob * 100)}%`}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* ---- Middle Teleprompter Aperture: Generated Podcast Line ---- */}
        <rect
          x={9.5}
          y={80.5}
          width={65}
          height={18.8}
          rx={1.2}
          fill={bg}
          stroke={edge}
          strokeWidth={0.28}
        />
        <text x={11.8} y={84.3} fontFamily={FONT.code} fontSize={pt(5.0)} fill={isUv ? TINT.blueSoft : INK.blue}>
          «UN POCO ABSURDO» · {`${shownCount}/${quote.words.length}`}
        </text>
        {lines.map((line, i) => (
          <text
            key={i}
            x={11.8}
            y={89.4 + i * 4.4}
            fontFamily={FONT.text}
            fontWeight={500}
            fontSize={pt(7.2)}
            fill={fg}
          >
            {line}
          </text>
        ))}

        {/* ---- Desk Stand Neck & Weighted Circular Base (y = 113..131.5 mm) ---- */}
        <rect x={36.5} y={113} width={11} height={6.8} fill={isUv ? '#101d42' : TINT.paperSoft} stroke={edge} strokeWidth={0.32} />
        <line x1={39.5} y1={113.5} x2={39.5} y2={119.3} stroke={PAPER} strokeOpacity={0.6} strokeWidth={0.5} />
        <path
          d="M 19,120 H 65 L 70,127.5 C 70,130.5 67.5,131.6 64,131.6 H 20 C 16.5,131.6 14,130.5 14,127.5 Z"
          fill={isUv ? '#0f1d45' : TINT.paperSoft}
          stroke={edge}
          strokeWidth={0.38}
        />
        <line x1={18} y1={123.4} x2={66} y2={123.4} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.22} />
        <text
          x={W / 2}
          y={128.4}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          letterSpacing="0.06em"
          fill={fg}
        >
          MÁLAGA · 2023 · {tempTag}
        </text>
      </svg>

      {/* Bottom physical broadcast controls on the mic body */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 9.5 * MM,
          right: 9.5 * MM,
          top: 101.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1.25fr 0.85fr 1fr',
          gap: 1.3 * MM,
        }}
      >
        <button
          type="button"
          className="hoja-printed-tab"
          onClick={onAir}
          style={{
            minHeight: 6.8 * MM,
            padding: `0 ${1 * MM}px`,
            fontSize: pt(6.5) * MM,
            background: broadcasting ? (isUv ? INK.blue : TINT.selectedSoft) : bg,
            color: isUv ? PAPER : INK.blue,
            borderColor: isUv ? TINT.blueSoft : INK.blue,
          }}
        >
          {label('ON AIR ▸', 'ON AIR ▸')}
        </button>

        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label(`Orden de Markov k igual a ${order}`, `Markov order k equals ${order}`)}
          onClick={toggleOrder}
          style={{
            minHeight: 6.8 * MM,
            padding: `0 ${0.8 * MM}px`,
            fontSize: pt(6.5) * MM,
            background: bg,
            color: fg,
            borderColor: edge,
          }}
        >
          {`k = ${order}`}
        </button>

        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={label(`Temperatura ${temperature.toFixed(1)}, pulsa para cambiar`, `Temperature ${temperature.toFixed(1)}, press to cycle`)}
          onClick={cycleTemp}
          style={{
            minHeight: 6.8 * MM,
            padding: `0 ${0.8 * MM}px`,
            fontSize: pt(6.5) * MM,
            background: bg,
            color: fg,
            borderColor: edge,
          }}
        >
          {`T ${temperature.toFixed(1)}`}
        </button>
      </div>
    </div>
  );
}
