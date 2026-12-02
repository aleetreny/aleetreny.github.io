import { useId, useRef, useState, type PointerEvent } from 'react';
import type { ObjectProps } from '../types';
import { useObjectLight } from '../kit/useObjectLight';
import {
  DEFAULT_ALPHA_DEG, MAX_ALPHA_DEG, MIN_ALPHA_DEG, WING_W, evaluateWingAero,
} from './model';
import '../kit/blueprint.css';

const CHORD = 65;
const PIVOT = { x: 53, y: 36 };
type Pt = { x: number; y: number };

function profile(alpha: number) {
  const theta = alpha * Math.PI / 180;
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  const surface = (side: number) => Array.from({ length: 41 }, (_, i) => {
    const x = (1 - Math.cos(i * Math.PI / 40)) / 2;
    // NACA thickness distribution with a closed trailing edge and a simple
    // mean camber line. This is a teaching section, not a measured swift foil.
    const thickness = 0.55 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2
      + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const u = (x - 0.25) * CHORD;
    const v = -(0.15 * x * (1 - x) + side * thickness) * CHORD;
    return { x: PIVOT.x + u * cos - v * sin, y: PIVOT.y + u * sin + v * cos };
  });
  return [...surface(1), ...surface(-1).reverse()];
}

function path(points: Pt[]) {
  return points.map(({ x, y }, i) => `${i ? 'L' : 'M'} ${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
}

function streamline(outline: Pt[], side: -1 | 1, lane: number, alpha: number, separation: number) {
  const leading = Math.min(...outline.map(({ x }) => x));
  const trailing = Math.max(...outline.map(({ x }) => x));
  const first = outline.find((p) => p.x === leading)!;
  const last = outline.find((p) => p.x === trailing)!;
  const offset = 1.9 + lane * 3.65;
  const entry = 35 + side * (3.7 + lane * 3.65);
  return Array.from({ length: 132 }, (_, i) => {
    const x = 8 + i;
    const wake = 1 - Math.exp(-Math.max(0, x - trailing) / 21);
    const spread = side === -1 ? 13 * separation * Math.exp(-(((x - 91) / 30) ** 2)) : 0;
    const intersections = outline.flatMap((a, j) => {
      const b = outline[(j + 1) % outline.length];
      if (x < Math.min(a.x, b.x) || x >= Math.max(a.x, b.x)) return [];
      return [a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)];
    });
    let y;
    if (x < leading) {
      y = entry + (first.y + side * offset - entry) * Math.exp((x - leading) / 9);
    } else if (x >= trailing) {
      y = last.y + side * offset + wake * (35 - last.y + alpha * 0.15);
    } else {
      y = (side < 0 ? Math.min(...intersections) : Math.max(...intersections)) + side * offset;
    }
    return { x, y: y - spread };
  });
}

export default function BirdWing({ lang, active, table }: ObjectProps) {
  const es = lang === 'es';
  const uv = useObjectLight(table);
  const arrow = useId();
  const [alpha, setAlpha] = useState(DEFAULT_ALPHA_DEG);
  const [alula, setAlula] = useState(false);
  const drag = useRef<{ id: number; y: number; alpha: number; scale: number } | null>(null);
  const aero = evaluateWingAero(alpha, alula);
  const outline = profile(alpha);
  const leading = outline[0];
  const trailing = outline[40];
  const liftY = 47 - Math.max(-3, Math.min(23, aero.cl * 16));
  const onDrag = (event: PointerEvent<SVGSVGElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const next = Math.round(start.alpha + (start.y - event.clientY) / start.scale * .73);
    setAlpha(Math.max(MIN_ALPHA_DEG, Math.min(MAX_ALPHA_DEG, next)));
  };

  return <div className="hoja-blueprint" data-uv={uv || undefined}>
    <svg className="bp-grid" width="100%" height="69%" viewBox="0 0 148 59.34" role="img"
      aria-label={es ? 'Perfil de ala y flujo de aire' : 'Wing cross-section and airflow'}
      data-exhibit-target={active ? (es ? 'Arrastrar el perfil' : 'Drag the wing section') : undefined}
      style={{ touchAction: 'none', cursor: active ? 'ns-resize' : undefined }}
      onPointerDown={(event) => {
        if (!active || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, y: event.clientY, alpha,
          scale: event.currentTarget.getBoundingClientRect().width / WING_W };
      }}
      onPointerMove={onDrag}
      onLostPointerCapture={() => { drag.current = null; }}>
      <defs>
        <marker id={arrow} viewBox="0 0 6 6" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0 0 L6 3 L0 6 Z" fill="context-stroke" />
        </marker>
      </defs>
      <text x="6" y="8" className="bp-title">{es ? 'Ala de vencejo · sección' : 'Swift wing · section'}</text>
      <text x="142" y="8" textAnchor="end">{es ? 'Flujo esquemático' : 'Schematic flow'}</text>
      <g fill="none" stroke="var(--bp-blue)" strokeWidth=".36">
        {([-1, 1] as const).flatMap((side) => [0, 1, 2].map((lane) =>
          <path key={`${side}/${lane}`} d={path(streamline(outline, side, lane, alpha, aero.separation))}
            markerEnd={`url(#${arrow})`} />))}
        {aero.stalled && <path strokeWidth=".58" strokeDasharray="1.5 1"
          d={path(streamline(outline, -1, 0, alpha, aero.separation * .45).slice(55, 112))} />}
      </g>
      <path d={`${path(outline)} Z`} fill="var(--bp-paper)" stroke="var(--bp-ink)" strokeWidth=".68" />
      <path d={`M ${leading.x} ${leading.y} L ${trailing.x} ${trailing.y} H ${trailing.x - 21}`}
        fill="none" stroke="var(--bp-ink)" strokeWidth=".4" strokeDasharray={uv ? '0' : '1.3 1.2'} />
      {alula && <path d={`M ${leading.x - 3} ${leading.y - .8} q 2 -4 8 -4.7`}
        fill="none" stroke="var(--bp-blue)" strokeWidth="1.1" />}
      <path d={`M 116 47 V ${liftY}`} stroke="var(--bp-ink)" strokeWidth="1" markerEnd={`url(#${arrow})`} />
      <text x="119" y="49">Cₗ</text>
      <rect x="6" y="51" width={aero.stalled ? 45 : 35} height="7" fill="var(--bp-paper)" stroke="var(--bp-ink)" strokeWidth=".25" />
      <text x="8" y="55.8">{aero.stalled ? (es ? 'Pérdida · flujo separado' : 'Stall · separated flow')
        : (es ? 'Flujo adherido' : 'Attached flow')}</text>
    </svg>
    <div className="bp-controls">
      <label className="bp-row"><span>{es ? 'Ángulo de ataque' : 'Angle of attack'}</span>
        <input type="range" disabled={!active} min={MIN_ALPHA_DEG} max={MAX_ALPHA_DEG} step="1" value={alpha}
          onChange={(event) => setAlpha(event.currentTarget.valueAsNumber)} />
        <output>{alpha}°</output>
      </label>
      <div className="bp-row">
        <button disabled={!active} type="button" aria-pressed={alula} onClick={() => setAlula(!alula)}>
          {alula ? (es ? 'Álula abierta' : 'Alula open') : (es ? 'Álula cerrada' : 'Alula closed')}
        </button>
        <output style={{ flex: 1 }}>Cₗ {aero.cl.toFixed(2)} · Cᴅ {aero.cd.toFixed(2)}</output>
      </div>
    </div>
  </div>;
}
