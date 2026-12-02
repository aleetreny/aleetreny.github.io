import { useState, useRef } from 'react';
import type { ObjectProps } from '../types';
import { useObjectLight } from '../kit/useObjectLight';
import { buildCaf2UnitCell, buildFluoriteFaces, rotateVec3, type Vec3 } from './model';
import '../kit/blueprint.css';

const CUBE = buildFluoriteFaces(0).filter((face) => face.kind === 'cap-outer');
const OCTAHEDRON = buildFluoriteFaces(1);
const CELL = buildCaf2UnitCell();
const MODES = {
  cube: { es: 'Cubo', en: 'Cube' },
  octa: { es: 'Exfoliar', en: 'Cleave' },
  lattice: { es: 'Red CaF₂', en: 'CaF₂ cell' },
};
type Mode = keyof typeof MODES;
const CORNERS: Vec3[] = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const ACTIVATORS: Vec3[] = [[-.47, .03, .62], [.2, -.44, .43], [.36, .28, .25], [-.41, -.38, .18]];

function fluoriteProjection(yaw: number, pitch: number, mode: Mode, uv: boolean, activated: boolean) {
  const rotate = (point: Vec3) => rotateVec3(point, yaw, pitch);
  const point = (p: Vec3, scale = 19) => [p[0] * scale, p[1] * scale] as const;
  const polygon = (verts: Vec3[], scale = 19) => verts.map((v) => point(v, scale).join(',')).join(' ');
  const corners = CORNERS.map(rotate);
  const wire = (scale: number) => <g fill="none" stroke="var(--bp-blue)" strokeWidth=".3" strokeDasharray="1 1.4">
    {EDGES.map(([a, b]) => {
      const [x1, y1] = point(corners[a], scale);
      const [x2, y2] = point(corners[b], scale);
      return <line key={`${a}/${b}`} {...{ x1, x2, y1, y2 }} />;
    })}
  </g>;
  if (mode === 'lattice') {
    const ions = CELL.sites.map(({ pos, ion }) => ({ p: rotate(pos), ion }));
    return <>
      {wire(19)}
      <g stroke="var(--bp-blue)" strokeWidth=".35">
        {CELL.bonds.map(([a, b]) => {
          const [x1, y1] = point(ions[a].p, 28.7);
          const [x2, y2] = point(ions[b].p, 28.7);
          return <line key={`${a}/${b}`} {...{ x1, y1, x2, y2 }} />;
        })}
      </g>
      {ions.map(({ ion, p }, i) => ({ ion, p, i })).sort((a, b) => a.p[2] - b.p[2]).map(({ ion, p, i }) => {
        const [cx, cy] = point(p, 28.7);
        return <circle key={i} cx={cx} cy={cy} r={ion === 'Ca' ? 2.3 : 1.5}
          fill={ion === 'Ca' ? 'var(--bp-blue)' : 'var(--bp-paper)'} stroke="var(--bp-ink)" strokeWidth=".34" />;
      })}
    </>;
  }

  const faces = (mode === 'cube' ? CUBE : OCTAHEDRON).map(({ verts, normal }, i) => {
    const n = rotate(normal);
    const projected = verts.map(rotate);
    return { projected, n, i };
  }).filter(({ n }) => n[2] > 0);
  return <>
    {mode === 'octa' && wire(19)}
    {faces.map(({ projected, n, i }) => {
      const tint = .14 + .24 * (1 + n[0] + n[1]) / 2;
      return <g key={i}>
        <polygon points={polygon(projected)} fill="var(--bp-paper)" stroke="var(--bp-ink)" strokeWidth=".55" />
        <polygon points={polygon(projected)} fill="var(--bp-blue)" opacity={tint} />
        {mode === 'cube' && [.6, .78, .9].map((fraction) => {
          const centre = projected.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
          const inner = projected.map((p): Vec3 => [0, 1, 2].map((axis) => centre[axis] + (p[axis] - centre[axis]) * fraction) as [number, number, number]);
          return <polygon key={fraction} points={polygon(inner)} fill="none" stroke="var(--bp-blue)" strokeWidth=".26" opacity=".65" />;
        })}
      </g>;
    })}
    {uv && activated && mode === 'cube' && ACTIVATORS.map((p, i) => {
      const [cx, cy] = point(rotate(p));
      return <g key={i} fill="var(--bp-accent)">
        <circle cx={cx} cy={cy} r="3.5" opacity=".23" />
        <circle cx={cx} cy={cy} r="1.6" />
      </g>;
    })}
  </>;
}

export default function FluoriteSpecimen({ lang, active, table }: ObjectProps) {
  const es = lang === 'es';
  const uv = useObjectLight(table);
  const [mode, setMode] = useState<Mode>('cube');
  const [activated, setActivated] = useState(true);
  const [orientation, setOrientation] = useState({ yaw: .62, pitch: -.48 });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const rotate = (yaw: number, pitch: number) => setOrientation((o) => ({
    yaw: o.yaw + yaw, pitch: Math.max(-1.4, Math.min(1.4, o.pitch + pitch)),
  }));
  return <div className="hoja-blueprint" data-uv={uv || undefined}>
    <svg className="bp-grid" width="100%" height="80%" viewBox="0 0 96 91.2"
      role="img" tabIndex={active ? 0 : undefined}
      aria-label={es ? 'Fluorita. Arrastra o gira con las flechas.' : 'Fluorite. Drag or turn with arrow keys.'}
      style={{ touchAction: 'none', cursor: active ? 'grab' : undefined }}
      onPointerDown={(event) => {
        if (!active || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const last = drag.current;
        if (!active || last?.id !== event.pointerId) return;
        rotate((event.clientX - last.x) * .012, (event.clientY - last.y) * .012);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={(event) => {
        const move = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.25], ArrowDown: [0, .25] }[event.key];
        if (!active || !move) return;
        event.preventDefault();
        rotate(move[0], move[1]);
      }}>
      <text x="5" y="8" className="bp-title">{es ? 'Fluorita' : 'Fluorite'} · CaF₂</text>
      <text x="91" y="8" textAnchor="end">{mode === 'octa' ? '{111}' : mode === 'cube' ? '{100}' : 'Fm3̄m'}</text>
      <g transform="translate(48 45)">{fluoriteProjection(orientation.yaw, orientation.pitch, mode, uv, activated)}</g>
      <rect x="4" y="80" width="88" height="8" fill="var(--bp-paper)" stroke="var(--bp-ink)" strokeWidth=".25" />
      <text x="6" y="85.4">
        {mode === 'octa' ? (es ? '8 caras triangulares · 4 orientaciones' : '8 triangular faces · 4 orientations')
          : mode === 'lattice' ? (es ? 'Ca²⁺ lleno · F⁻ hueco' : 'Ca²⁺ solid · F⁻ hollow')
            : uv ? (activated ? (es ? 'Eu²⁺ · emite con UV' : 'Eu²⁺ · emits under UV') : (es ? 'Muestra sin activador' : 'Sample without activator'))
              : (es ? 'Cubo de crecimiento · 6 caras' : 'Growth cube · 6 faces')}
      </text>
    </svg>
    <div className="bp-controls">
      {uv && mode === 'cube' && <div className="bp-row">
        <button type="button" disabled={!active} onClick={() => setActivated(!activated)}>
          {activated ? (es ? 'Quitar Eu²⁺' : 'Remove Eu²⁺') : (es ? 'Añadir Eu²⁺' : 'Add Eu²⁺')}
        </button>
      </div>}
      <div className="bp-row">
        {(Object.keys(MODES) as Mode[]).map((id) =>
          <button type="button" key={id} disabled={!active} aria-pressed={id === mode} onClick={() => setMode(id)}>
            {MODES[id][lang]}
          </button>)}
        <button type="button" disabled={!active} onClick={() => rotate(Math.PI / 6, 0)}>
          {es ? 'Girar' : 'Turn'}
        </button>
      </div>
    </div>
  </div>;
}
