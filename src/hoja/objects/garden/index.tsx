// Six-cell botanical seed tray printed on an ISO A6 landscape card (148 × 105 mm).
//
// Three Mediterranean branching herbs grow by deterministic bracketed L-systems;
// three spiral rosettes grow by Vogel phyllotaxis at the exact golden angle
// (137.508°). Clicking a cell waters it, driving water-limited logistic growth
// in time. Pauses completely when `active` is false.

import '../kit/object-style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import {
  SPECIMENS,
  buildLSystemSegments,
  buildPhyllotaxis,
  createInitialCells,
  stepCell,
  type CellState,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const LAYOUT = cardLayout('A6', true);
const FIG_W = LAYOUT.figure.w; // 140 mm
const FIG_H = LAYOUT.figure.h; // 80 mm
const COLS = 3;
const ROWS = 2;
const CELL_GAP = 2.5;
const CELL_W = (FIG_W - CELL_GAP * (COLS - 1)) / COLS; // ~45 mm
const CELL_H = (FIG_H - CELL_GAP * (ROWS - 1)) / ROWS; // ~38.75 mm

const CELL_LABEL_MM = pt(7);

/** At whole-table scale the plant moves less than a pixel across several
 *  display frames. Keep stepping growth and repaint when the print changes. */
function changedOnTable(old: CellState | undefined, cell: CellState) {
  return !old || cell.seed !== old.seed || cell.ripple !== old.ripple
    || Math.round(cell.age * 100) !== Math.round(old.age * 100)
    || Math.round(cell.moisture * 64) !== Math.round(old.moisture * 64)
    || (cell.moisture > 0.45) !== (old.moisture > 0.45)
    || (cell.moisture > 0.5) !== (old.moisture > 0.5)
    || (cell.moisture > 0.55) !== (old.moisture > 0.55);
}

function drawTray(
  ctx: CanvasRenderingContext2D,
  cells: readonly CellState[],
  selectedIdx: number,
  isUv: boolean,
  previous?: CellState[],
) {
  if (!previous) ctx.clearRect(0, 0, FIG_W, FIG_H);

  // Subtle dark UV field over the figure box when UV light is on.
  if (isUv && !previous) {
    ctx.fillStyle = INK.navy;
    ctx.fillRect(0, 0, FIG_W, FIG_H);
  }

  for (let idx = 0; idx < SPECIMENS.length; idx += 1) {
    const spec = SPECIMENS[idx];
    const cell = cells[idx];
    if (previous && !changedOnTable(previous[idx], cell)) continue;
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const x0 = col * (CELL_W + CELL_GAP);
    const y0 = row * (CELL_H + CELL_GAP);
    const cx = x0 + CELL_W / 2;
    const cy = y0 + CELL_H * 0.49;
    const maxR = Math.min(CELL_W, CELL_H) * 0.37;
    const isSel = idx === selectedIdx;

    ctx.save();

    // The wells are separated by 2.5 mm. Clear into the gap so an
    // antialiased edge never builds up as this cell grows.
    if (previous) {
      previous[idx] = cell;
      if (isUv) {
        ctx.fillStyle = INK.navy;
        ctx.fillRect(x0 - 1, y0 - 1, CELL_W + 2, CELL_H + 2);
      } else {
        ctx.clearRect(x0 - 1, y0 - 1, CELL_W + 2, CELL_H + 2);
      }
    }

    // Cell well background (soft cold paper in day, navy well in UV).
    ctx.fillStyle = isUv ? INK.navy : TINT.paperSoft;
    ctx.globalAlpha = isUv ? 0.55 : 0.72;
    ctx.fillRect(x0, y0, CELL_W, CELL_H);
    ctx.globalAlpha = 1;

    // Fine soil substrate dot matrix (4 mm pitch).
    ctx.fillStyle = isUv ? TINT.blueSoft : TINT.fieldLine;
    ctx.globalAlpha = isUv ? 0.25 : 0.7;
    for (let gx = x0 + 3.5; gx < x0 + CELL_W - 2; gx += 4.5) {
      for (let gy = y0 + 5.5; gy < y0 + CELL_H - 4.5; gy += 4.5) {
        ctx.fillRect(gx - 0.16, gy - 0.16, 0.32, 0.32);
      }
    }
    ctx.globalAlpha = 1;

    // Moisture ring ripple on watering.
    if (cell.ripple > 0) {
      const rr = maxR * (0.2 + cell.ripple * 1.05);
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
      ctx.globalAlpha = (1 - cell.ripple) * 0.75;
      ctx.lineWidth = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Center datum crosshair beneath the plant.
    ctx.strokeStyle = isUv ? INK.blue : TINT.line;
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.moveTo(cx - 2.2, cy);
    ctx.lineTo(cx + 2.2, cy);
    ctx.moveTo(cx, cy - 2.2);
    ctx.lineTo(cx, cy + 2.2);
    ctx.stroke();

    // ---- Botanical specimen drawing ----
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 + 0.6, y0 + 0.6, CELL_W - 1.2, CELL_H - 1.2);
    ctx.clip();
    ctx.translate(cx, cy);

    if (spec.model === 'lsystem') {
      const segments = buildLSystemSegments(spec, cell.seed, cell.age, maxR);
      const isNeedle = spec.id === 'rosmarinus';
      const isSpike = spec.id === 'lavandula';
      for (const seg of segments) {
        const strokeW = Math.max(0.18, 0.48 - seg.depth * 0.09);
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.strokeStyle = isUv
          ? (seg.depth === 0 ? PAPER : TINT.blueSoft)
          : (seg.depth === 0 ? INK.navy : INK.blue);
        ctx.lineWidth = strokeW;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Species-distinct botanical leaves & apical buds along L-system internodes.
        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const len = Math.hypot(dx, dy);
        if (len > 0.45) {
          const ang = Math.atan2(dy, dx);
          if (seg.tip) {
            ctx.save();
            ctx.translate(seg.x2, seg.y2);
            ctx.rotate(ang);
            ctx.beginPath();
            const lr = isNeedle
              ? Math.min(2.2, 1.0 + seg.growth * 1.1)
              : Math.min(1.65, 0.65 + seg.growth * 0.9);
            const lw = isNeedle ? lr * 0.24 : isSpike ? lr * 0.52 : lr * 0.62;
            ctx.ellipse(lr * 0.45, 0, lr, lw, 0, 0, Math.PI * 2);
            const activeTip = cell.moisture > 0.45 || isUv;
            ctx.fillStyle = activeTip ? TINT.blueSoft : (isSpike ? INK.blue : TINT.blueSoft);
            ctx.fill();
            ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
            ctx.lineWidth = 0.25;
            ctx.stroke();
            ctx.restore();
          } else {
            const mx = (seg.x1 + seg.x2) * 0.5;
            const my = (seg.y1 + seg.y2) * 0.5;
            for (const side of [-1, 1]) {
              ctx.save();
              ctx.translate(mx, my);
              ctx.rotate(ang + side * (isNeedle ? 0.65 : 0.88));
              ctx.beginPath();
              if (isNeedle) {
                ctx.ellipse(1.1, 0, 1.4, 0.26, 0, 0, Math.PI * 2);
              } else {
                ctx.ellipse(0.8, 0, 0.92, 0.46, 0, 0, Math.PI * 2);
              }
              ctx.fillStyle = isUv ? TINT.blueSoft : (seg.depth === 0 ? PAPER : TINT.selectedSoft);
              ctx.fill();
              ctx.strokeStyle = isUv ? PAPER : INK.navy;
              ctx.lineWidth = 0.16;
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }
      // UV-only branching angle arc annotation.
      if (isUv && spec.lsystem) {
        ctx.beginPath();
        ctx.arc(0, 0, maxR * 0.42, -0.5, -0.5 + (spec.lsystem.angleDeg * Math.PI) / 180);
        ctx.strokeStyle = TINT.blueSoft;
        ctx.setLineDash([0.7, 0.7]);
        ctx.lineWidth = 0.25;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Root crown dot.
      ctx.beginPath();
      ctx.arc(0, 0, 0.85, 0, Math.PI * 2);
      ctx.fillStyle = isUv ? TINT.blueSoft : INK.navy;
      ctx.fill();
    } else {
      const prims = buildPhyllotaxis(spec, cell.seed, cell.age, maxR);
      const form = spec.phyllotaxis?.form ?? 'rosette';

      // Draw outer ray petals for Helianthus capitulum once maturity > 0.32.
      if (form === 'capitulum' && cell.age > 0.32) {
        const rayCount = 13;
        const rayScale = Math.min(1, (cell.age - 0.32) / 0.55);
        for (let k = 0; k < rayCount; k += 1) {
          const a = (k / rayCount) * Math.PI * 2 + (cell.seed % 17) * 0.1;
          ctx.save();
          ctx.rotate(a);
          ctx.beginPath();
          const rIn = maxR * 0.42;
          const rOut = maxR * (0.42 + 0.54 * rayScale);
          ctx.moveTo(rIn, -0.9);
          ctx.quadraticCurveTo((rIn + rOut) * 0.55, -2.1 * rayScale, rOut, 0);
          ctx.quadraticCurveTo((rIn + rOut) * 0.55, 2.1 * rayScale, rIn, 0.9);
          ctx.closePath();
          ctx.fillStyle = isUv ? INK.navy : (cell.moisture > 0.55 ? TINT.blueSoft : PAPER);
          ctx.fill();
          ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
          ctx.lineWidth = 0.25;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw primordia from outer (oldest) to inner (newest) so apical crown overlaps cleanly.
      for (let i = prims.length - 1; i >= 0; i -= 1) {
        const p = prims[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        if (form === 'capitulum') {
          const rDot = Math.max(0.45, Math.min(1.2, p.width * 0.48));
          ctx.beginPath();
          ctx.arc(0, 0, rDot, 0, Math.PI * 2);
          ctx.fillStyle = i < 8 && (cell.moisture > 0.45 || isUv)
            ? TINT.blueSoft
            : (i % 2 === 0 ? (isUv ? PAPER : INK.navy) : INK.blue);
          ctx.fill();
        } else {
          // Pointed rosette leaf blade with central midrib vein.
          const L = p.length;
          const W = p.width;
          ctx.beginPath();
          ctx.moveTo(-L * 0.15, 0);
          ctx.quadraticCurveTo(L * 0.4, -W * 0.7, L * 0.85, 0);
          ctx.quadraticCurveTo(L * 0.4, W * 0.7, -L * 0.15, 0);
          ctx.closePath();

          const isMeristem = i < 5;
          if (isUv) {
            ctx.fillStyle = isMeristem ? TINT.blueSoft : (p.maturity > 0.6 ? INK.navy : INK.blue);
          } else {
            ctx.fillStyle = isMeristem && cell.moisture > 0.45
              ? TINT.blueSoft
              : p.maturity > 0.65
                ? PAPER
                : p.maturity > 0.3
                  ? TINT.selectedSoft
                  : TINT.blueSoft;
          }
          ctx.fill();
          ctx.strokeStyle = isUv ? (isMeristem ? INK.navy : TINT.blueSoft) : INK.navy;
          ctx.lineWidth = 0.25;
          ctx.stroke();

          // Central midrib hairline.
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(L * 0.68, 0);
          ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 0.25;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
      // UV-only Fibonacci parastichy trace (connecting every 5th primordium).
      if (isUv && prims.length > 10) {
        ctx.strokeStyle = TINT.blueSoft;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 0.25;
        for (let start = 0; start < 5; start += 1) {
          ctx.beginPath();
          for (let i = start; i < prims.length; i += 5) {
            if (i === start) ctx.moveTo(prims[i].x, prims[i].y);
            else ctx.lineTo(prims[i].x, prims[i].y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // ---- Cell perimeter hairline & selection frame ----
    ctx.strokeStyle = isSel ? INK.lime : (isUv ? TINT.blueSoft : INK.navy);
    ctx.lineWidth = 0.25;
    ctx.strokeRect(x0 + 0.125, y0 + 0.125, CELL_W - 0.25, CELL_H - 0.25);

    // Cell top-left code & Latin genus.
    ctx.font = `500 ${CELL_LABEL_MM}px ${FONT.code}`;
    ctx.fillStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.textAlign = 'left';
    ctx.fillText(spec.cellCode, x0 + 1.8, y0 + 3.6);

    ctx.font = `italic 400 ${CELL_LABEL_MM}px ${FONT.text}`;
    ctx.fillStyle = isUv ? TINT.blueSoft : TINT.muted;
    ctx.textAlign = 'right';
    ctx.fillText(spec.latin, x0 + CELL_W - 1.8, y0 + 3.6);

    // Bottom moisture micro-bar & growth %.
    const barW = CELL_W - 12;
    const barX = x0 + 1.8;
    const barY = y0 + CELL_H - 2.6;
    ctx.fillStyle = isUv ? INK.navy : TINT.line;
    ctx.fillRect(barX, barY, barW, 1.05);
    ctx.fillStyle = cell.moisture > 0.5 ? (isUv ? TINT.blueSoft : INK.blue) : (isUv ? TINT.blueSoft : TINT.muted);
    ctx.fillRect(barX, barY, barW * cell.moisture, 1.05);

    ctx.font = `400 ${CELL_LABEL_MM}px ${FONT.code}`;
    ctx.fillStyle = isUv ? TINT.blueSoft : TINT.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(cell.age * 100)}%`, x0 + CELL_W - 1.6, y0 + CELL_H - 1.5);

    ctx.restore();
  }
}

export default function Garden({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const awake = useAwake('garden', active);
  const subscribeLight = useCallback(
    (onChange: () => void) => table.on('light', onChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const isUv = light === 'uv';

  const [selected, setSelected] = useState(0);
  const [generation, setGeneration] = useState(0);
  const [hud, setHud] = useState(() => ({ avgAge: 45, avgMoist: 34 }));

  const [initialCells] = useState(() => createInitialCells(0));
  const cellsRef = useRef<CellState[]>(initialCells);
  const printedCells = useRef<CellState[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedRef = useRef(selected);
  const isUvRef = useRef(isUv);

  const paint = useCallback((partial = false) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(Math.max(4, pxPerMm * dpr), 2400 / Math.max(FIG_W, FIG_H));
    const pxW = Math.max(1, Math.round(FIG_W * scale));
    const pxH = Math.max(1, Math.round(FIG_H * scale));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      partial = false;
      canvas.width = pxW;
      canvas.height = pxH;
    }
    const fontMetric = String(CELL_LABEL_MM * pxW / FIG_W);
    if (canvas.dataset.exhibitCanvasFont !== fontMetric) canvas.dataset.exhibitCanvasFont = fontMetric;
    ctx.setTransform(pxW / FIG_W, 0, 0, pxH / FIG_H, 0, 0);
    drawTray(ctx, cellsRef.current, selectedRef.current, isUvRef.current, partial ? printedCells.current : undefined);
    if (!partial) printedCells.current = cellsRef.current.slice();
    canvasPainted(canvas);
  }, [pxPerMm]);

  const syncHud = useCallback(() => {
    const list = cellsRef.current;
    const avgAge = Math.round((list.reduce((s, c) => s + c.age, 0) / list.length) * 100);
    const avgMoist = Math.round((list.reduce((s, c) => s + c.moisture, 0) / list.length) * 100);
    setHud((prev) => (prev.avgAge === avgAge && prev.avgMoist === avgMoist ? prev : { avgAge, avgMoist }));
  }, []);

  const waterCell = useCallback(
    (index: number) => {
      const cells = cellsRef.current;
      const cur = cells[index];
      if (!cur) return;
      const spec = SPECIMENS[index];
      if (reducedMotion) {
        // Under reduced motion, step immediately without continuous animation.
        const nextAge = Math.min(1, cur.age + spec.growthRate * 2.4 * (1 - cur.age));
        cells[index] = { ...cur, age: nextAge, moisture: 1, waterings: cur.waterings + 1, ripple: 0 };
      } else {
        cells[index] = { ...cur, moisture: 1, waterings: cur.waterings + 1, ripple: 0.02 };
      }
      setSelected(index);
      syncHud();
      paint();
    },
    [paint, reducedMotion, syncHud],
  );

  const waterAll = useCallback(() => {
    const cells = cellsRef.current;
    for (let i = 0; i < cells.length; i += 1) {
      const cur = cells[i];
      const spec = SPECIMENS[i];
      cells[i] = reducedMotion
        ? { ...cur, age: Math.min(1, cur.age + spec.growthRate * 2.4 * (1 - cur.age)), moisture: 1, waterings: cur.waterings + 1, ripple: 0 }
        : { ...cur, moisture: 1, waterings: cur.waterings + 1, ripple: 0.02 };
    }
    syncHud();
    paint();
  }, [paint, reducedMotion, syncHud]);

  const resow = useCallback(() => {
    const nextGen = generation + 1;
    setGeneration(nextGen);
    cellsRef.current = createInitialCells(nextGen);
    syncHud();
    paint();
  }, [generation, paint, syncHud]);

  // Repaint on zoom, selection, or light change.
  useEffect(() => {
    selectedRef.current = selected;
    isUvRef.current = isUv;
    paint();
  }, [isUv, paint, selected]);

  // Simulation loop: strictly pauses whenever `active` is false or `reducedMotion` is true.
  useEffect(() => {
    if (!awake || reducedMotion) return undefined;
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;

      let moving = false;
      const list = cellsRef.current;
      for (let i = 0; i < list.length; i += 1) {
        const c = list[i];
        if (c.moisture > 0.015 || c.ripple > 0) {
          list[i] = stepCell(c, SPECIMENS[i], dt);
          moving = true;
        }
      }

      if (moving) {
        if (pxPerMm >= 1) {
          paint();
          hudTimer += dt;
          if (hudTimer > 0.35) {
            hudTimer = 0;
            syncHud();
          }
        } else if (list.some((cell, i) => changedOnTable(printedCells.current[i], cell))) {
          paint(true);
        }
      }
      raf = requestAmbientFrame(frame);
    };

    raf = requestAmbientFrame(frame);
    return () => cancelAmbientFrame(raf);
  }, [awake, paint, pxPerMm, reducedMotion, syncHud]);

  const handleCanvasPointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      const box = event.currentTarget.getBoundingClientRect();
      const xMm = ((event.clientX - box.left) / Math.max(1, box.width)) * FIG_W;
      const yMm = ((event.clientY - box.top) / Math.max(1, box.height)) * FIG_H;
      const col = Math.max(0, Math.min(COLS - 1, Math.floor(xMm / (CELL_W + CELL_GAP))));
      const row = Math.max(0, Math.min(ROWS - 1, Math.floor(yMm / (CELL_H + CELL_GAP))));
      waterCell(row * COLS + col);
    },
    [waterCell],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); setSelected((s) => (s + 1) % 6); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); setSelected((s) => (s + 5) % 6); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setSelected((s) => (s + 3) % 6); }
      else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); waterCell(selected); }
      else if (event.key === 'w' || event.key === 'W') { event.preventDefault(); waterAll(); }
      else if (event.key === 'r' || event.key === 'R') { event.preventDefault(); resow(); }
    },
    [resow, selected, waterAll, waterCell],
  );

  const curSpec = SPECIMENS[selected];
  const ariaLabel = tx(
    {
      es: `Semillero botánico de 6 celdas, seleccionada ${curSpec.cellCode} ${curSpec.name.es}. Flechas para elegir celda, Enter o Espacio para regar, W para regar todo.`,
      en: `Six-cell botanical seed tray, selected ${curSpec.cellCode} ${curSpec.name.en}. Arrow keys to choose cell, Enter or Space to water, W to water all.`,
    },
    lang,
  );

  return (
    <div
      role="application"
      tabIndex={0}
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      style={{ userSelect: 'none', borderRadius: 0.6 * MM }}
    >
      <Card
        size="A6"
        landscape
        code="T3·04"
        title={{ es: 'Semillero botánico', en: 'Botanical seed tray' }}
        lang={lang}
        legend={
          <div
            className="hoja-card-readout"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 3 * MM,
              fontFamily: FONT.code,
              fontSize: pt(7) * MM,
            }}
          >
            <span>
              θ 137.508° · L-SYS · H₂O {hud.avgMoist}% · {hud.avgAge}%
            </span>
            <span style={{ display: 'flex', gap: 2 * MM }}>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); waterAll(); }}
                className="hoja-printed-tab"
              >
                {tx({ es: 'REGAR', en: 'WATER' }, lang)}
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); resow(); }}
                className="hoja-printed-tab"
              >
                {tx({ es: 'RESEMBRAR', en: 'RESOW' }, lang)}
              </button>
            </span>
          </div>
        }
      >
        <canvas
          ref={canvasRef}
          data-exhibit-target={tx({ es: 'Celdas del semillero', en: 'Seed tray cells' }, lang)}
          onPointerDown={handleCanvasPointerDown}
          style={{
            width: FIG_W * MM,
            height: FIG_H * MM,
            display: 'block',
            cursor: 'pointer',
          }}
        />
      </Card>
    </div>
  );
}
