// Technical-drawing dimension lines, the way every object shows its measure.
//
// Drawn in navy hairline (0.18 mm) with filled arrowheads, the label set in
// JetBrains Mono at 6 pt, centred on the dimension line and lifted off it.
// Coordinates are the object's own millimetres; the SVG is laid over the
// object at world scale (1 mm = MM px).

import { memo } from 'react';
import { FONT, INK, MM, PAPER, pt } from '../../tokens';
import type { Dimension } from '../types';

const HAIR = 0.18;
const ARROW = 1.6;
const EXT_GAP = 0.8;
const EXT_OVER = 1.4;

function arrowHead(x: number, y: number, ux: number, uy: number) {
  const px = -uy;
  const py = ux;
  const w = ARROW * 0.32;
  return `M${x},${y} L${x - ux * ARROW + px * w},${y - uy * ARROW + py * w} L${x - ux * ARROW - px * w},${y - uy * ARROW - py * w} Z`;
}

function Label({ x, y, angle, text }: { x: number; y: number; angle: number; text: string }) {
  const size = pt(6);
  let deg = (angle * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  if (deg < -90) deg += 180;
  return (
    <g transform={`translate(${x} ${y}) rotate(${deg})`}>
      <text
        y={-0.9}
        textAnchor="middle"
        fontFamily={FONT.code}
        fontSize={size}
        fill={INK.navy}
        stroke={PAPER}
        strokeWidth={0.9}
        paintOrder="stroke"
      >
        {text}
      </text>
    </g>
  );
}

function Linear({ d }: { d: Extract<Dimension, { kind: 'linear' }> }) {
  const [x1, y1] = d.from;
  const [x2, y2] = d.to;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const nx = -uy;
  const ny = ux;
  const a = { x: x1 + nx * d.offset, y: y1 + ny * d.offset };
  const b = { x: x2 + nx * d.offset, y: y2 + ny * d.offset };
  const s = Math.sign(d.offset) || 1;
  return (
    <g>
      <path
        d={`M${x1 + nx * EXT_GAP * s},${y1 + ny * EXT_GAP * s} L${a.x + nx * EXT_OVER * s},${a.y + ny * EXT_OVER * s}
            M${x2 + nx * EXT_GAP * s},${y2 + ny * EXT_GAP * s} L${b.x + nx * EXT_OVER * s},${b.y + ny * EXT_OVER * s}
            M${a.x},${a.y} L${b.x},${b.y}`}
        stroke={INK.navy}
        strokeWidth={HAIR}
        fill="none"
      />
      <path d={`${arrowHead(a.x, a.y, -ux, -uy)} ${arrowHead(b.x, b.y, ux, uy)}`} fill={INK.navy} />
      <Label x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} angle={Math.atan2(uy, ux)} text={d.label} />
    </g>
  );
}

function Radial({ d }: { d: Extract<Dimension, { kind: 'diameter' | 'radius' }> }) {
  const [cx, cy] = d.centre;
  const ux = Math.cos(d.angle);
  const uy = Math.sin(d.angle);
  const end = { x: cx + ux * d.r, y: cy + uy * d.r };
  const start = d.kind === 'diameter' ? { x: cx - ux * d.r, y: cy - uy * d.r } : { x: cx, y: cy };
  return (
    <g>
      <path d={`M${start.x},${start.y} L${end.x},${end.y}`} stroke={INK.navy} strokeWidth={HAIR} />
      <path
        d={`${arrowHead(end.x, end.y, ux, uy)}${d.kind === 'diameter' ? ` ${arrowHead(start.x, start.y, -ux, -uy)}` : ''}`}
        fill={INK.navy}
      />
      {d.kind === 'radius' && <circle cx={cx} cy={cy} r={0.35} fill={INK.navy} />}
      <Label x={(start.x + end.x) / 2} y={(start.y + end.y) / 2} angle={d.angle} text={d.label} />
    </g>
  );
}

export const Dimensions = memo(function Dimensions({ dims, w, h, visible }: { dims: Dimension[]; w: number; h: number; visible: boolean }) {
  const pad = 12;
  return (
    <svg
      aria-hidden
      width={(w + pad * 2) * MM}
      height={(h + pad * 2) * MM}
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
      style={{
        position: 'absolute',
        left: -pad * MM,
        top: -pad * MM,
        pointerEvents: 'none',
        overflow: 'visible',
        opacity: visible ? 1 : 0,
        transition: 'opacity 220ms ease',
      }}
    >
      {dims.map((d, i) => (d.kind === 'linear' ? <Linear key={i} d={d} /> : <Radial key={i} d={d} />))}
    </svg>
  );
});
