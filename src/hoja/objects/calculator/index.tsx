// Pocket calculator — 70 × 120 mm in three spot inks.
//
// Features true algebraic precedence, exact seven-segment LCD with toggleable
// lime backlight, four-cell solar panel, tactile spring-travel keycaps, full
// keyboard support, and a subtle base-13 discovery for 6 × 9.

import '../passport/object-style.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { SevenSegment } from './SevenSegment';
import {
  clearButtonMode,
  createCalculatorState,
  displayText,
  pressCalcKey,
  toggleBase13,
  type CalcKey,
  type CalcOp,
  type CalcState,
} from './engine';

const W = 70;
const H = 120;

type KeySpec = {
  id: string;
  key: CalcKey;
  label?: string;
  col: number;
  row: number;
  span?: number;
  tone: 'digit' | 'fn' | 'op' | 'eq';
};

const KEY_SPECS: readonly KeySpec[] = [
  { id: 'clear', key: 'C', col: 0, row: 0, tone: 'fn' },
  { id: 'sign', key: '±', col: 1, row: 0, tone: 'fn' },
  { id: 'pct', key: '%', col: 2, row: 0, tone: 'fn' },
  { id: 'div', key: '÷', col: 3, row: 0, tone: 'op' },

  { id: '7', key: '7', col: 0, row: 1, tone: 'digit' },
  { id: '8', key: '8', col: 1, row: 1, tone: 'digit' },
  { id: '9', key: '9', col: 2, row: 1, tone: 'digit' },
  { id: 'mul', key: '×', col: 3, row: 1, tone: 'op' },

  { id: '4', key: '4', col: 0, row: 2, tone: 'digit' },
  { id: '5', key: '5', col: 1, row: 2, tone: 'digit' },
  { id: '6', key: '6', col: 2, row: 2, tone: 'digit' },
  { id: 'sub', key: '−', col: 3, row: 2, tone: 'op' },

  { id: '1', key: '1', col: 0, row: 3, tone: 'digit' },
  { id: '2', key: '2', col: 1, row: 3, tone: 'digit' },
  { id: '3', key: '3', col: 2, row: 3, tone: 'digit' },
  { id: 'add', key: '+', col: 3, row: 3, tone: 'op' },

  { id: '0', key: '0', col: 0, row: 4, span: 2, tone: 'digit' },
  { id: 'dot', key: '.', col: 2, row: 4, tone: 'digit' },
  { id: 'eq', key: '=', col: 3, row: 4, tone: 'eq' },
];

const PAD_X = 7.5;
const PAD_Y = 46.5;
const COL_PITCH = 14.2;
const ROW_PITCH = 13.4;
const KEY_W = 12.2;
const KEY_H = 11.2;

type SpringItem = { x: number; v: number; target: number };

const KEY_TO_ID: Record<string, string> = {
  '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
  '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '.': 'dot', ',': 'dot',
  '+': 'add', '-': 'sub', '*': 'mul', x: 'mul', X: 'mul', '/': 'div',
  '=': 'eq', Enter: 'eq', '%': 'pct',
  Escape: 'clear', c: 'clear', C: 'clear', n: 'sign',
};

export default function Calculator({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const solarHatchId = `calc-solar-${uid}`;

  const [calc, setCalc] = useState<CalcState>(() => createCalculatorState());
  const subscribeLight = useCallback((change: () => void) => table.on('light', change), [table]);
  const uv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';
  const [backlight, setBacklight] = useState(true);
  const [travel, setTravel] = useState<Record<string, number>>({});
  const [switchPos, setSwitchPos] = useState(1);

  const springsRef = useRef<Record<string, SpringItem>>({});
  const switchSpringRef = useRef<SpringItem>({ x: 1, v: 0, target: 1 });
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const lastAnswerCountRef = useRef(0);

  // Emit custom event whenever the visitor hits 42 (6×7 or base-13 6×9)
  useEffect(() => {
    if (calc.answer42Count > lastAnswerCountRef.current) {
      lastAnswerCountRef.current = calc.answer42Count;
      table.emit({ type: 'custom', name: 'answer-42', detail: { base13: calc.base13 } });
    }
  }, [calc.answer42Count, calc.base13, table]);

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

      let anyMoving = false;
      const nextTravel: Record<string, number> = {};
      const stiffness = 560;
      const damping = 34;

      for (const [id, sp] of Object.entries(springsRef.current)) {
        const d = sp.target - sp.x;
        let x = sp.x;
        let v = sp.v;
        if (Math.abs(d) > 0.002 || Math.abs(v) > 0.005) {
          const a = stiffness * d - damping * v;
          v += a * dt;
          x = Math.max(0, Math.min(1.15, x + v * dt));
          if (Math.abs(sp.target - x) < 0.002 && Math.abs(v) < 0.01) {
            x = sp.target;
            v = 0;
          } else {
            anyMoving = true;
          }
          springsRef.current[id] = { x, v, target: sp.target };
        }
        if (x > 0.002) nextTravel[id] = x;
        else if (sp.target === 0) delete springsRef.current[id];
      }

      // Backlight slide switch spring
      const sw = switchSpringRef.current;
      const swD = sw.target - sw.x;
      if (Math.abs(swD) > 0.002 || Math.abs(sw.v) > 0.005) {
        const a = 420 * swD - 30 * sw.v;
        let v = sw.v + a * dt;
        let x = Math.max(0, Math.min(1, sw.x + v * dt));
        if (Math.abs(sw.target - x) < 0.002 && Math.abs(v) < 0.01) {
          x = sw.target;
          v = 0;
        } else {
          anyMoving = true;
        }
        switchSpringRef.current = { x, v, target: sw.target };
        setSwitchPos(x);
      }

      setTravel(nextTravel);

      if (anyMoving) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, stopLoop]);

  useEffect(() => {
    const lightMoving = Math.abs(switchSpringRef.current.target - switchSpringRef.current.x) > 0.002;
    if (active && !reducedMotion && (lightMoving || Object.keys(springsRef.current).length)) ensureLoop();
    return stopLoop;
  }, [active, ensureLoop, reducedMotion, stopLoop]);

  const setKeyTarget = useCallback(
    (id: string, target: number) => {
      if (reducedMotion) {
        setTravel((prev) => {
          const next = { ...prev };
          if (target > 0) next[id] = target;
          else delete next[id];
          return next;
        });
        return;
      }
      const prev = springsRef.current[id] ?? { x: 0, v: 0, target };
      springsRef.current[id] = {
        x: prev.x,
        v: target > 0 ? Math.max(prev.v, 8) : prev.v,
        target,
      };
      ensureLoop();
    },
    [ensureLoop, reducedMotion],
  );

  const pulseKey = useCallback(
    (id: string) => {
      setKeyTarget(id, 1);
      window.setTimeout(() => setKeyTarget(id, 0), 110);
    },
    [setKeyTarget],
  );

  const triggerKey = useCallback((key: CalcKey) => {
    setCalc((prev) => pressCalcKey(prev, key));
  }, []);

  const toggleLight = useCallback(() => {
    setBacklight((prev) => {
      const next = !prev;
      const target = next ? 1 : 0;
      if (reducedMotion) {
        switchSpringRef.current = { x: target, v: 0, target };
        setSwitchPos(target);
      } else {
        switchSpringRef.current.target = target;
        ensureLoop();
      }
      return next;
    });
  }, [ensureLoop, reducedMotion]);

  const handleToggleBase13 = useCallback(() => {
    setCalc((prev) => toggleBase13(prev));
  }, []);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleToggleBase13();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        triggerKey('BS');
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        toggleLight();
        return;
      }
      const id = KEY_TO_ID[e.key];
      if (!id) return;
      e.preventDefault();
      if (e.key === 'Escape') {
        triggerKey('AC');
        pulseKey('clear');
        return;
      }
      const spec = KEY_SPECS.find((s) => s.id === id);
      if (spec) {
        triggerKey(spec.key);
        pulseKey(id);
      }
    },
    [handleToggleBase13, pulseKey, toggleLight, triggerKey],
  );

  const shown = displayText(calc);
  const clearMode = clearButtonMode(calc);
  const activeOp: CalcOp | null = calc.ops.length > 0 ? calc.ops[calc.ops.length - 1] : null;

  return (
    <div
      role="application"
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={
        lang === 'es'
          ? `Calculadora de bolsillo TR-42. Pantalla: ${shown}. Usa las teclas numéricas y operadores. L cambia la luz y B cambia la base.`
          : `Pocket calculator TR-42. Display: ${shown}. Use number keys and operators. L toggles the light and B changes base.`
      }
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        borderRadius: 3.6 * MM,
        boxShadow: TABLE_SHADOW,
        userSelect: 'none',
      }}
    >
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ display: 'block' }}
      >
        <defs>
          {/* Photovoltaic cell fine grid hatch */}
          <pattern id={solarHatchId} width="1.1" height="1.1" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="1.1" stroke={INK.blue} strokeWidth={0.25} strokeOpacity="0.55" />
            <line x1="0" y1="0" x2="1.1" y2="0" stroke={INK.blue} strokeWidth={0.25} strokeOpacity="0.35" />
          </pattern>
        </defs>

        {/* Outer matte white Braun chassis */}
        <rect
          x={0.125}
          y={0.125}
          width={W - 0.25}
          height={H - 0.25}
          rx={3.6}
          fill={PAPER}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        {/* Top-left subtle chamfer highlight & bottom-right step line */}
        <rect
          x={1.2}
          y={1.2}
          width={W - 2.4}
          height={H - 2.4}
          rx={2.8}
          fill="none"
          stroke={TINT.line}
          strokeWidth={0.25}
        />

        {/* Top header strip: model stamp, backlight toggle, 4-cell solar panel */}
        <g>
          {/* Model plate TR-42 (clicking quietly toggles base 13) */}
          <g onClick={handleToggleBase13} data-exhibit-target="TR·42" style={{ cursor: 'pointer' }}>
            <rect x={5} y={3.6} width={20} height={12} fill="transparent" />
            <text
              x={6.2}
              y={10.2}
              fontFamily={FONT.display}
              fontWeight={700}
              fontSize={pt(9)}
              letterSpacing="0.06em"
              fill={INK.navy}
            >
              TR·42
            </text>
            <text
              x={6.2}
              y={13.5}
              fontFamily={FONT.code}
              fontSize={pt(7.5)}
              fill={calc.base13 ? INK.blue : TINT.muted}
            >
              {calc.base13 ? 'BASE 13' : lang === 'es' ? 'PRECISIÓN' : 'PRECISION'}
            </text>
          </g>

          {/* Backlight slide switch */}
          <g
            role="switch"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              event.stopPropagation();
              toggleLight();
            }}
            aria-checked={backlight}
            aria-label={lang === 'es' ? 'Luz de pantalla lima' : 'Lime LCD backlight'}
            onClick={toggleLight}
            style={{ cursor: 'pointer' }}
          >
            <text
              x={34.5}
              y={7.4}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(7.5)}
              fill={TINT.muted}
            >
              {uv ? 'UV' : lang === 'es' ? 'LUZ' : 'EL'}
            </text>
            <rect
              x={29.2}
              y={8.4}
              width={10.6}
              height={4.8}
              rx={2.4}
              fill={backlight ? TINT.blueSoft : TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            {/* Sliding knurled actuator thumb */}
            <g transform={`translate(${(29.8 + switchPos * 5.0).toFixed(2)} 9.0)`}>
              <rect x={0} y={0} width={4.4} height={3.6} rx={1.8} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
              <line x1={1.6} y1={0.9} x2={1.6} y2={2.7} stroke={INK.navy} strokeWidth={0.25} />
              <line x1={2.8} y1={0.9} x2={2.8} y2={2.7} stroke={INK.navy} strokeWidth={0.25} />
            </g>
          </g>

          {/* 4-cell solar panel under glass */}
          <g>
            <rect
              x={44.5}
              y={6.2}
              width={19.5}
              height={7.4}
              rx={1.0}
              fill={INK.navy}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            {[0, 1, 2, 3].map((i) => (
              <rect
                key={i}
                x={45.4 + i * 4.55}
                y={7.0}
                width={4.1}
                height={5.8}
                rx={0.25}
                fill={`url(#${solarHatchId})`}
                stroke={TINT.blueSoft}
                strokeOpacity={0.55}
                strokeWidth={0.25}
              />
            ))}
            {/* Solar glass hairline reflection */}
            <line
              x1={46.0}
              y1={12.9}
              x2={51.5}
              y2={6.9}
              stroke={PAPER}
              strokeOpacity={0.55}
              strokeWidth={0.35}
            />
          </g>
        </g>

        {/* Exact Seven-Segment LCD window (x=6..64, y=18..40 → 58 × 22 mm) */}
        <SevenSegment
          x={6}
          y={18}
          w={58}
          h={22}
          value={shown}
          tape={calc.tape}
          activeOp={activeOp}
          backlight={backlight}
          base13={calc.base13}
          hintBase13={calc.hintBase13}
          onToggleBase13={handleToggleBase13}
        />

        {/* Recessed keypad bed */}
        <rect
          x={4.8}
          y={43.6}
          width={W - 9.6}
          height={71.6}
          rx={2.2}
          fill={TINT.paperSoft}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        <line x1={6.4} y1={44.2} x2={W - 6.4} y2={44.2} stroke={TINT.line} strokeWidth={0.3} />

        {/* Tactile Braun keycaps with physical spring travel */}
        {KEY_SPECS.map((spec) => {
          const kx = PAD_X + spec.col * COL_PITCH;
          const ky = PAD_Y + spec.row * ROW_PITCH;
          const kw = spec.span ? KEY_W * spec.span + (COL_PITCH - KEY_W) * (spec.span - 1) : KEY_W;
          const kh = KEY_H;
          const press = travel[spec.id] ?? 0;
          const dx = press * 0.42;
          const dy = press * 0.56;
          const shadowDx = (1 - press * 0.85) * 0.52;
          const shadowDy = (1 - press * 0.85) * 0.68;

          const isPendingOp = spec.tone === 'op' && activeOp === spec.key && calc.fresh && !calc.justEvaluated;
          const displayLabel = spec.id === 'clear' ? clearMode : spec.key;

          const capFill =
            spec.tone === 'eq'
              ? INK.blue
              : isPendingOp
                ? (backlight ? TINT.blueSoft : INK.lime)
                : spec.tone === 'op'
                  ? INK.navy
                  : spec.tone === 'fn'
                    ? TINT.selectedSoft
                    : PAPER;

          const textFill =
            spec.tone === 'eq' || (spec.tone === 'op' && !isPendingOp)
              ? PAPER
              : INK.navy;

          return (
            <g key={spec.id}>
              {/* Machined recessed key well */}
              <rect
                x={kx - 0.35}
                y={ky - 0.35}
                width={kw + 0.7}
                height={kh + 0.7}
                rx={2.2}
                fill={TINT.line}
                stroke={TINT.fieldLine}
                strokeWidth={0.25}
              />
              {/* Physical cast shadow under raised keycap */}
              <rect
                x={kx + shadowDx}
                y={ky + shadowDy}
                width={kw}
                height={kh}
                rx={1.9}
                fill={INK.navy}
                fillOpacity={0.22 * (1 - press * 0.75)}
              />
              {/* Moving keycap */}
              <g
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  event.stopPropagation();
                  triggerKey(spec.id === 'clear' ? clearMode : spec.key);
                  pulseKey(spec.id);
                }}
                aria-label={spec.id === 'clear' ? clearMode : spec.key}
                transform={`translate(${dx.toFixed(2)} ${dy.toFixed(2)})`}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  setKeyTarget(spec.id, 1);
                  triggerKey(spec.id === 'clear' ? clearMode : spec.key);
                }}
                onPointerUp={() => setKeyTarget(spec.id, 0)}
                onPointerCancel={() => setKeyTarget(spec.id, 0)}
                onPointerLeave={() => setKeyTarget(spec.id, 0)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={kx}
                  y={ky}
                  width={kw}
                  height={kh}
                  rx={1.9}
                  fill={capFill}
                  stroke={INK.navy}
                  strokeWidth={0.25}
                />
                {/* Crisp top-left specular bevel highlight on raised keycap */}
                <path
                  d={`M${kx + 1.8} ${ky + 0.65} H${kx + kw - 1.8}`}
                  stroke={spec.tone === 'digit' || spec.tone === 'fn' ? PAPER : TINT.blueSoft}
                  strokeOpacity={spec.tone === 'op' && !isPendingOp ? 0.35 : 0.7}
                  strokeWidth={0.3}
                  strokeLinecap="round"
                />
                {/* Signature Braun micro-dot accent on C/AC */}
                {spec.id === 'clear' && (
                  <circle cx={kx + 2.1} cy={ky + 2.1} r={0.55} fill={INK.blue} />
                )}
                {/* Crisp geometric SVG operator glyphs for Braun precision */}
                {spec.tone === 'op' || spec.tone === 'eq' ? (
                  <g
                    transform={`translate(${(kx + kw / 2).toFixed(2)} ${(ky + kh / 2).toFixed(2)})`}
                    stroke={textFill}
                    strokeWidth={0.62}
                    strokeLinecap="round"
                    pointerEvents="none"
                  >
                    {spec.key === '+' && (
                      <>
                        <line x1={-2.1} y1={0} x2={2.1} y2={0} />
                        <line x1={0} y1={-2.1} x2={0} y2={2.1} />
                      </>
                    )}
                    {spec.key === '−' && <line x1={-2.1} y1={0} x2={2.1} y2={0} />}
                    {spec.key === '×' && (
                      <>
                        <line x1={-1.65} y1={-1.65} x2={1.65} y2={1.65} />
                        <line x1={1.65} y1={-1.65} x2={-1.65} y2={1.65} />
                      </>
                    )}
                    {spec.key === '÷' && (
                      <>
                        <line x1={-2.1} y1={0} x2={2.1} y2={0} />
                        <circle cx={0} cy={-1.65} r={0.42} fill={textFill} stroke="none" />
                        <circle cx={0} cy={1.65} r={0.42} fill={textFill} stroke="none" />
                      </>
                    )}
                    {spec.key === '=' && (
                      <>
                        <line x1={-2.1} y1={-0.95} x2={2.1} y2={-0.95} />
                        <line x1={-2.1} y1={0.95} x2={2.1} y2={0.95} />
                      </>
                    )}
                  </g>
                ) : (
                  <text
                    x={kx + kw / 2}
                    y={ky + kh / 2 + 1.55}
                    textAnchor="middle"
                    fontFamily={spec.tone === 'fn' && displayLabel.length > 1 ? FONT.code : FONT.display}
                    fontWeight={600}
                    fontSize={spec.tone === 'fn' && displayLabel.length > 1 ? pt(8.2) : pt(12)}
                    fill={textFill}
                    pointerEvents="none"
                  >
                    {displayLabel}
                  </text>
                )}
              </g>
            </g>
          );
        })}

        {/* Micro footer imprint on lower bevel */}
        <text
          x={W / 2}
          y={H - 1.7}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(7.5)}
          fill={TINT.muted}
          letterSpacing="0.14em"
        >
          70 × 120 MM · DIN
        </text>
      </svg>
    </div>
  );
}
