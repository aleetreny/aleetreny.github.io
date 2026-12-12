// Four-lane sorting algorithm chronometer (144 × 86 mm stadium stopwatch silhouette).
//
// Protruding top stopwatch crown fires the starting gun for Bubble, Insertion,
// Quicksort, and Mergesort racing on the exact same 32-bar array. Drawn
// imperatively on a DPR-aware canvas with zero per-frame React state updates;
// rAF stops immediately once all four lanes finish or `active` turns false.

import '../kit/object-style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import { ALGO_META, ARRAY_LEN, createRace, stepRace, type InputKind, type LaneState } from './model';

const BODY_TOP = 8.5;
const BODY_H = H - BODY_TOP; // 77.5 mm
const LANE_X = 28.5;
const LANE_W = 84;
const LANE_Y0 = 17;
const LANE_STEP = 13.8;
const LANE_H = 12;

const INPUTS: ReadonlyArray<{ id: InputKind; es: string; en: string }> = [
  { id: 'random', es: 'AZAR', en: 'RANDOM' },
  { id: 'nearly', es: 'CASI ORD.', en: 'NEARLY' },
  { id: 'reversed', es: 'INVERTIDO', en: 'REVERSED' },
];

export default function SortRace({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const awake = useAwake('sortrace', active);
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inputKind, setInputKind] = useState<InputKind>('random');
  const [speed, setSpeed] = useState<1 | 3>(1);
  const [running, setRunning] = useState(false);

  const seedRef = useRef(42);
  const [bootLanes] = useState(() => createRace('random', 42));
  const lanesRef = useRef<LaneState[]>(bootLanes);

  const runningRef = useRef(false);
  const speedRef = useRef<1 | 3>(1);
  const isUvRef = useRef(isUv);
  const langRef = useRef(lang);
  const rafRef = useRef<number | null>(null);
  const accRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => {
    speedRef.current = speed;
    isUvRef.current = isUv;
    langRef.current = lang;
  }, [speed, isUv, lang]);

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
  const canvasW = Math.round(W * scale);
  const canvasH = Math.round(H * scale);

  const draw = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    const uv = isUvRef.current;
    const curLang = langRef.current;
    const lanes = lanesRef.current;
    const sx = el.width / W;
    const sy = el.height / H;

    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const hasWinner = lanes.some((l) => l.rank === 1);

    for (let idx = 0; idx < lanes.length; idx++) {
      const lane = lanes[idx];
      const meta = ALGO_META[idx];
      const ly = LANE_Y0 + idx * LANE_STEP;

      // Track lane trough
      ctx.fillStyle = uv ? '#101d42' : TINT.paperSoft;
      ctx.fillRect(LANE_X, ly, LANE_W, LANE_H);
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.24;
      ctx.strokeRect(LANE_X, ly, LANE_W, LANE_H);
      // Physical start gate, alternating lane markings, and finish flag.
      ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.fillRect(LANE_X + .75, ly + 1, .7, LANE_H - 2);
      for (let cell = 0; cell < 12; cell++) {
        ctx.globalAlpha = .4;
        ctx.fillRect(LANE_X + 4 + cell * 6.55, ly + 2.1, 3.15, .3);
      }
      ctx.globalAlpha = 1;
      for (let square = 0; square < 6; square++) {
        ctx.fillRect(LANE_X + LANE_W - 1.4 - (square % 2) * .72, ly + 1.2 + square * 1.62, .72, .8);
      }

      // Left lane nameplate (algorithm + Big-O)
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = uv ? PAPER : INK.navy;
      ctx.font = `700 3.5px ${FONT.display}`;
      ctx.fillText(curLang === 'es' ? meta.es : meta.en, LANE_X - 2.2, ly + 5.6);
      ctx.fillStyle = uv ? TINT.blueSoft : TINT.muted;
      ctx.font = `3.2px ${FONT.code}`;
      ctx.fillText(meta.bigO, LANE_X - 2.2, ly + 9.8);

      // Draw 32 bars inside lane
      const padX = 3;
      const innerW = LANE_W - padX * 2;
      const barSlot = innerW / ARRAY_LEN;
      const barW = Math.max(0.9, barSlot * 0.72);
      const maxH = LANE_H - 4.55;

      for (let i = 0; i < lane.values.length; i++) {
        const val = lane.values[i];
        const bh = (val / ARRAY_LEN) * maxH;
        const bx = LANE_X + padX + i * barSlot + (barSlot - barW) * 0.5;
        const by = ly + LANE_H - 0.8 - bh;

        const isActive = !lane.done && (i === lane.activeA || i === lane.activeB);
        if (isActive) {
          ctx.fillStyle = uv ? PAPER : INK.blue;
        } else if (lane.done) {
          ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
        } else {
          ctx.fillStyle = uv ? INK.blue : INK.navy;
          ctx.globalAlpha = 0.78;
        }
        ctx.fillRect(bx, by, barW, bh);
        if (isActive) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.moveTo(bx - .35, ly + .85);
          ctx.lineTo(bx + barW + .35, ly + .85);
          ctx.lineTo(bx + barW * .5, ly + 2.95);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Subtle UV scanline overlay showing theoretical sorted diagonal
      if (uv) {
        ctx.strokeStyle = TINT.blueSoft;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 0.22;
        ctx.setLineDash([1.1, 1.1]);
        ctx.beginPath();
        ctx.moveTo(LANE_X + padX, ly + LANE_H - 1.0);
        ctx.lineTo(LANE_X + LANE_W - padX, ly + 1.2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Right telemetry column: comparison counter & finish podium badge
      const rx = LANE_X + LANE_W + 2.8;
      const badgeX = rx + 11.5;
      const badgeW = 9.5;
      const badgeH = 7.4;
      const badgeY = ly + (LANE_H - badgeH) / 2;

      ctx.textAlign = 'left';
      ctx.font = `3.35px ${FONT.code}`;
      ctx.fillStyle = uv ? PAPER : INK.navy;
      ctx.fillText(String(lane.comparisons).padStart(3, '0'), rx, ly + 5.8);
      ctx.font = `3.2px ${FONT.code}`;
      ctx.fillStyle = uv ? TINT.blueSoft : TINT.muted;
      ctx.fillText('cmp', rx, ly + 9.9);

      if (lane.rank !== null) {
        const isFirst = lane.rank === 1;
        // Single lime highlight rule: ONLY the 1st-place finisher badge is lime!
        ctx.fillStyle = isFirst ? INK.lime : uv ? INK.blue : TINT.paperSoft;
        ctx.strokeStyle = isFirst ? INK.navy : uv ? TINT.blueSoft : INK.navy;
        ctx.lineWidth = 0.26;
        ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
        ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);

        ctx.fillStyle = isFirst ? INK.navy : uv ? PAPER : INK.navy;
        ctx.font = `700 3.05px ${FONT.code}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const suffix = curLang === 'es' ? 'º' : lane.rank === 1 ? 'st' : lane.rank === 2 ? 'nd' : lane.rank === 3 ? 'rd' : 'th';
        ctx.fillText(`${lane.rank}${suffix}`, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.15);
      } else {
        // Checkered finish slot waiting
        ctx.strokeStyle = uv ? INK.blue : TINT.fieldLine;
        ctx.lineWidth = 0.22;
        ctx.setLineDash([0.8, 0.8]);
        ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
        ctx.setLineDash([]);
      }
    }

    // Running status LED next to top title (only lime if running AND no 1st-place winner badge yet)
    const ledLit = runningRef.current && !hasWinner;
    ctx.beginPath();
    ctx.arc(17.2, 12.2, 1.15, 0, Math.PI * 2);
    ctx.fillStyle = ledLit ? INK.lime : uv ? INK.blue : PAPER;
    ctx.fill();
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.24;
    ctx.stroke();

    canvasPainted(el);
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAmbientFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const kickRaf = useCallback(() => {
    if (!awake || reducedMotion || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      if (!runningRef.current) {
        rafRef.current = null;
        return;
      }
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      // 46 ops/sec at 1x, 135 ops/sec at 3x: crisp visible comparisons, full race in ~3-11s
      const rate = speedRef.current === 3 ? 135 : 46;
      accRef.current += dt * rate;
      const steps = Math.floor(accRef.current);
      if (steps > 0) {
        accRef.current -= steps;
        const stillRunning = stepRace(lanesRef.current, steps);
        draw();
        if (!stillRunning) {
          runningRef.current = false;
          setRunning(false);
          rafRef.current = null;
          return;
        }
      }
      rafRef.current = requestAmbientFrame(tick);
    };
    rafRef.current = requestAmbientFrame(tick);
  }, [awake, draw, reducedMotion]);

  const startLoop = useCallback(() => {
    if (!active || reducedMotion) return;
    runningRef.current = true;
    setRunning(true);
    kickRaf();
  }, [active, kickRaf, reducedMotion]);

  useEffect(() => {
    draw();
    let mounted = true;
    void document.fonts?.ready.then(() => {
      if (mounted) draw();
    });
    return () => {
      mounted = false;
    };
  }, [draw, canvasW, canvasH, isUv, lang]);

  useEffect(() => {
    if (!active) {
      stopLoop();
      return;
    }
    const onVis = () => {
      if (document.hidden) stopLoop();
      else if (runningRef.current && !reducedMotion) kickRaf();
    };
    document.addEventListener('visibilitychange', onVis);
    if (runningRef.current && !reducedMotion) kickRaf();
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      stopLoop();
    };
  }, [active, kickRaf, reducedMotion, stopLoop]);

  const resetTrack = useCallback(
    (kind: InputKind, autoRun: boolean) => {
      stopLoop();
      seedRef.current = (seedRef.current * 1664525 + 1013904223) >>> 0;
      lanesRef.current = createRace(kind, seedRef.current);
      accRef.current = 0;
      if (autoRun && !reducedMotion) {
        draw();
        startLoop();
      } else {
        runningRef.current = false;
        setRunning(false);
        draw();
      }
    },
    [draw, reducedMotion, startLoop, stopLoop],
  );

  const onCrownPress = useCallback(() => {
    if (!active) return;
    if (reducedMotion) {
      const allDone = lanesRef.current.every((l) => l.done);
      if (allDone) {
        resetTrack(inputKind, false);
        stepRace(lanesRef.current, 55 * speedRef.current);
        draw();
      } else {
        stepRace(lanesRef.current, 55 * speedRef.current);
        draw();
      }
      return;
    }
    if (runningRef.current) {
      runningRef.current = false;
      setRunning(false);
      stopLoop();
      draw();
      return;
    }
    if (lanesRef.current.every((l) => l.done)) {
      resetTrack(inputKind, true);
      return;
    }
    startLoop();
  }, [active, draw, inputKind, reducedMotion, resetTrack, startLoop, stopLoop]);

  const selectInput = (kind: InputKind) => {
    setInputKind(kind);
    resetTrack(kind, false);
  };

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const edge = isUv ? TINT.blueSoft : INK.navy;

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        userSelect: 'none',
      }}
    >
      {/* Stadium stopwatch silhouette with protruding top start crown & reset pusher */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        {/* Neck stem under main crown */}
        <rect x={67} y={5.2} width={10} height={4.2} fill={isUv ? '#0f1d45' : TINT.paperSoft} stroke={edge} strokeWidth={0.28} />
        {/* Side reset pusher stem */}
        <rect x={95.5} y={6.0} width={7} height={3.5} fill={isUv ? '#0f1d45' : TINT.paperSoft} stroke={edge} strokeWidth={0.28} />

        {/* Main stadium chronometer body (transparent outside rounded ends) */}
        <rect
          x={0.25}
          y={BODY_TOP}
          width={W - 0.5}
          height={BODY_H - 0.25}
          rx={16}
          fill={bg}
          stroke={edge}
          strokeWidth={0.35}
        />
        <rect
          x={2.2}
          y={BODY_TOP + 2.0}
          width={W - 4.4}
          height={BODY_H - 4.2}
          rx={14.2}
          fill="none"
          stroke={isUv ? INK.blue : TINT.line}
          strokeWidth={0.22}
        />

        {/* Engraved header */}
        <text
          x={20.5}
          y={14.1}
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={pt(8.8)}
          letterSpacing="0.06em"
          fill={fg}
        >
          {label('PISTA DE ORDENACIÓN', 'SORTING RACE')}
        </text>
        <text
          x={W - 15}
          y={14.1}
          textAnchor="end"
          fontFamily={FONT.code}
          fontSize={3.15}
          fill={isUv ? TINT.blueSoft : TINT.muted}
        >
          N = {ARRAY_LEN} · {label('comparaciones', 'comparisons')}
        </text>

        {/* Knurled crown graphic (overlay button sits right on top) */}
        <rect
          x={57}
          y={0.25}
          width={30}
          height={5.8}
          rx={1.5}
          fill={running ? (isUv ? INK.blue : TINT.selectedSoft) : bg}
          stroke={edge}
          strokeWidth={0.32}
        />
        {[60, 63, 81, 84].map((kx) => (
          <line key={kx} x1={kx} y1={1.1} x2={kx} y2={5.1} stroke={edge} strokeWidth={0.2} strokeOpacity={0.55} />
        ))}
        <text
          x={72}
          y={4.55}
          textAnchor="middle"
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={3.2}
          letterSpacing="0.06em"
          fill={fg}
        >
          {reducedMotion
            ? label('PASO ▸', 'STEP ▸')
            : running
              ? label('PAUSA ❚❚', 'PAUSE ❚❚')
              : label('SALIDA ▸', 'START ▸')}
        </text>

        {/* Secondary reset pusher */}
        <rect x={92} y={2.4} width={14} height={4.6} rx={1.1} fill={isUv ? '#101d42' : TINT.paperSoft} stroke={edge} strokeWidth={0.28} />
        <text x={99} y={5.95} textAnchor="middle" fontFamily={FONT.code} fontSize={3.15} fill={fg}>
          ↺
        </text>
      </svg>

      {/* DPR-aware live 4-lane race canvas */}
      <canvas
        ref={canvasRef}
        width={canvasW}
        height={canvasH}
        data-exhibit-canvas-font={(3.05 * canvasW) / W}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          pointerEvents: 'none',
          display: 'block',
        }}
      />

      {/* Interactive hit target over top stopwatch crown */}
      <button
        type="button"
        data-nodrag
        aria-pressed={reducedMotion ? undefined : running}
        aria-label={label(
          running ? 'Pausar carrera de algoritmos' : 'Iniciar carrera de algoritmos',
          running ? 'Pause sorting race' : 'Start sorting race',
        )}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onCrownPress}
        style={{
          position: 'absolute',
          left: 56 * MM,
          top: 0,
          width: 32 * MM,
          height: 8 * MM,
          padding: 0,
          border: 0,
          background: 'transparent',
          cursor: 'pointer',
        }}
      />

      {/* Interactive hit target over top reset pusher */}
      <button
        type="button"
        data-nodrag
        aria-label={label('Reiniciar y mezclar barras', 'Reset and shuffle bars')}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => resetTrack(inputKind, false)}
        style={{
          position: 'absolute',
          left: 91 * MM,
          top: 1.5 * MM,
          width: 16 * MM,
          height: 7 * MM,
          padding: 0,
          border: 0,
          background: 'transparent',
          cursor: 'pointer',
        }}
      />

      {/* Bottom distribution & speed switches inside stadium rim */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 16 * MM,
          right: 16 * MM,
          bottom: 4.4 * MM,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5 * MM,
        }}
      >
        <div style={{ display: 'flex', gap: 1.2 * MM }} role="group" aria-label={label('Orden inicial', 'Input order')}>
          {INPUTS.map((item) => {
            const on = inputKind === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="hoja-printed-tab"
                aria-pressed={on}
                onClick={() => selectInput(item.id)}
                style={{
                  minHeight: 6.2 * MM,
                  padding: `0 ${2.1 * MM}px`,
                  fontSize: 3.15 * MM,
                  background: on ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
                  color: isUv ? PAPER : on ? INK.blue : INK.navy,
                  borderColor: isUv ? TINT.blueSoft : on ? INK.blue : INK.navy,
                }}
              >
                {lang === 'es' ? item.es : item.en}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="hoja-printed-tab"
          aria-label={reducedMotion ? label(`Tamaño de paso ${55 * speed}`, `Batch size ${55 * speed}`)
            : label(`Velocidad ${speed}x, pulsa para cambiar`, `Speed ${speed}x, press to toggle`)}
          onClick={() => setSpeed((s) => (s === 1 ? 3 : 1))}
          style={{
            minHeight: 6.2 * MM,
            padding: `0 ${2 * MM}px`,
            fontSize: 3.15 * MM,
            color: fg,
            borderColor: edge,
          }}
        >
          {reducedMotion ? `+${55 * speed}` : `${speed}×`}
        </button>
      </div>
    </div>
  );
}
