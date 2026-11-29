import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { mulberry32 } from '../../../lib/world/rng';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { centroid, delaunay, voronoi, type Point } from './geometry';
import { meta } from './meta';

const W = cardLayout('A7').figure.w;
const H = 65;
const MAX_SEEDS = 32;
const DOT = 1.25;
const button = {
  border: `${0.25 * MM}px solid ${INK.navy}`,
  padding: `${0.45 * MM}px ${1.4 * MM}px`,
  font: `${pt(6) * MM}px ${FONT.text}`,
  color: INK.navy,
  background: PAPER,
  cursor: 'pointer',
} as const;

const inside = ({ x, y }: Point): Point => ({
  x: Math.max(1.5, Math.min(W - 1.5, x)),
  y: Math.max(1.5, Math.min(H - 1.5, y)),
});
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function initialSeeds() {
  const random = mulberry32(1908);
  const seeds: Point[] = [];
  while (seeds.length < 14) {
    const p = { x: 4 + random() * (W - 8), y: 4 + random() * (H - 8) };
    if (seeds.every((q) => gap(p, q) >= 6)) seeds.push(p);
  }
  return seeds;
}

export default function VoronoiCard({ lang, pxPerMm, active }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<number | null>(null);
  const [seeds, setSeeds] = useState(initialSeeds);
  const [selected, select] = useState(0);
  const [dual, setDual] = useState(true);
  const [steps, setSteps] = useState(0);
  const ratio = Math.min(16, pxPerMm * (window.devicePixelRatio || 1));
  const plotLabel = tx({
    es: 'Semillas de Voronoi. Flechas para mover, Intro para añadir, Supr para borrar y corchetes para seleccionar.',
    en: 'Voronoi seeds. Arrow keys move, Enter adds, Delete removes, and brackets select.',
  }, lang);

  const draw = useCallback(() => {
    const start = performance.now();
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    ctx.setTransform(el.width / W, 0, 0, el.height / H, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    const cells = voronoi(seeds, W, H);
    for (const [i, polygon] of cells.entries()) {
      if (!polygon.length) continue;
      ctx.beginPath();
      ctx.moveTo(polygon[0].x, polygon[0].y);
      for (const p of polygon.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      if (i === selected || i % 3 === 1) {
        ctx.fillStyle = i === selected ? TINT.selectedSoft : TINT.paperSoft;
        ctx.fill();
      }
      ctx.lineWidth = 0.25;
      ctx.strokeStyle = INK.navy;
      ctx.stroke();
    }
    if (dual) {
      ctx.beginPath();
      for (const [a, b] of delaunay(seeds).edges) {
        ctx.moveTo(seeds[a].x, seeds[a].y);
        ctx.lineTo(seeds[b].x, seeds[b].y);
      }
      ctx.strokeStyle = INK.blue;
      ctx.setLineDash([1, 0.95]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const [i, p] of seeds.entries()) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, i === selected ? DOT : 0.78, 0, Math.PI * 2);
      ctx.fillStyle = i === selected ? INK.lime : INK.blue;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.stroke();
    }
    ctx.strokeStyle = INK.navy;
    ctx.strokeRect(0.125, 0.125, W - 0.25, H - 0.25);
    performance.measure('hoja:s2:voronoi', { start });
    performance.clearMeasures('hoja:s2:voronoi');
  }, [seeds, selected, dual]);

  useEffect(draw, [draw, ratio]);

  const local = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return inside({ x: (event.clientX - box.left) * W / box.width, y: (event.clientY - box.top) * H / box.height });
  };
  const move = (i: number, p: Point) => {
    const next = inside(p);
    setSeeds((points) => points.some((q, j) => i !== j && gap(q, next) < 1.8)
      ? points
      : points.map((q, j) => i === j ? next : q));
  };
  const add = (p: Point) => {
    if (seeds.length >= MAX_SEEDS) return false;
    select(seeds.length);
    setSeeds([...seeds, p]);
    return true;
  };
  const addWithKeyboard = () => {
    for (let y = 6; y < H; y += 7) {
      for (let x = 6; x < W; x += 7) {
        const p = { x, y };
        if (seeds.every((q) => gap(p, q) > 4)) { add(p); return; }
      }
    }
  };

  return (
    <Card size="A7" code="S2·02" title={meta.name} lang={lang} legend={tx({
      es: 'Línea continua · celda   /   Línea discontinua · Delaunay',
      en: 'Solid line · cell   /   Dashed line · Delaunay',
    }, lang)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 * MM, paddingTop: 2 * MM, color: INK.navy }}>
        <canvas
          ref={canvas}
          width={Math.max(1, Math.round(W * ratio))}
          height={Math.max(1, Math.round(H * ratio))}
          style={{ width: W * MM, height: H * MM, touchAction: 'none', cursor: 'crosshair' }}
          tabIndex={0}
          aria-label={plotLabel}
          data-nodrag
          onPointerDown={(event) => {
            if (!active || event.button !== 0 || !event.isPrimary) return;
            event.stopPropagation();
            event.currentTarget.focus({ preventScroll: true });
            const p = local(event);
            const nearest = seeds.reduce((best, q, i) => gap(q, p) < gap(seeds[best], p) ? i : best, 0);
            if (gap(seeds[nearest], p) < 3) { select(nearest); drag.current = nearest; }
            else if (add(p)) drag.current = seeds.length;
            if (drag.current !== null) event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (active && event.isPrimary && drag.current !== null) move(drag.current, local(event));
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onKeyDown={(event) => {
            if (!active || event.altKey || event.metaKey || event.ctrlKey) return;
            const p = seeds[selected];
            const step = event.shiftKey ? 4 : 1;
            switch (event.key) {
              case 'ArrowLeft': move(selected, { ...p, x: p.x - step }); break;
              case 'ArrowRight': move(selected, { ...p, x: p.x + step }); break;
              case 'ArrowUp': move(selected, { ...p, y: p.y - step }); break;
              case 'ArrowDown': move(selected, { ...p, y: p.y + step }); break;
              case '[': select((selected + seeds.length - 1) % seeds.length); break;
              case ']': select((selected + 1) % seeds.length); break;
              case 'Enter': addWithKeyboard(); break;
              case 'Delete':
              case 'Backspace':
                if (seeds.length > 1) {
                  setSeeds(seeds.filter((_, i) => i !== selected));
                  select(Math.min(selected, seeds.length - 2));
                }
                break;
              default: return;
            }
            event.preventDefault();
            event.stopPropagation();
          }}
        />
        <div data-nodrag style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: MM }}>
          <output aria-label={tx({ es: 'Semillas y pasos de Lloyd', en: 'Sites and Lloyd steps' }, lang)}
            style={{ fontFamily: FONT.code, fontSize: pt(6) * MM }}>n {seeds.length} · k {steps}</output>
          <div style={{ display: 'flex', gap: MM, fontSize: pt(6) * MM }}>
            <button type="button" aria-pressed={dual} style={{ ...button, background: dual ? INK.lime : PAPER }} onClick={() => setDual(!dual)}>{tx({ es: 'Dual', en: 'Dual' }, lang)}</button>
            <button type="button" style={button} onClick={() => {
              setSeeds(voronoi(seeds, W, H).map((polygon, i) => centroid(polygon) ?? seeds[i]));
              setSteps(steps + 1);
            }}>Lloyd +1</button>
          </div>
        </div>
      </div>
    </Card>
  );
}
