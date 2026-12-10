// Teardrop Padel racket aerodynamics & glass-wall spin simulator (82 × 136 mm).
//
// Transparent outside the unmistakable perforated padel racket head, open
// triangular throat bridge, and wrapped overgrip handle. Inside the racket face
// sits a live 20 m padel court running real Magnus-lift + tangential spin-bounce
// physics comparing zero-spin (dashed) against real slice/topspin trajectories.

import '../kit/object-style.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import {
  COURT_LEN,
  FENCE_H,
  GLASS_H,
  NET_H,
  NET_X,
  SHOTS,
  clampSpinRpm,
  simulateShot,
  type ShotId,
  type SimulationResult,
} from './model';

const CX = W / 2; // 41
// Side-view court viewport nestled inside the teardrop racket face
const COURT = { x: 11.5, y: 21.5, w: 59, h: 34.0 };
const MAX_X_M = COURT_LEN + 1.6; // room past x=20m to show Por 3 clearing the 3 m glass!
const MAX_Y_M = 5.4;

function mToPx(xm: number, ym: number): { x: number; y: number } {
  return {
    x: COURT.x + 1.6 + (xm / MAX_X_M) * (COURT.w - 3.2),
    y: COURT.y + COURT.h - 2.2 - (ym / MAX_Y_M) * (COURT.h - 4.2),
  };
}

// Teardrop padel racket outer contour (transparent outside, open triangular bridge cut via evenodd!)
const RACKET_OUTER =
  'M 41,1.6 C 65,1.6 80.5,16.5 80.5,41 C 80.5,64 68.5,82.5 52.5,93.5 L 47.4,102 V 129.5 C 47.4,131.6 45.6,133 41,133 C 36.4,133 34.6,131.6 34.6,129.5 V 102 L 29.5,93.5 C 13.5,82.5 1.5,64 1.5,41 C 1.5,16.5 17,1.6 41,1.6 Z';
// Open triangular padel throat cutout (table shows right through!)
const THROAT_CUTOUT = 'M 33.8,89.2 H 48.2 L 41,99.4 Z';
const RACKET_BODY = `${RACKET_OUTER} ${THROAT_CUTOUT}`;

// Decorative authentic padel face drilling pattern clear of court and buttons
const DRILL_HOLES: ReadonlyArray<[number, number]> = [
  [21, 10.5], [27, 8.2], [33.5, 6.8], [41, 6.4], [48.5, 6.8], [55, 8.2], [61, 10.5],
  [14.5, 15.8], [67.5, 15.8],
  [22.5, 82.0], [29.5, 84.5], [52.5, 84.5], [59.5, 82.0],
];

function sampleAtTime(sim: SimulationResult, t: number) {
  const s = sim.samples;
  if (s.length === 0) return { x: 0, y: 0, omega: 0 };
  if (t <= 0) return s[0];
  if (t >= sim.duration) return s[s.length - 1];
  for (let i = 1; i < s.length; i++) {
    if (s[i].t >= t) {
      const a = s[i - 1];
      const b = s[i];
      const f = (t - a.t) / Math.max(1e-6, b.t - a.t);
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        omega: a.omega + (b.omega - a.omega) * f,
      };
    }
  }
  return s[s.length - 1];
}

export default function PadelSpin({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shotId, setShotId] = useState<ShotId>('por3');
  const [spinRpm, setSpinRpm] = useState<number>(3400);

  const preset = useMemo(() => SHOTS.find((s) => s.id === shotId) ?? SHOTS[0], [shotId]);
  const sim = useMemo(() => simulateShot(preset, spinRpm), [preset, spinRpm]);
  const zeroSpinSim = useMemo(() => simulateShot(preset, 0), [preset]);

  const progressTRef = useRef<number>(sim.duration);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const simRef = useRef(sim);
  const zeroRef = useRef(zeroSpinSim);
  const isUvRef = useRef(isUv);
  const langRef = useRef(lang);

  useEffect(() => {
    simRef.current = sim;
    zeroRef.current = zeroSpinSim;
    isUvRef.current = isUv;
    langRef.current = lang;
  }, [isUv, lang, sim, zeroSpinSim]);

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
    const curSim = simRef.current;
    const curZero = zeroRef.current;
    const curT = Math.min(curSim.duration, progressTRef.current);

    const sx = el.width / W;
    const sy = el.height / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.rect(COURT.x, COURT.y, COURT.w, COURT.h);
    ctx.clip();

    // 1. Court backdrop
    ctx.fillStyle = uv ? '#0f1d45' : TINT.paperSoft;
    ctx.fillRect(COURT.x, COURT.y, COURT.w, COURT.h);

    // Subtle elevation grid every 1 m
    ctx.strokeStyle = uv ? INK.blue : TINT.line;
    ctx.globalAlpha = uv ? 0.4 : 0.9;
    ctx.lineWidth = 0.18;
    for (let m = 1; m <= 4; m++) {
      const p = mToPx(0, m);
      ctx.beginPath();
      ctx.moveTo(COURT.x, p.y);
      ctx.lineTo(COURT.x + COURT.w, p.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 2. Floor, central net (x=10 m, h=0.88 m), and back 3 m glass + 1 m fence (x=20 m)
    const floorL = mToPx(0, 0);
    const floorR = mToPx(COURT_LEN, 0);
    const netBot = mToPx(NET_X, 0);
    const netTop = mToPx(NET_X, NET_H);
    const glassTop = mToPx(COURT_LEN, GLASS_H);
    const fenceTop = mToPx(COURT_LEN, FENCE_H);

    // Court floor line
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(floorL.x, floorL.y);
    ctx.lineTo(floorR.x, floorR.y);
    ctx.stroke();

    // Central net post & mesh
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(netBot.x, netBot.y);
    ctx.lineTo(netTop.x, netTop.y);
    ctx.stroke();

    // 3 m tempered glass back wall (bold double pane) + 1 m upper fence (dashed)
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.blue;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(floorR.x, floorR.y);
    ctx.lineTo(glassTop.x, glassTop.y);
    ctx.stroke();

    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.muted;
    ctx.lineWidth = 0.32;
    ctx.setLineDash([0.8, 0.7]);
    ctx.beginPath();
    ctx.moveTo(glassTop.x, glassTop.y);
    ctx.lineTo(fenceTop.x, fenceTop.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3 m height tick label
    ctx.fillStyle = uv ? TINT.blueSoft : TINT.muted;
    ctx.font = `3.05px ${FONT.code}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('3m', glassTop.x - 1.2, glassTop.y + 0.5);

    // 3. Zero-spin comparison ghost arc (dashed navy/muted)
    if (curZero.samples.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < curZero.samples.length; i++) {
        const pt2 = mToPx(curZero.samples[i].x, curZero.samples[i].y);
        if (i === 0) ctx.moveTo(pt2.x, pt2.y);
        else ctx.lineTo(pt2.x, pt2.y);
      }
      ctx.strokeStyle = uv ? TINT.blueSoft : TINT.muted;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 0.34;
      ctx.setLineDash([1.1, 1.0]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // 4. Live spin trajectory drawn up to curT
    if (curSim.samples.length > 1) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < curSim.samples.length; i++) {
        const s = curSim.samples[i];
        if (s.t > curT) break;
        const pt2 = mToPx(s.x, s.y);
        if (!started) {
          ctx.moveTo(pt2.x, pt2.y);
          started = true;
        } else {
          ctx.lineTo(pt2.x, pt2.y);
        }
      }
      const head = sampleAtTime(curSim, curT);
      const headPx = mToPx(head.x, head.y);
      if (started) ctx.lineTo(headPx.x, headPx.y);
      ctx.strokeStyle = uv ? PAPER : INK.blue;
      ctx.lineWidth = 0.72;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Floor bounce ring
      if (curSim.firstBounceX !== null) {
        const b = mToPx(curSim.firstBounceX, 0);
        ctx.beginPath();
        ctx.arc(b.x, b.y, 1.1, 0, Math.PI * 2);
        ctx.fillStyle = uv ? PAPER : INK.navy;
        ctx.fill();
      }

      // UV mode: Magnus force arrow perpendicular to flight mid-air
      if (uv && curSim.samples.length > 6) {
        const mid = curSim.samples[Math.floor(curSim.samples.length * 0.25)];
        const mp = mToPx(mid.x, mid.y);
        const dir = Math.sign(mid.omega); // + backspin lifts UP (-y on canvas), - topspin dives DOWN
        if (dir !== 0) {
          const arrowLen = Math.min(5.5, Math.abs(mid.omega) * 0.015);
          ctx.strokeStyle = TINT.blueSoft;
          ctx.lineWidth = 0.35;
          ctx.beginPath();
          ctx.moveTo(mp.x, mp.y);
          ctx.lineTo(mp.x, mp.y - dir * arrowLen);
          ctx.stroke();
        }
      }

      // Optic-lime padel ball (the SINGLE lime element!) with spin rotation notch
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, 1.85, 0, Math.PI * 2);
      ctx.fillStyle = INK.lime;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.34;
      ctx.stroke();

      // Tiny spin seam angle showing ball rotation
      const spinAngle = -head.omega * curT * 0.15;
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, 1.25, spinAngle, spinAngle + Math.PI * 0.7);
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.24;
      ctx.stroke();
    }

    ctx.restore();

    // Crisp court frame
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.28;
    ctx.strokeRect(COURT.x, COURT.y, COURT.w, COURT.h);

    canvasPainted(el);
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const launchAnimation = useCallback(
    (targetSim: SimulationResult) => {
      stopLoop();
      if (reducedMotion || !active) {
        progressTRef.current = targetSim.duration;
        draw();
        return;
      }
      progressTRef.current = 0;
      draw();
      const tick = (ts: number) => {
        const prev = lastTsRef.current ?? ts;
        lastTsRef.current = ts;
        const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
        // Slight slow-motion (0.82x) so Magnus curve and glass bounce read vividly
        progressTRef.current += dt * 0.82;
        if (progressTRef.current >= simRef.current.duration) {
          progressTRef.current = simRef.current.duration;
          draw();
          rafRef.current = null;
          lastTsRef.current = null;
          return;
        }
        draw();
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [active, draw, reducedMotion, stopLoop],
  );

  useEffect(() => {
    draw();
  }, [draw, canvasW, canvasH, isUv, lang, sim]);

  useEffect(() => {
    if (!active) stopLoop();
    return stopLoop;
  }, [active, stopLoop]);

  const pickShot = (id: ShotId) => {
    const next = SHOTS.find((s) => s.id === id) ?? SHOTS[0];
    setShotId(id);
    setSpinRpm(next.spinRpm);
    const nextSim = simulateShot(next, next.spinRpm);
    const nextZero = simulateShot(next, 0);
    simRef.current = nextSim;
    zeroRef.current = nextZero;
    launchAnimation(nextSim);
  };

  const onSpinChange = (rpm: number) => {
    const clamped = clampSpinRpm(rpm);
    setSpinRpm(clamped);
    const nextSim = simulateShot(preset, clamped);
    simRef.current = nextSim;
    progressTRef.current = nextSim.duration;
    stopLoop();
    draw();
  };

  const replayHit = () => {
    if (!active) return;
    if (reducedMotion) {
      const next = progressTRef.current + sim.duration / 4;
      progressTRef.current = next > sim.duration + 1e-6 ? 0 : Math.min(sim.duration, next);
      draw();
    } else {
      launchAnimation(sim);
    }
  };

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const edge = isUv ? TINT.blueSoft : INK.navy;
  const muted = isUv ? TINT.blueSoft : TINT.muted;

  const outcomeLabel =
    sim.outcome === 'por3'
      ? label('¡POR 3! SALE DEL CRISTAL', 'OUT BY 3! CLEARS GLASS')
      : sim.outcome === 'net'
        ? label('RED · BAJA EL LIFTADO', 'NET · LOWER TOPSPIN')
        : sim.outcome === 'glass_dead'
          ? label(`MUERE EN CRISTAL (${(sim.peakAfterGlassY ?? 0).toFixed(1)} m)`, `DIES OFF GLASS (${(sim.peakAfterGlassY ?? 0).toFixed(1)} m)`)
          : sim.outcome === 'glass_high'
            ? label(`REBOTE ALTO (${(sim.peakAfterGlassY ?? 0).toFixed(1)} m)`, `HIGH REBOUND (${(sim.peakAfterGlassY ?? 0).toFixed(1)} m)`)
            : label('BOTE PROFUNDO EN PISTA', 'DEEP COURT BOUNCE');

  const spinTag =
    spinRpm > 300
      ? label('LIFTADO', 'TOPSPIN')
      : spinRpm < -300
        ? label('CORTADO', 'SLICE')
        : label('PLANO', 'FLAT');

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
      {/* Teardrop padel racket body with hollow throat cutout (transparent outside) */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        role="img"
        aria-label={label(
          `Pala de pádel, golpe ${preset.es} con ${spinRpm} rpm. Resultado: ${outcomeLabel}.`,
          `Padel spin racket, ${preset.en} shot at ${spinRpm} rpm. Result: ${outcomeLabel}.`,
        )}
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      >
        {/* Racket outer silhouette + hollow throat bridge */}
        <path d={RACKET_BODY} fillRule="evenodd" fill={bg} stroke={edge} strokeWidth={0.42} />

        {/* Inner carbon rim frame outline */}
        <path
          d="M 41,3.9 C 63,3.9 78,18 78,41 C 78,62.5 66.8,79.8 51.4,90.4 L 30.6,90.4 C 15.2,79.8 4,62.5 4,41 C 4,18 19,3.9 41,3.9 Z"
          fill="none"
          stroke={isUv ? INK.blue : TINT.line}
          strokeWidth={0.25}
        />

        {/* Authentic drilled padel face holes around the perimeter */}
        {DRILL_HOLES.map(([hx, hy], idx) => (
          <circle
            key={idx}
            cx={hx}
            cy={hy}
            r={1.15}
            fill={isUv ? '#0a122e' : TINT.paperSoft}
            stroke={edge}
            strokeWidth={0.22}
          />
        ))}

        {/* Top header inside the racket crown */}
        <text x={CX} y={14.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={700} fontSize={3.05} letterSpacing="0.06em" fill={fg}>
          {label('PALA Y EFECTO', 'PADEL SPIN')}
        </text>
        <text x={CX} y={19.4} textAnchor="middle" fontFamily={FONT.code} fontSize={3.05} fill={isUv ? TINT.blueSoft : INK.blue}>
          {outcomeLabel}
        </text>

        {/* Spin readout above slider */}
        <text x={13.5} y={59.5} fontFamily={FONT.code} fontSize={3.05} fill={muted}>
          {`${spinTag} · ${spinRpm > 0 ? '+' : ''}${spinRpm}\u2009rpm`}
        </text>
        <text x={68.5} y={59.5} textAnchor="end" fontFamily={FONT.code} fontSize={3.05} fill={muted}>
          {`${Math.round(preset.speed * 3.6)}\u2009km/h`}
        </text>

        {/* Ribbed wrapped overgrip grooves on handle (y = 102..130) */}
        <g
          role="button"
          tabIndex={0}
          data-nodrag
          aria-label={reducedMotion ? label('Avanzar la bola un paso', 'Step the ball forward')
            : label('Pulsar el puño para repetir el golpe', 'Press grip to replay the shot')}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={replayHit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              replayHit();
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x={34.8} y={102} width={12.4} height={28.5} rx={1.2} fill={isUv ? '#101d42' : INK.navy} stroke={edge} strokeWidth={0.3} />
          {[106, 111, 116, 121, 126].map((gy) => (
            <line key={gy} x1={35.1} y1={gy} x2={46.9} y2={gy - 2.6} stroke={isUv ? TINT.blueSoft : PAPER} strokeOpacity={0.28} strokeWidth={0.3} />
          ))}
          {/* Engraved vertical HIT label on grip */}
          <text
            x={CX}
            y={116.5}
            textAnchor="middle"
            transform={`rotate(-90 ${CX} 116.5)`}
            fontFamily={FONT.display}
            fontWeight={700}
            fontSize={3.05}
            letterSpacing="0.12em"
            fill={PAPER}
          >
            {reducedMotion ? label('PASO ▸', 'STEP ▸') : label('GOLPEAR ▸', 'HIT ▸')}
          </text>
          {/* Wrist safety cord loop under butt cap */}
          <path d="M 38.5,132.8 C 38.5,135.5 43.5,135.5 43.5,132.8" fill="none" stroke={edge} strokeWidth={0.45} />
        </g>
      </svg>

      {/* DPR-aware live court & Magnus trajectory canvas */}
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

      {/* Click court directly to replay shot */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        onClick={replayHit}
        style={{
          position: 'absolute',
          left: COURT.x * MM,
          top: COURT.y * MM,
          width: COURT.w * MM,
          height: COURT.h * MM,
          cursor: 'pointer',
        }}
      />

      {/* Continuous spin slider nestled inside lower racket face */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 13 * MM,
          right: 13 * MM,
          top: 60.8 * MM,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <input
          type="range"
          min={-3600}
          max={3600}
          step={100}
          value={spinRpm}
          aria-label={label('Efecto de giro en rpm (negativo cortado, positivo liftado)', 'Ball spin in rpm (negative slice, positive topspin)')}
          onChange={(e) => onSpinChange(Number(e.target.value))}
          style={{
            width: '100%',
            margin: 0,
            minHeight: 6.5 * MM,
            accentColor: INK.blue,
            cursor: 'ew-resize',
          }}
        />
      </div>

      {/* Four signature padel shot tabs */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        role="group"
        aria-label={label('Golpes de pádel', 'Padel shots')}
        style={{
          position: 'absolute',
          left: 16.5 * MM,
          right: 16.5 * MM,
          top: 66.8 * MM,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 1.2 * MM,
        }}
      >
        {SHOTS.map((s) => {
          const on = s.id === shotId;
          return (
            <button
              key={s.id}
              type="button"
              className="hoja-printed-tab"
              aria-pressed={on}
              onClick={() => pickShot(s.id)}
              style={{
                minHeight: 6.5 * MM,
                padding: 0,
                fontSize: 3.05 * MM,
                background: on ? (isUv ? INK.blue : TINT.selectedSoft) : bg,
                color: isUv ? PAPER : on ? INK.blue : fg,
                borderColor: isUv ? TINT.blueSoft : on ? INK.blue : edge,
              }}
            >
              {lang === 'es' ? s.es : s.en}
            </button>
          );
        })}
      </div>
    </div>
  );
}
