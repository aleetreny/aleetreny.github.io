// ISO A6 portrait (105 × 148 mm) Darwinian natural selection specimen plate:
// Industrial melanism in *Biston betularia* (the peppered moth).
//
// Upper diorama: tactile birch-bark canvas whose soot darkness shifts smoothly
// from 1840 lichen-pale to 1895 coal-soot navy, populated by 24 individual
// peppered moths with heritable melanin traits. Click any visible moth to hunt
// it yourself (direct artificial/natural selection), or let automatic bird
// predation evolve the population across generations in real time!
// Lower chart: live generational trace of bark soot E(t) vs population mean
// melanin trait ḡ(t) ± σ.
// UV mode: avian tetrachromatic vision—exposes high-contrast target moths with
// glowing lime detection rings just as songbirds spot prey in UV light.

import '../kit/object-style.css';
import './evolution.css';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import {
  DEFAULT_SOOT,
  createPopulation,
  huntMothAt,
  populationStats,
  stepGeneration,
  type Moth,
  type PopulationState,
} from './model';
import { useAwake } from '../kit/useAwake';

const LAYOUT = cardLayout('A6', false);
const FIG_W = LAYOUT.figure.w; // 97 mm
const FIG_H = LAYOUT.figure.h; // 123 mm

const BARK_BOX = { x: 2.5, y: 2.5, w: 92, h: 64 } as const;
const CHART_BOX = { x: 2.5, y: 74.5, w: 92, h: 25 } as const;

type Puff = { x: number; y: number; life: number };

/** Interpolate linearly between pale paper (#ffffff) and deep ink navy (#172959) using only ink tints. */
function lerpPaperToNavy(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const r = Math.round(255 + (23 - 255) * c);
  const g = Math.round(255 + (41 - 255) * c);
  const b = Math.round(255 + (89 - 255) * c);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Draw a crisp museum-engraved *Biston betularia* peppered moth at (mx, my). */
function drawMoth(
  ctx: CanvasRenderingContext2D,
  m: Moth,
  mx: number,
  my: number,
  soot: number,
  uv: boolean,
) {
  const s = m.scale;
  const contrast = Math.abs(m.trait - soot);

  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(m.angle);
  ctx.scale(s, s);

  // UV mode: avian vision contrast ring around high-contrast exposed moths!
  if (uv && contrast > 0.28) {
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.strokeStyle = INK.lime;
    ctx.lineWidth = 0.42;
    ctx.setLineDash([1.0, 0.9]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const wingFill = lerpPaperToNavy(m.trait);
  const wingEdge = m.trait > 0.55 ? (uv ? TINT.blueSoft : TINT.paperSoft) : INK.navy;

  // Forewings + hindwings (classic triangular resting posture of *Biston betularia*)
  ctx.beginPath();
  // Left forewing
  ctx.moveTo(0, -2.3);
  ctx.bezierCurveTo(-2.8, -3.4, -5.6, -1.6, -5.8, 0.7);
  ctx.quadraticCurveTo(-3.4, 1.4, -1.4, 0.9);
  // Left hindwing
  ctx.quadraticCurveTo(-3.5, 2.7, -1.7, 3.3);
  ctx.quadraticCurveTo(-0.5, 2.8, 0, 1.7);
  // Right hindwing
  ctx.quadraticCurveTo(0.5, 2.8, 1.7, 3.3);
  ctx.quadraticCurveTo(3.5, 2.7, 1.4, 0.9);
  // Right forewing
  ctx.quadraticCurveTo(3.4, 1.4, 5.8, 0.7);
  ctx.bezierCurveTo(5.6, -1.6, 2.8, -3.4, 0, -2.3);
  ctx.closePath();

  ctx.fillStyle = wingFill;
  ctx.fill();
  ctx.strokeStyle = wingEdge;
  ctx.lineWidth = 0.26;
  ctx.stroke();

  // Authentic peppered salt-and-pepper stipple marks on wings
  const speckColor = m.trait > 0.52 ? TINT.blueSoft : INK.navy;
  ctx.fillStyle = speckColor;
  for (const [sx, sy, sr] of [
    [-2.8, -0.6, 0.35],
    [2.8, -0.6, 0.35],
    [-4.1, 0.2, 0.28],
    [4.1, 0.2, 0.28],
    [-1.8, 1.8, 0.26],
    [1.8, 1.8, 0.26],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thorax & abdomen centerline
  ctx.beginPath();
  ctx.ellipse(0, 0.1, 0.65, 2.25, 0, 0, Math.PI * 2);
  ctx.fillStyle = m.trait > 0.5 ? INK.blue : INK.navy;
  ctx.fill();

  ctx.restore();
}

export default function EvolutionPlate({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [soot, setSoot] = useState(DEFAULT_SOOT);
  const [autoEvolve, setAutoEvolve] = useState(true);
  const [genTick, setGenTick] = useState(1);

  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !enabled) return;
    let intersecting = true;
    const sync = () => setOnScreen(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [enabled]);

  const active = enabled && onScreen;
  const awake = useAwake('evolution', active);

  const popRef = useRef<PopulationState | null>(null);
  const sootRef = useRef(soot);
  const uvRef = useRef(isUv);
  const puffsRef = useRef<Puff[]>([]);
  const genAccumRef = useRef(0);

  const ensurePop = useCallback(() => {
    if (!popRef.current) popRef.current = createPopulation(sootRef.current);
    return popRef.current;
  }, []);

  useEffect(() => {
    sootRef.current = soot;
  }, [soot]);
  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pop = ensurePop();
    const curSoot = sootRef.current;
    const uv = uvRef.current;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(16, Math.max(3, pxPerMm * dpr));
    const canvasH = 102;
    const tw = Math.round(FIG_W * scale);
    const th = Math.round(canvasH * scale);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, FIG_W, canvasH);

    // ---- 1. BIRCH BARK DIORAMA (upper 68 mm) ----
    ctx.save();
    ctx.beginPath();
    ctx.rect(BARK_BOX.x, BARK_BOX.y, BARK_BOX.w, BARK_BOX.h);
    ctx.clip();

    // Base bark tone shifts seamlessly from pale paper (soot=0) to coal-soot navy (soot=1)
    ctx.fillStyle = uv ? lerpPaperToNavy(0.75 + curSoot * 0.22) : lerpPaperToNavy(curSoot * 0.92);
    ctx.fillRect(BARK_BOX.x, BARK_BOX.y, BARK_BOX.w, BARK_BOX.h);

    // Authentic horizontal birch lenticel dashes & subtle pale lichen stipples
    const lenticelColor = curSoot > 0.5 || uv ? 'rgba(157, 180, 246, 0.22)' : 'rgba(23, 41, 89, 0.22)';
    ctx.strokeStyle = lenticelColor;
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i += 1) {
      const lx = BARK_BOX.x + ((i * 29 + 7) % 86);
      const ly = BARK_BOX.y + 3 + ((i * 19 + 5) % 62);
      const len = 4 + (i % 5) * 2.4;
      ctx.lineWidth = i % 3 === 0 ? 0.55 : 0.28;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + len, ly + ((i % 2) - 0.5) * 0.4);
      ctx.stroke();
    }

    // Lichen patches flourish on clean bark (soot < 0.45) and glow subtly in UV
    if (curSoot < 0.55) {
      const lichenAlpha = (1 - curSoot / 0.55) * (uv ? 0.25 : 0.45);
      ctx.fillStyle = uv
        ? `rgba(218, 239, 55, ${lichenAlpha.toFixed(3)})`
        : `rgba(238, 241, 249, ${lichenAlpha.toFixed(3)})`;
      for (let i = 0; i < 8; i += 1) {
        const px = BARK_BOX.x + 10 + ((i * 23) % 74);
        const py = BARK_BOX.y + 8 + ((i * 31) % 52);
        ctx.beginPath();
        ctx.ellipse(px, py, 5.5 + (i % 3) * 2, 3.2 + (i % 2) * 1.4, (i * 0.6) % Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw all 24 living peppered moths
    for (let i = 0; i < pop.moths.length; i += 1) {
      const m = pop.moths[i];
      const mx = BARK_BOX.x + m.x * BARK_BOX.w;
      const my = BARK_BOX.y + m.y * BARK_BOX.h;
      drawMoth(ctx, m, mx, my, curSoot, uv);
    }

    // Expanding beak-strike ring when visitor hunts a moth directly
    for (let i = 0; i < puffsRef.current.length; i += 1) {
      const puff = puffsRef.current[i];
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, 2 + (1 - puff.life) * 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = INK.lime;
      ctx.globalAlpha = Math.max(0, puff.life);
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // Bark frame outline
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.3;
    ctx.strokeRect(BARK_BOX.x, BARK_BOX.y, BARK_BOX.w, BARK_BOX.h);

    // ---- 2. LIVE EVOLUTIONARY HISTORY GRAPH (lower 25 mm) ----
    ctx.fillStyle = uv ? '#0a1433' : TINT.paperSoft;
    ctx.fillRect(CHART_BOX.x, CHART_BOX.y, CHART_BOX.w, CHART_BOX.h);
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.28;
    ctx.strokeRect(CHART_BOX.x, CHART_BOX.y, CHART_BOX.w, CHART_BOX.h);

    // Midline 50% grid guide
    const midY = CHART_BOX.y + CHART_BOX.h * 0.5;
    ctx.beginPath();
    ctx.moveTo(CHART_BOX.x, midY);
    ctx.lineTo(CHART_BOX.x + CHART_BOX.w, midY);
    ctx.strokeStyle = uv ? 'rgba(157,180,246,0.22)' : TINT.line;
    ctx.lineWidth = 0.22;
    ctx.stroke();

    const hist = pop.history;
    if (hist.length > 0) {
      const n = Math.max(2, hist.length);
      const xOf = (idx: number) => CHART_BOX.x + 1.5 + (idx / (n - 1)) * (CHART_BOX.w - 3);
      const yOf = (val: number) => CHART_BOX.y + CHART_BOX.h - 2 - val * (CHART_BOX.h - 4);

      // Variance ±1σ shaded ribbon around population mean trait
      if (hist.length > 1) {
        ctx.beginPath();
        for (let i = 0; i < hist.length; i += 1) {
          const x = xOf(i);
          const y = yOf(Math.min(1, hist[i].meanTrait + hist[i].sdTrait));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = hist.length - 1; i >= 0; i -= 1) {
          const x = xOf(i);
          const y = yOf(Math.max(0, hist[i].meanTrait - hist[i].sdTrait));
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = uv ? 'rgba(157, 180, 246, 0.2)' : 'rgba(12, 74, 234, 0.14)';
        ctx.fill();
      }

      // Dashed bark environment E(t) trace
      ctx.beginPath();
      for (let i = 0; i < hist.length; i += 1) {
        const x = xOf(i);
        const y = yOf(hist[i].soot);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.34;
      ctx.setLineDash([1.4, 1.1]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Solid population mean trait ḡ(t) curve chasing the environment!
      ctx.beginPath();
      for (let i = 0; i < hist.length; i += 1) {
        const x = xOf(i);
        const y = yOf(hist[i].meanTrait);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = uv ? INK.lime : INK.blue;
      ctx.lineWidth = 0.58;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Single lime live head dot
      const last = hist[hist.length - 1];
      ctx.beginPath();
      ctx.arc(xOf(hist.length - 1), yOf(last.meanTrait), 1.35, 0, Math.PI * 2);
      ctx.fillStyle = INK.lime;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.28;
      ctx.stroke();
    }

    if (readoutRef.current) {
      const { mean } = populationStats(pop.moths);
      const txt = `G${pop.generation} · ${Math.round(mean * 100)}% ${lang === 'es' ? 'osc.' : 'dark'}`;
      if (readoutRef.current.textContent !== txt) readoutRef.current.textContent = txt;
    }

    canvasPainted(canvas);
  }, [ensurePop, lang, pxPerMm]);

  useEffect(() => {
    draw();
  }, [draw, isUv, soot, genTick]);

  useEffect(() => {
    if (!awake || reducedMotion) return;
    let id = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      let dirty = false;

      // Decay click-hunt rings smoothly
      if (puffsRef.current.length > 0) {
        puffsRef.current = puffsRef.current
          .map((p) => ({ ...p, life: p.life - dt * 2.6 }))
          .filter((p) => p.life > 0);
        dirty = true;
      }

      if (autoEvolve) {
        genAccumRef.current += dt;
        if (genAccumRef.current >= 0.85) {
          genAccumRef.current -= 0.85;
          stepGeneration(ensurePop(), sootRef.current);
          dirty = true;
        }
      }

      if (dirty) draw();
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [awake, autoEvolve, draw, ensurePop, reducedMotion]);

  const onHuntClick = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    const box = e.currentTarget.getBoundingClientRect();
    const mmX = ((e.clientX - box.left) / box.width) * FIG_W;
    const mmY = ((e.clientY - box.top) / box.height) * 102;
    if (
      mmX < BARK_BOX.x ||
      mmX > BARK_BOX.x + BARK_BOX.w ||
      mmY < BARK_BOX.y ||
      mmY > BARK_BOX.y + BARK_BOX.h
    ) {
      return;
    }

    const pop = ensurePop();
    let bestIdx = -1;
    let bestDist = 9.5; // generous 9.5 mm hunt radius
    for (let i = 0; i < pop.moths.length; i += 1) {
      const m = pop.moths[i];
      const mx = BARK_BOX.x + m.x * BARK_BOX.w;
      const my = BARK_BOX.y + m.y * BARK_BOX.h;
      const d = Math.hypot(mmX - mx, mmY - my);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      const target = pop.moths[bestIdx];
      const mx = BARK_BOX.x + target.x * BARK_BOX.w;
      const my = BARK_BOX.y + target.y * BARK_BOX.h;
      puffsRef.current.push({ x: mx, y: my, life: 1 });
      huntMothAt(pop, bestIdx, sootRef.current);
      draw();
    }
  };

  const stepOne = () => {
    stepGeneration(ensurePop(), sootRef.current);
    setGenTick((g) => g + 1);
  };

  const resetPop = () => {
    popRef.current = createPopulation(sootRef.current, (Date.now() & 0xffff) | 1);
    puffsRef.current = [];
    setGenTick((g) => g + 1);
  };

  const bg = isUv ? INK.navy : PAPER;
  const inkMain = isUv ? PAPER : INK.navy;
  const borderCol = isUv ? TINT.blueSoft : INK.navy;

  return (
    <Card
      size="A6"
      code="S1·08"
      title={{ es: 'Selección natural', en: 'Natural selection' }}
      lang={lang}
      legend={
        <div
          className="hoja-card-readout"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONT.code,
            fontSize: pt(9.5) * MM,
          }}
        >
          <span ref={readoutRef}>{`G1 · ${Math.round(DEFAULT_SOOT * 100)}% ${label('osc.', 'dark')}`}</span>
          <button
            type="button"
            className="hoja-printed-tab hoja-evo-focus"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={resetPop}
            style={{ minHeight: 7.5 * MM, fontSize: pt(9.5) * MM }}
          >
            {label('REINICIAR', 'RESET')}
          </button>
        </div>
      }
    >
      <div
        ref={rootRef}
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: FIG_W * MM,
          height: FIG_H * MM,
          background: bg,
          color: inkMain,
          userSelect: 'none',
        }}
      >
        {/* Interactive birch-bark diorama + generational fitness curve */}
        <canvas
          ref={canvasRef}
          tabIndex={0}
          className="hoja-evo-focus"
          aria-label={label(
            'Corteza de abedul con 24 polillas moteadas. Pulsa sobre una polilla para cazarla o usa Espacio para avanzar una generación.',
            'Birch bark with 24 peppered moths. Click any moth to hunt it or press Space to advance a generation.',
          )}
          onPointerDown={onHuntClick}
          onKeyDown={(e) => {
            if (!active) return;
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              stepOne();
            }
          }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: FIG_W * MM,
            height: 102 * MM,
            display: 'block',
            cursor: 'crosshair',
            touchAction: 'none',
          }}
        />

        {/* Clean dedicated legend header nestled above the chart box (zero curve overlap) */}
        <div
          style={{
            position: 'absolute',
            left: 3 * MM,
            right: 3 * MM,
            top: 69 * MM,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT.code,
            fontSize: pt(9.5) * MM,
            lineHeight: 1,
            color: isUv ? TINT.blueSoft : TINT.muted,
            pointerEvents: 'none',
          }}
        >
          <span>{label('– – Corteza', '– – Bark')}</span>
          <span style={{ color: isUv ? INK.lime : INK.blue }}>{label('── Polillas', '── Moths')}</span>
        </div>

        {/* Bottom environment soot slider + Auto / Step control */}
        <div
          style={{
            position: 'absolute',
            left: 2.5 * MM,
            right: 2.5 * MM,
            bottom: 2.2 * MM,
            display: 'flex',
            alignItems: 'center',
            gap: 1.8 * MM,
          }}
        >
          <label
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5 * MM,
              fontFamily: FONT.code,
              fontSize: pt(9.5) * MM,
              color: inkMain,
            }}
          >
            <span>{label('HOLLÍN', 'SOOT')}</span>
            <input
              type="range"
              className="hoja-evo-slider hoja-evo-focus"
              data-uv={isUv ? '' : undefined}
              aria-label={label('Nivel de hollín en la corteza', 'Birch bark soot darkness')}
              aria-valuetext={`${Math.round(soot * 100)}%`}
              min={0}
              max={1}
              step={0.02}
              value={soot}
              onChange={(e) => setSoot(Number(e.target.value))}
              style={{ flex: 1, minHeight: 7.8 * MM }}
            />
          </label>

          {reducedMotion ? (
            <button
              type="button"
              className="hoja-printed-tab hoja-evo-focus"
              onClick={stepOne}
              style={{
                minHeight: 7.8 * MM,
                padding: `0 ${2 * MM}px`,
                fontSize: pt(9.5) * MM,
                borderColor: borderCol,
                color: inkMain,
              }}
            >
              {label('+1 GEN', '+1 GEN')}
            </button>
          ) : (
            <button
              type="button"
              className="hoja-printed-tab hoja-evo-focus"
              aria-pressed={autoEvolve}
              onClick={() => setAutoEvolve((v) => !v)}
              style={{
                minHeight: 7.8 * MM,
                padding: `0 ${1.8 * MM}px`,
                fontSize: pt(9.5) * MM,
                background: autoEvolve && !isUv ? TINT.selectedSoft : 'transparent',
                borderColor: autoEvolve ? (isUv ? TINT.blueSoft : INK.blue) : borderCol,
                color: autoEvolve ? (isUv ? TINT.blueSoft : INK.blue) : inkMain,
              }}
            >
              {autoEvolve ? label('AVES ON', 'BIRDS ON') : label('MANUAL', 'MANUAL')}
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
