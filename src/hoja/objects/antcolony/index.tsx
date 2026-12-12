// True-size (132 × 92 mm) arched acrylic-and-plaster observation formicarium.
//
// Sculpted arched silhouette (transparent outside the rounded observation dome)
// with bilinear-upsampled pheromone field (zero visible raster pixels), 136
// autonomous ants, interactive sugar/stone painting, evaporation tuning, and
// UV bioluminescent pheromone highways.

import '../kit/object-style.css';
import './antcolony.css';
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
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  ANT_COUNT,
  ARENA,
  DEFAULT_EVAP,
  FORM_H,
  FORM_W,
  GRID_H,
  GRID_W,
  MAX_EVAP,
  MIN_EVAP,
  addFoodAt,
  addWallAt,
  carryingCount,
  createColony,
  stepColony,
  type ColonyState,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

// Sculpted arched laboratory formicarium silhouette (transparent surround!)
const OUTER_DOME =
  'M 12 89 C 5 89 2 85 2 78 L 2 22 C 2 10 26 2 66 2 C 106 2 130 10 130 22 L 130 78 C 130 85 127 89 120 89 Z';

const INNER_CHAMBER =
  'M 14 70 C 9.5 70 8 67 8 63 L 8 22.5 C 8 15 30 10 66 10 C 102 10 124 15 124 22.5 L 124 63 C 124 67 122.5 70 118 70 Z';

type ToolMode = 'food' | 'wall';

export default function AntColony({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [tool, setTool] = useState<ToolMode>('food');
  const [evap, setEvap] = useState(DEFAULT_EVAP);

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
  const awake = useAwake('antcolony', active);

  const colonyRef = useRef<ColonyState | null>(null);
  const uvRef = useRef(isUv);
  const toolRef = useRef(tool);
  const paintingRef = useRef(false);
  const offscreenRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData } | null>(null);
  const frameCountRef = useRef(0);

  const evapRef = useRef(evap);
  const ensureColony = useCallback(() => {
    if (!colonyRef.current) {
      colonyRef.current = createColony();
      colonyRef.current.evap = evapRef.current;
    }
    return colonyRef.current;
  }, []);

  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    evapRef.current = evap;
    if (colonyRef.current) colonyRef.current.evap = evap;
  }, [evap]);

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const colony = ensureColony();
    const uv = uvRef.current;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(24, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(FORM_W * scale);
    const targetH = Math.round(FORM_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    // Lazily create a single reusable offscreen heatmap canvas for smooth bilinear upsampling
    if (!offscreenRef.current) {
      const oc = document.createElement('canvas');
      oc.width = GRID_W;
      oc.height = GRID_H;
      const octx = oc.getContext('2d')!;
      offscreenRef.current = { canvas: oc, ctx: octx, img: octx.createImageData(GRID_W, GRID_H) };
    }
    const { canvas: offCanvas, ctx: offCtx, img } = offscreenRef.current;
    const data = img.data;
    const { foodPher, homePher, wall } = colony;

    for (let i = 0; i < GRID_W * GRID_H; i += 1) {
      const p = i * 4;
      if (wall[i]) {
        // Walls are painted as crisp vector stones on the high-DPR canvas below
        data[p + 3] = 0;
        continue;
      }

      const f = foodPher[i];
      const h = homePher[i];
      if (f < 0.008 && h < 0.015) {
        data[p + 3] = 0;
        continue;
      }

      if (uv) {
        // UV mode: food pheromone trails blaze lime (#daef37), home scout trails soft blue (#9db4f6)
        const fInt = Math.min(1, Math.pow(f, 0.72) * 1.35);
        const hInt = Math.min(0.65, h * 0.9);
        const a = Math.max(fInt, hInt);
        const mix = fInt / (fInt + hInt + 1e-4);
        data[p] = Math.round(157 * (1 - mix) + 218 * mix);
        data[p + 1] = Math.round(180 * (1 - mix) + 239 * mix);
        data[p + 2] = Math.round(246 * (1 - mix) + 55 * mix);
        data[p + 3] = Math.round(Math.min(1, a) * 235);
      } else {
        // Daylight mode: ultramarine foraging highways (#0c4aea) over faint paper-blue exploration mist
        const fInt = Math.min(1, Math.pow(f, 0.78) * 1.15);
        const hInt = Math.min(0.32, h * 0.45);
        const a = Math.max(fInt * 0.78, hInt * 0.5);
        const mix = fInt / (fInt + hInt + 1e-4);
        data[p] = Math.round(157 * (1 - mix) + 12 * mix);
        data[p + 1] = Math.round(180 * (1 - mix) + 74 * mix);
        data[p + 2] = Math.round(246 * (1 - mix) + 234 * mix);
        data[p + 3] = Math.round(Math.min(0.86, a) * 255);
      }
    }
    offCtx.putImageData(img, 0, 0);

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, FORM_W, FORM_H);

    // Clip to inner arched viewing chamber
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(14, 70);
    ctx.quadraticCurveTo(8, 70, 8, 63);
    ctx.lineTo(8, 22.5);
    ctx.quadraticCurveTo(8, 10, 66, 10);
    ctx.quadraticCurveTo(124, 10, 124, 22.5);
    ctx.lineTo(124, 63);
    ctx.quadraticCurveTo(124, 70, 118, 70);
    ctx.closePath();
    ctx.clip();

    // 1. Bilinear-upsampled pheromone & stone field (zero visible pixels!)
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(offCanvas, ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    const toMmX = (gx: number) => ARENA.x + (gx / GRID_W) * ARENA.w;
    const toMmY = (gy: number) => ARENA.y + (gy / GRID_H) * ARENA.h;
    const scaleX = ARENA.w / GRID_W;
    const scaleY = ARENA.h / GRID_H;

    // 1b. Crisp high-DPR vector stone barriers (zero pixelated raster edges!)
    if (colony.stones.length > 0) {
      // Subtle outline halo first, then solid mineral fill so overlapping pebbles merge cleanly
      ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
      for (let i = 0; i < colony.stones.length; i += 1) {
        const st = colony.stones[i];
        ctx.beginPath();
        ctx.ellipse(toMmX(st.gx), toMmY(st.gy), (st.r + 0.35) * scaleX, (st.r + 0.35) * scaleY, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = uv ? '#1b3575' : '#263a6e';
      for (let i = 0; i < colony.stones.length; i += 1) {
        const st = colony.stones[i];
        ctx.beginPath();
        ctx.ellipse(toMmX(st.gx), toMmY(st.gy), st.r * scaleX, st.r * scaleY, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle top-left highlight arcs along the mineral ridge
      ctx.strokeStyle = uv ? 'rgba(157,180,246,0.35)' : 'rgba(238,241,249,0.28)';
      ctx.lineWidth = 0.28;
      for (let i = 0; i < colony.stones.length; i += 3) {
        const st = colony.stones[i];
        ctx.beginPath();
        ctx.arc(toMmX(st.gx) - 0.5, toMmY(st.gy) - 0.5, st.r * 0.58 * scaleX, Math.PI * 0.9, Math.PI * 1.6);
        ctx.stroke();
      }
    }

    // 2. Sculpted subterranean nest chambers on the left
    const nx = toMmX(colony.nestX);
    const ny = toMmY(colony.nestY);
    ctx.beginPath();
    ctx.arc(nx, ny, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = uv ? '#15285f' : PAPER;
    ctx.fill();
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.36;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(nx, ny, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = uv ? INK.blue : TINT.paperSoft;
    ctx.fill();
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.25;
    ctx.stroke();

    // 3. Sugar crystal food deposits (shrink visually as harvested)
    for (let f = 0; f < colony.foods.length; f += 1) {
      const pile = colony.foods[f];
      if (pile.amount <= 0) continue;
      const fx = toMmX(pile.gx);
      const fy = toMmY(pile.gy);
      const frac = Math.max(0.25, pile.amount / pile.maxAmount);
      const r = 1.6 + frac * 3.1;

      // Crisp faceted sugar crystal cluster
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fillStyle = uv ? 'rgba(218, 239, 55, 0.25)' : TINT.limePale;
      ctx.fill();
      ctx.strokeStyle = uv ? INK.lime : INK.navy;
      ctx.lineWidth = 0.3;
      ctx.stroke();

      // Inner crystal facets
      ctx.fillStyle = INK.lime;
      for (let k = 0; k < 5; k += 1) {
        const a = (k / 5) * Math.PI * 2 + f;
        const cr = r * 0.44;
        ctx.beginPath();
        ctx.rect(fx + Math.cos(a) * cr - 0.55, fy + Math.sin(a) * cr - 0.55, 1.1, 1.1);
        ctx.fill();
      }
    }

    // 4. 136 individual three-segment ants
    const antBody = uv ? PAPER : INK.navy;
    const carrierCrumb = INK.lime;
    const sx = ARENA.w / GRID_W;
    const sy = ARENA.h / GRID_H;

    ctx.fillStyle = antBody;
    for (let i = 0; i < ANT_COUNT; i += 1) {
      const ax = ARENA.x + colony.antX[i] * sx;
      const ay = ARENA.y + colony.antY[i] * sy;
      const ang = colony.antAngle[i];
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      // Abdomen (rear) + thorax (mid) + head (front)
      ctx.beginPath();
      ctx.arc(ax - ca * 0.85, ay - sa * 0.85, 0.56, 0, Math.PI * 2);
      ctx.arc(ax, ay, 0.42, 0, Math.PI * 2);
      ctx.arc(ax + ca * 0.72, ay + sa * 0.72, 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Sugar grain held in mandibles when returning to nest
      if (colony.antCarry[i]) {
        ctx.beginPath();
        ctx.arc(ax + ca * 1.28, ay + sa * 1.28, 0.52, 0, Math.PI * 2);
        ctx.fillStyle = uv ? carrierCrumb : INK.blue;
        ctx.fill();
        ctx.fillStyle = antBody;
      }
    }

    ctx.restore();

    if (readoutRef.current && (frameCountRef.current % 12 === 0)) {
      const carriers = carryingCount(colony);
      const txt = `${colony.delivered} · ${carriers}/${ANT_COUNT}`;
      const el = readoutRef.current;
      if (el.textContent !== txt) {
        if (el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) el.firstChild.nodeValue = txt;
        else el.textContent = txt;
      }
    }

    canvasPainted(canvas);
  }, [ensureColony, pxPerMm]);

  useEffect(() => {
    draw();
  }, [draw, isUv]);

  useEffect(() => {
    if (!awake || reducedMotion) return;
    let id = 0;
    let lastDraw = 0;
    const tick = (now: number) => {
      const minInterval = pxPerMm < 1.2 ? 50 : 0;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        const colony = ensureColony();
        stepColony(colony);
        frameCountRef.current += 1;
        draw();
      }
      id = requestAmbientFrame(tick);
    };
    id = requestAmbientFrame(tick);
    return () => cancelAmbientFrame(id);
  }, [awake, draw, ensureColony, pxPerMm, reducedMotion]);

  const applyToolAt = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const mmX = ((e.clientX - box.left) / box.width) * FORM_W;
    const mmY = ((e.clientY - box.top) / box.height) * FORM_H;
    const gx = ((mmX - ARENA.x) / ARENA.w) * GRID_W;
    const gy = ((mmY - ARENA.y) / ARENA.h) * GRID_H;
    if (gx < 1 || gx >= GRID_W - 1 || gy < 1 || gy >= GRID_H - 1) return;

    const colony = ensureColony();
    if (toolRef.current === 'food') addFoodAt(colony, gx, gy);
    else addWallAt(colony, gx, gy);
    draw();
  };

  const resetColony = () => {
    colonyRef.current = createColony((Date.now() & 0xffff) | 1);
    colonyRef.current.evap = evap;
    draw();
  };

  const stepBatch = () => {
    const colony = ensureColony();
    for (let i = 0; i < 36; i += 1) stepColony(colony);
    draw();
  };

  const plateFill = isUv ? INK.navy : PAPER;
  const chamberFill = isUv ? '#0a1433' : TINT.paperSoft;
  const strokeCol = isUv ? TINT.blueSoft : INK.navy;

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        width: FORM_W * MM,
        height: FORM_H * MM,
        color: isUv ? PAPER : INK.navy,
        userSelect: 'none',
      }}
    >
      {/* Sculpted arched formicarium housing — transparent outside silhouette */}
      <svg
        aria-hidden="true"
        width={FORM_W * MM}
        height={FORM_H * MM}
        viewBox={`0 0 ${FORM_W} ${FORM_H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        {/* Outer machined acrylic & plaster enclosure */}
        <path d={OUTER_DOME} fill={plateFill} stroke={strokeCol} strokeWidth="0.38" />
        {/* Inner engraved dome bevel */}
        <path d={INNER_CHAMBER} fill={chamberFill} stroke={strokeCol} strokeWidth="0.32" />

        {/* Subtle topographic soil contour lines inside the chamber */}
        <g stroke={isUv ? 'rgba(157,180,246,0.14)' : TINT.line} strokeWidth="0.22" fill="none">
          <path d="M 12 26 Q 38 22 66 26 T 120 25" />
          <path d="M 10 42 Q 44 37 72 44 T 122 41" />
          <path d="M 12 58 Q 48 53 78 59 T 120 56" />
        </g>

        {/* Four corner slotted acrylic clamping bolts */}
        {[
          [8.5, 14.5],
          [123.5, 14.5],
          [8.5, 83.5],
          [123.5, 83.5],
        ].map(([bx, by], idx) => (
          <g key={idx}>
            <circle cx={bx} cy={by} r="2.1" fill={plateFill} stroke={strokeCol} strokeWidth="0.25" />
            <line x1={bx - 1.3} y1={by - 0.7} x2={bx + 1.3} y2={by + 0.7} stroke={strokeCol} strokeWidth="0.24" />
          </g>
        ))}

        {/* Top crown engraving */}
        <text
          x="66"
          y="7.6"
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(6.6)}
          fill={isUv ? INK.lime : TINT.muted}
          letterSpacing="0.06em"
        >
          {isUv
            ? label('FEROMONAS · 365 nm', 'PHEROMONES · 365 nm')
            : label('FORMICARIO · ACO', 'FORMICARIUM · ACO')}
        </text>
      </svg>

      {/* Interactive pheromone & ant simulation canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        tabIndex={0}
        className="hoja-ant-focus"
        aria-label={label(
          'Arena del hormiguero. Pulsa o arrastra para poner azúcar o levantar muros. Espacio añade comida aleatoria.',
          'Ant foraging arena. Click or drag to drop sugar or build walls. Space drops fresh sugar.',
        )}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          paintingRef.current = true;
          applyToolAt(e);
        }}
        onPointerMove={(e) => {
          if (!paintingRef.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (toolRef.current === 'wall') applyToolAt(e);
        }}
        onPointerUp={() => {
          paintingRef.current = false;
        }}
        onPointerCancel={() => {
          paintingRef.current = false;
        }}
        onKeyDown={(e) => {
          if (!active) return;
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            const colony = ensureColony();
            addFoodAt(colony, 42 + Math.random() * 48, 16 + Math.random() * 28);
            draw();
          }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: FORM_W * MM,
          height: FORM_H * MM,
          display: 'block',
          cursor: 'crosshair',
          touchAction: 'none',
        }}
      />

      {/* Bottom physical control bar inside the formicarium base */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 13.5 * MM,
          right: 13.5 * MM,
          top: 73.5 * MM,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.6 * MM,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 1.2 * MM }}>
          {(['food', 'wall'] as const).map((mode) => {
            const selected = tool === mode;
            return (
              <button
                key={mode}
                type="button"
                className="hoja-printed-tab hoja-ant-focus"
                aria-pressed={selected}
                onClick={() => setTool(mode)}
                style={{
                  minHeight: 5.4 * MM,
                  padding: `0 ${1.6 * MM}px`,
                  fontSize: pt(6.6) * MM,
                  background: selected ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
                  borderColor: selected ? (isUv ? INK.lime : INK.blue) : strokeCol,
                  color: selected ? (isUv ? INK.lime : INK.blue) : isUv ? PAPER : INK.navy,
                }}
              >
                {mode === 'food' ? label('AZÚCAR', 'SUGAR') : label('MURO', 'WALL')}
              </button>
            );
          })}
          {reducedMotion && (
            <button
              type="button"
              className="hoja-printed-tab hoja-ant-focus"
              onClick={stepBatch}
              style={{
                minHeight: 5.4 * MM,
                padding: `0 ${1.4 * MM}px`,
                fontSize: pt(6.6) * MM,
                borderColor: strokeCol,
                color: isUv ? PAPER : INK.navy,
              }}
            >
              {label('PASO', 'STEP')}
            </button>
          )}
          <button
            type="button"
            className="hoja-printed-tab hoja-ant-focus"
            onClick={resetColony}
            style={{
              minHeight: 5.4 * MM,
              padding: `0 ${1.4 * MM}px`,
              fontSize: pt(6.6) * MM,
              borderColor: strokeCol,
              color: isUv ? PAPER : INK.navy,
            }}
          >
            {label('REINICIAR', 'RESET')}
          </button>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.2 * MM,
            fontFamily: FONT.code,
            fontSize: pt(6.6) * MM,
            color: isUv ? TINT.blueSoft : TINT.muted,
          }}
        >
          <span>ρ</span>
          <input
            type="range"
            className="hoja-ant-slider hoja-ant-focus"
            data-uv={isUv ? '' : undefined}
            aria-label={label('Evaporación de feromonas', 'Pheromone evaporation rate')}
            aria-valuetext={`${(evap * 100).toFixed(1)}%`}
            min={MIN_EVAP}
            max={MAX_EVAP}
            step={0.002}
            value={evap}
            onChange={(e) => setEvap(Number(e.target.value))}
            style={{ width: 18 * MM, minHeight: 5.4 * MM }}
          />
        </label>

        <output
          ref={readoutRef}
          aria-live="off"
          style={{
            fontFamily: FONT.code,
            fontSize: pt(6.6) * MM,
            color: isUv ? PAPER : INK.navy,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {`0 · 0/${ANT_COUNT}`}
        </output>
      </div>
    </div>
  );
}
