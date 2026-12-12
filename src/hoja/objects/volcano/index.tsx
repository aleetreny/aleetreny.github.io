// Stratovolcano geological cross-section cutaway (128 × 104 mm).
// Transparent sky above the cone; stratified edifice & bedrock chamber below.
//
// Silica wt% (48% basalt -> 72% rhyolite) governs magma viscosity, gas bubble
// trapping, dome swelling, and eruption style (effusive lava rivers vs explosive
// Plinian ash plume). UV mode reveals thermal magma isotherms.

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  SILICA_MAX,
  SILICA_MIN,
  bubbleRiseSpeed,
  criticalOverpressureMpa,
  eruptionStyle,
  estimatedVei,
  flankElevationY,
  log10Viscosity,
  magmaTempC,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const W = meta.size.w; // 128 mm
const H = meta.size.h; // 104 mm
const VENT_X = 64;
const VENT_Y = 31.8;

type Bubble = { x: number; y: number; r: number; speed: number };
type Ejecta = { x: number; y: number; vx: number; vy: number; r: number; life: number; maxLife: number; kind: 'ash' | 'bomb' };
type LavaFlow = { side: -1 | 1; x: number; speed: number; alpha: number };

function buildEdificePath(): string {
  const pts: string[] = [];
  for (let x = 6; x <= 122; x += 2) {
    pts.push(`${x === 6 ? 'M' : 'L'}${x.toFixed(1)},${flankElevationY(x).toFixed(2)}`);
  }
  pts.push('L 122,85 L 6,85 Z');
  return pts.join(' ');
}

function buildStrataPath(offsetY: number): string {
  const pts: string[] = [];
  for (let x = 6; x <= 122; x += 3) {
    const surfaceY = flankElevationY(x);
    const y = Math.min(84.5, surfaceY + offsetY * (0.45 + 0.55 * (1 - Math.abs(x - 64) / 60)));
    pts.push(`${x === 6 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

function makeInitialBubbles(): Bubble[] {
  const list: Bubble[] = [];
  for (let i = 0; i < 24; i += 1) {
    const inChamber = i < 12;
    list.push({
      x: VENT_X + (inChamber ? (Math.sin(i * 4.3) * 14) : (Math.sin(i * 7.1) * 2.2)),
      y: inChamber ? 73 + (i % 6) * 1.8 : 38 + ((i - 12) / 12) * 34,
      r: 0.55 + (i % 4) * 0.28,
      speed: 0.75 + (i % 5) * 0.14,
    });
  }
  return list;
}

export default function VolcanoCutaway({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const awake = useAwake('volcano', active);
  const hatchId = `volc-h-${useId().replace(/:/g, '')}`;
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readoutRef = useRef<HTMLOutputElement | null>(null);
  const veiRef = useRef<SVGTextElement | null>(null);

  const [silica, setSilica] = useState(66);
  const [erupting, setErupting] = useState(false);

  const stateRef = useRef({
    silica: 66,
    pressureRatio: 0.52, // 0..1.25; >= 1 triggers eruption!
    erupting: false,
    eruptTimer: 0,
    shockR: 0,
    tremorPhase: 0,
    rng: 1337,
    bubbles: makeInitialBubbles(),
    ejecta: [] as Ejecta[],
    lava: [] as LavaFlow[],
  });

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const edificeD = useMemo(() => buildEdificePath(), []);
  const strata1 = useMemo(() => buildStrataPath(8), []);
  const strata2 = useMemo(() => buildStrataPath(17), []);
  const strata3 = useMemo(() => buildStrataPath(26), []);

  const rand = () => {
    const s = stateRef.current;
    s.rng = (s.rng * 1664525 + 1013904223) >>> 0;
    return s.rng / 4294967296;
  };

  const syncReadout = useCallback(() => {
    const s = stateRef.current;
    if (readoutRef.current) {
      const pCrit = criticalOverpressureMpa(s.silica);
      const pMpa = Math.round(pCrit * s.pressureRatio);
      const etaExp = log10Viscosity(s.silica).toFixed(1);
      const temp = magmaTempC(s.silica);
      const text = `SiO₂ ${s.silica}% · 10^${etaExp}\u2009Pa·s · ${pMpa}\u2009MPa · ${temp}°C`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }
    if (veiRef.current) {
      const veiText = String(estimatedVei(s.silica, s.pressureRatio));
      if (veiRef.current.textContent !== veiText) veiRef.current.textContent = veiText;
    }
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(24, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const s = stateRef.current;
    const style = eruptionStyle(s.silica);
    const swell = Math.min(2.4, s.pressureRatio * 2.1);

    // 1. Subterranean magma chamber, main conduit & parasitic dyke
    ctx.save();
    // Thermal aura rings under UV mode
    if (isUv) {
      for (const dr of [6.5, 3.6]) {
        ctx.beginPath();
        ctx.ellipse(VENT_X, 77.5, 22 + swell + dr, 6.2 + swell * 0.4 + dr * 0.65, 0, 0, Math.PI * 2);
        ctx.strokeStyle = dr > 5 ? INK.blue : TINT.blueSoft;
        ctx.lineWidth = 0.25;
        ctx.setLineDash([1.1, 0.9]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Main magma body (chamber + vertical pipe + parasitic right dyke)
    const magmaLevelY = s.erupting ? VENT_Y + 0.5 : Math.max(VENT_Y + 1.2, 54 - s.pressureRatio * 22);
    ctx.fillStyle = isUv ? INK.lime : INK.blue;
    ctx.strokeStyle = isUv ? PAPER : INK.navy;
    ctx.lineWidth = 0.28;

    // Chamber ellipse
    ctx.beginPath();
    ctx.ellipse(VENT_X, 77.5, 21.5 + swell, 6.1 + swell * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vertical conduit filled up to magmaLevelY
    const pipeW = 3.6 + s.pressureRatio * 1.1;
    ctx.beginPath();
    ctx.moveTo(VENT_X - pipeW * 1.25, 73);
    ctx.lineTo(VENT_X - pipeW * 0.85, magmaLevelY);
    ctx.lineTo(VENT_X + pipeW * 0.85, magmaLevelY);
    ctx.lineTo(VENT_X + pipeW * 1.25, 73);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Parasitic dyke off-shoot into right flank hornito
    ctx.beginPath();
    ctx.moveTo(VENT_X + 2.6, 62);
    ctx.lineTo(88, 49.5);
    ctx.lineTo(89.6, 51.2);
    ctx.lineTo(VENT_X + 3.2, 65.5);
    ctx.closePath();
    ctx.fill();

    // Hot molten inner core (single lime accent in daytime, white-hot in UV!)
    ctx.fillStyle = isUv ? PAPER : INK.lime;
    ctx.beginPath();
    ctx.ellipse(VENT_X, 77.8, 12.5 + swell * 0.6, 3.1 + swell * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(VENT_X - 1.4, 75);
    ctx.lineTo(VENT_X - 0.9, Math.max(VENT_Y + 2, magmaLevelY + 2));
    ctx.lineTo(VENT_X + 0.9, Math.max(VENT_Y + 2, magmaLevelY + 2));
    ctx.lineTo(VENT_X + 1.4, 75);
    ctx.closePath();
    ctx.fill();

    // Viscous rhyolite lava plug/dome capping the vent when silica >= 60% & not ruptured
    if (s.silica >= 60 && !s.erupting) {
      ctx.fillStyle = isUv ? TINT.blueSoft : INK.navy;
      ctx.beginPath();
      ctx.ellipse(VENT_X, VENT_Y + 0.8, 5.2, 2.2 + s.pressureRatio * 1.4, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }

    // Rising exsolved volatile gas bubbles (H2O / CO2 / SO2)
    ctx.strokeStyle = isUv ? INK.navy : PAPER;
    ctx.fillStyle = isUv ? INK.blue : PAPER;
    ctx.lineWidth = 0.22;
    for (let i = 0; i < s.bubbles.length; i += 1) {
      const b = s.bubbles[i];
      if (b.y < magmaLevelY + 0.8) continue;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (0.8 + s.pressureRatio * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Effusive lava rivers running down the stratovolcano flanks
    for (let i = 0; i < s.lava.length; i += 1) {
      const f = s.lava[i];
      const x1 = f.x;
      const x2 = f.x + f.side * 5.2;
      const y1 = flankElevationY(x1) - 0.4;
      const y2 = flankElevationY(x2) - 0.4;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.alpha));
      ctx.strokeStyle = isUv ? INK.lime : INK.blue;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Shock ring on Plinian blast onset
    if (s.shockR > 0.5 && s.shockR < 38) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - s.shockR / 38) * 0.7;
      ctx.strokeStyle = isUv ? INK.lime : INK.navy;
      ctx.lineWidth = 0.38;
      ctx.setLineDash([1.4, 1.0]);
      ctx.beginPath();
      ctx.arc(VENT_X, VENT_Y, s.shockR, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Eruptive Plinian ash column & ballistic volcanic bombs in transparent sky!
    for (let i = 0; i < s.ejecta.length; i += 1) {
      const e = s.ejecta[i];
      const frac = Math.max(0, 1 - e.life / e.maxLife);
      ctx.save();
      ctx.globalAlpha = frac * (e.kind === 'ash' ? 0.82 : 0.95);
      if (e.kind === 'ash') {
        ctx.fillStyle = isUv ? (style === 'plinian' ? INK.blue : TINT.blueSoft) : (e.r > 3.2 ? TINT.paperSoft : TINT.blueSoft);
        ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
        ctx.lineWidth = 0.25;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Ballistic incandescent lava bomb
        ctx.fillStyle = isUv ? INK.lime : INK.navy;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Miniature harmonic tremor waveform on top-left bedrock corner (x = 9..34, y = 70..81)
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.26;
    ctx.beginPath();
    const amp = s.erupting ? 3.2 : 0.35 + s.pressureRatio * 1.65;
    for (let i = 0; i <= 26; i += 1) {
      const txPos = 9.5 + i * 0.92;
      const env = Math.sin((i / 26) * Math.PI);
      const yOff = Math.sin(i * 1.9 + s.tremorPhase) * Math.cos(i * 0.7 - s.tremorPhase * 0.6) * amp * env;
      if (i === 0) ctx.moveTo(txPos, 76 + yOff);
      else ctx.lineTo(txPos, 76 + yOff);
    }
    ctx.stroke();

    ctx.restore();
    canvasPainted(canvas);
  }, [isUv, pxPerMm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAmbientFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const triggerEruption = useCallback(() => {
    const s = stateRef.current;
    s.erupting = true;
    s.eruptTimer = 4.6;
    s.pressureRatio = 1.05;
    s.shockR = eruptionStyle(s.silica) === 'plinian' ? 1.5 : 0;
    setErupting(true);
    if (reducedMotion) {
      // Static textbook eruption snapshot for reduced motion
      const style = eruptionStyle(s.silica);
      s.ejecta = [];
      s.lava = [];
      if (style === 'effusive') {
        for (let i = 0; i < 8; i += 1) {
          s.lava.push({ side: i % 2 === 0 ? -1 : 1, x: VENT_X + (i % 2 === 0 ? -1 : 1) * (8 + i * 4.5), speed: 0, alpha: 0.95 - i * 0.08 });
        }
        for (let i = 0; i < 10; i += 1) {
          s.ejecta.push({ x: VENT_X + (i - 4.5) * 2.2, y: VENT_Y - 5 - (i % 4) * 3.5, vx: 0, vy: 0, r: 0.9, life: 0.2, maxLife: 1, kind: 'bomb' });
        }
      } else {
        for (let i = 0; i < 16; i += 1) {
          const h = i / 15;
          const spread = h > 0.72 ? (h - 0.7) * 58 : 4 + h * 9;
          s.ejecta.push({
            x: VENT_X + Math.sin(i * 2.3) * spread,
            y: VENT_Y - 2 - h * 24,
            vx: 0,
            vy: 0,
            r: 2.2 + h * 3.8,
            life: 0.25,
            maxLife: 1,
            kind: 'ash',
          });
        }
      }
      syncReadout();
      draw();
    }
  }, [draw, reducedMotion, syncReadout]);

  const ensureLoop = useCallback(() => {
    if (!awake || reducedMotion || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      const s = stateRef.current;
      const style = eruptionStyle(s.silica);
      const rise = bubbleRiseSpeed(s.silica);

      s.tremorPhase += dt * (s.erupting ? 26 : 9 + s.pressureRatio * 10);

      // Move bubbles inside chamber & conduit
      const magmaLevelY = s.erupting ? VENT_Y + 0.5 : Math.max(VENT_Y + 1.2, 54 - s.pressureRatio * 22);
      for (let i = 0; i < s.bubbles.length; i += 1) {
        const b = s.bubbles[i];
        b.y -= dt * (3.5 + 16 * rise) * b.speed;
        if (b.y < magmaLevelY + 1) {
          b.y = 75 + rand() * 5.5;
          b.x = VENT_X + (rand() - 0.5) * 6;
        } else if (b.y < 71) {
          b.x += (VENT_X - b.x) * dt * 2.5 + Math.sin(s.tremorPhase + i) * dt * 1.4;
        }
      }

      if (s.erupting) {
        s.eruptTimer -= dt;
        s.pressureRatio = Math.max(0.18, s.pressureRatio - dt * 0.2);
        if (s.shockR > 0) s.shockR += dt * 42;

        // Spawn style-specific eruptive output (bounded pools!)
        if (style === 'effusive') {
          if (s.lava.length < 28 && rand() < dt * 9) {
            const side: -1 | 1 = rand() < 0.5 ? -1 : 1;
            s.lava.push({ side, x: VENT_X + side * 6.5, speed: 12 + rand() * 7, alpha: 1 });
          }
          if (s.ejecta.length < 48 && rand() < dt * 24) {
            s.ejecta.push({
              x: VENT_X + (rand() - 0.5) * 5,
              y: VENT_Y,
              vx: (rand() - 0.5) * 18,
              vy: -(18 + rand() * 14),
              r: 0.65 + rand() * 0.55,
              life: 0,
              maxLife: 0.9 + rand() * 0.5,
              kind: 'bomb',
            });
          }
        } else if (style === 'strombolian') {
          if (s.lava.length < 12 && rand() < dt * 3.5) {
            const side: -1 | 1 = rand() < 0.5 ? -1 : 1;
            s.lava.push({ side, x: VENT_X + side * 6.5, speed: 7 + rand() * 4, alpha: 0.95 });
          }
          if (s.ejecta.length < 56 && rand() < dt * 26) {
            const isAsh = rand() < 0.55;
            s.ejecta.push({
              x: VENT_X + (rand() - 0.5) * 6,
              y: VENT_Y,
              vx: (rand() - 0.5) * (isAsh ? 14 : 32),
              vy: isAsh ? -(16 + rand() * 12) : -(24 + rand() * 16),
              r: isAsh ? 2.1 + rand() * 1.4 : 0.75 + rand() * 0.5,
              life: 0,
              maxLife: isAsh ? 1.5 + rand() * 0.6 : 1.1 + rand() * 0.5,
              kind: isAsh ? 'ash' : 'bomb',
            });
          }
        } else {
          // Plinian towering ash umbrella + pyroclastic surges!
          if (s.ejecta.length < 68 && rand() < dt * 36) {
            const isAsh = rand() < 0.78;
            s.ejecta.push({
              x: VENT_X + (rand() - 0.5) * 6,
              y: VENT_Y,
              vx: (rand() - 0.5) * (isAsh ? 11 : 44),
              vy: isAsh ? -(24 + rand() * 14) : -(28 + rand() * 18),
              r: isAsh ? 2.6 + rand() * 1.6 : 0.8 + rand() * 0.6,
              life: 0,
              maxLife: isAsh ? 1.9 + rand() * 0.7 : 1.3 + rand() * 0.4,
              kind: isAsh ? 'ash' : 'bomb',
            });
          }
        }

        if (s.eruptTimer <= 0) {
          s.erupting = false;
          s.shockR = 0;
          setErupting(false);
        }
      }

      // Advance lava flows down slopes
      for (let i = s.lava.length - 1; i >= 0; i -= 1) {
        const f = s.lava[i];
        f.x += f.side * f.speed * dt;
        f.alpha -= dt * 0.28;
        if (f.alpha <= 0.02 || f.x < 10 || f.x > 118) s.lava.splice(i, 1);
      }

      // Advance ash plumes (buoyant spreading umbrella) & ballistic bombs (gravity)
      for (let i = s.ejecta.length - 1; i >= 0; i -= 1) {
        const e = s.ejecta[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          s.ejecta.splice(i, 1);
          continue;
        }
        if (e.kind === 'ash') {
          if (e.y < 11) {
            // Stratospheric umbrella spread!
            e.vy *= 0.86;
            e.vx += (e.x >= VENT_X ? 1 : -1) * dt * 26;
          }
          e.x += e.vx * dt;
          e.y = Math.max(4.5, e.y + e.vy * dt);
          e.r = Math.min(7.2, e.r + dt * 2.4);
        } else {
          e.vy += 42 * dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.y > flankElevationY(Math.max(6, Math.min(122, e.x)))) {
            s.ejecta.splice(i, 1);
          }
        }
      }

      syncReadout();
      draw();

      const keepRunning = awake && (s.erupting || s.ejecta.length > 0 || s.lava.length > 0 || pxPerMm >= 1.2);
      if (keepRunning) {
        rafRef.current = requestAmbientFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAmbientFrame(tick);
  }, [awake, draw, pxPerMm, reducedMotion, stopLoop, syncReadout]);

  useEffect(() => {
    stateRef.current.silica = silica;
    syncReadout();
    draw();
    if (!awake || reducedMotion) {
      stopLoop();
      return;
    }
    if (pxPerMm >= 1.2 || stateRef.current.erupting) {
      ensureLoop();
    } else {
      stopLoop();
    }
    return stopLoop;
  }, [awake, draw, ensureLoop, isUv, pxPerMm, reducedMotion, silica, stopLoop, syncReadout]);

  const pumpMagma = useCallback(() => {
    if (!active) return;
    const s = stateRef.current;
    s.pressureRatio = Math.min(1.25, s.pressureRatio + 0.28);
    if (s.pressureRatio >= 1.0) {
      triggerEruption();
    }
    syncReadout();
    draw();
    ensureLoop();
  }, [active, draw, ensureLoop, syncReadout, triggerEruption]);

  const calm = useCallback(() => {
    const s = stateRef.current;
    s.erupting = false;
    s.eruptTimer = 0;
    s.pressureRatio = 0.35;
    s.shockR = 0;
    s.ejecta = [];
    s.lava = [];
    setErupting(false);
    syncReadout();
    draw();
  }, [draw, syncReadout]);

  const style = eruptionStyle(silica);
  const styleName =
    style === 'effusive'
      ? tx({ es: 'HAWAIANA · EFUSIVA', en: 'HAWAIIAN · EFFUSIVE' }, lang)
      : style === 'strombolian'
        ? tx({ es: 'ESTROMBOLIANA', en: 'STROMBOLIAN' }, lang)
        : tx({ es: 'PLINIANA · EXPLOSIVA', en: 'PLINIAN · EXPLOSIVE' }, lang);

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        background: 'transparent',
        userSelect: 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Geological stratovolcano cutaway silhouette & bedrock strata */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={hatchId} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
            <line x1="0" y1="0" x2="0" y2="3.2" stroke={isUv ? TINT.blueSoft : TINT.fieldLine} strokeWidth={0.22} />
          </pattern>
        </defs>

        {/* Volcanic cone & subterranean crust cutaway body */}
        <path d={edificeD} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.32} />
        <path d={edificeD} fill={`url(#${hatchId})`} opacity={isUv ? 0.32 : 0.55} />

        {/* Layered ash/lava strata dipping along edifice slopes */}
        <path d={strata1} fill="none" stroke={isUv ? INK.blue : TINT.muted} strokeWidth={0.24} opacity={0.7} />
        <path d={strata2} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} strokeDasharray="1.8 1.2" opacity={0.6} />
        <path d={strata3} fill="none" stroke={isUv ? INK.blue : TINT.muted} strokeWidth={0.24} opacity={0.7} />

        {/* Horizontal crust bedrock boundary at y = 66 mm */}
        <line x1={6} y1={66} x2={122} y2={66} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.28} />

        {/* Miniature tremor gauge frame on lower-left bedrock */}
        <rect x={9} y={70.5} width={26} height={11} fill={isUv ? '#0b1838' : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} />
        <text x={10.5} y={73.2} fontFamily={FONT.code} fontSize={2.32} fill={isUv ? TINT.blueSoft : TINT.muted}>
          TREMOR
        </text>

        {/* VEI badge etched on right bedrock */}
        <rect x={95} y={70.5} width={24} height={11} fill={isUv ? '#0b1838' : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} />
        <text x={107} y={74.2} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(6.5)} fill={isUv ? TINT.blueSoft : TINT.muted}>
          VEI
        </text>
        <text ref={veiRef} x={107} y={79.6} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={pt(11)} fill={isUv ? PAPER : INK.navy}>
          {estimatedVei(silica, 0.52)}
        </text>

        {/* Specimen control plinth (y = 85..103.8 mm) */}
        <rect
          x={6}
          y={85}
          width={116}
          height={18.8}
          rx={0.8}
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.32}
        />
        <text x={9.5} y={90.2} fontFamily={FONT.display} fontWeight={600} fontSize={pt(8.5)} fill={isUv ? PAPER : INK.navy}>
          {styleName}
        </text>
      </svg>

      {/* Live magma, bubbles, lava rivers & Plinian ash plume canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {/* Interactive chamber click area (pump magma directly) */}
      <div
        role="button"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: 'Cámara magmática. Pulsa o da a Espacio para inyectar magma y aumentar la presión hasta la erupción.',
          en: 'Magma chamber. Click or press Space to pump fresh magma and build pressure toward eruption.',
        }, lang)}
        onClick={pumpMagma}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            pumpMagma();
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setSilica((v) => Math.min(SILICA_MAX, v + 2));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setSilica((v) => Math.max(SILICA_MIN, v - 2));
          }
        }}
        style={{
          position: 'absolute',
          left: 36 * MM,
          top: 30 * MM,
          width: 56 * MM,
          height: 54 * MM,
          cursor: 'pointer',
          background: 'transparent',
        }}
      />

      {/* Live rheology telemetry readout */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 9.5 * MM,
          top: 86.4 * MM,
          fontFamily: FONT.code,
          fontSize: pt(7.2) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      />

      {/* Plinth controls: Silica slider + Pressurize + Calm */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 9.5 * MM,
          right: 9.5 * MM,
          top: 93.2 * MM,
          display: 'flex',
          alignItems: 'center',
          gap: 2.2 * MM,
        }}
      >
        <label style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM, flex: 1, fontFamily: FONT.code, fontSize: pt(7.5) * MM, color: isUv ? PAPER : INK.navy }}>
          <span>SiO₂</span>
          <input
            type="range"
            className="volc-range"
            data-uv={isUv ? '' : undefined}
            min={SILICA_MIN}
            max={SILICA_MAX}
            step={1}
            value={silica}
            aria-label={tx({ es: 'Porcentaje de sílice en el magma', en: 'Silica percentage in magma' }, lang)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setSilica(v);
              stateRef.current.silica = v;
              syncReadout();
              draw();
            }}
            style={{ width: '100%' }}
          />
        </label>
        <button
          type="button"
          className="volc-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={erupting}
          style={{ fontSize: pt(7.8) * MM }}
          onClick={pumpMagma}
        >
          {tx({ es: 'Presurizar', en: 'Pressurize' }, lang)}
        </button>
        <button
          type="button"
          className="volc-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: pt(7.8) * MM }}
          onClick={calm}
        >
          {tx({ es: 'Calmar', en: 'Calm' }, lang)}
        </button>
      </div>
    </div>
  );
}
