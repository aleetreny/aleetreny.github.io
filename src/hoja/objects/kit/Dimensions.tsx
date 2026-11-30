// Technical-drawing dimension lines, the way every object shows its measure.
//
// Drawn in navy hairline (0.18 mm) with filled arrowheads, the label set in
// JetBrains Mono at 6 pt, centred on the dimension line and lifted off it.
// Coordinates are the object's own millimetres; the SVG is laid over the
// object at world scale (1 mm = MM px). Circular diameters are always
// dimensioned outside the circle with tangent extension lines, never across it.

import { memo } from 'react';
import { FONT, INK, MM, PAPER, pt } from '../../tokens';
import type { Dimension } from '../types';

const HAIR = 0.25;
const ARROW = 1.6;
const EXT_GAP = 0.8;
const EXT_OVER = 1.4;
export const DIAMETER_OFFSET = 5;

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

export function linearGeometry(d: Extract<Dimension, { kind: 'linear' }>) {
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
  const extensions = [
    [{ x: x1 + nx * EXT_GAP * s, y: y1 + ny * EXT_GAP * s }, { x: a.x + nx * EXT_OVER * s, y: a.y + ny * EXT_OVER * s }],
    [{ x: x2 + nx * EXT_GAP * s, y: y2 + ny * EXT_GAP * s }, { x: b.x + nx * EXT_OVER * s, y: b.y + ny * EXT_OVER * s }],
  ] as const;
  return { a, b, ux, uy, segments: [[a, b], ...extensions] as const };
}

function Linear({ d }: { d: Extract<Dimension, { kind: 'linear' }> }) {
  const { a, b, ux, uy, segments } = linearGeometry(d);
  return (
    <g>
      <path
        d={segments.map(([start, end]) => `M${start.x},${start.y} L${end.x},${end.y}`).join(' ')}
        stroke={INK.navy}
        strokeWidth={HAIR}
        fill="none"
      />
      <path d={`${arrowHead(a.x, a.y, -ux, -uy)} ${arrowHead(b.x, b.y, ux, uy)}`} fill={INK.navy} />
      <Label x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} angle={Math.atan2(uy, ux)} text={d.label} />
    </g>
  );
}

/** Tangent-parallel external geometry for a circular diameter dimension.
 *  Every segment lies strictly outside the circle of radius `d.r`. */
export function diameterGeometry(d: Extract<Dimension, { kind: 'diameter' }>) {
  const [cx, cy] = d.centre;
  const ox = Math.cos(d.angle);
  const oy = Math.sin(d.angle);
  const tx = -oy;
  const ty = ox;
  const standOff = d.r + (d.offset ?? DIAMETER_OFFSET);
  const p1 = { x: cx - tx * d.r, y: cy - ty * d.r };
  const p2 = { x: cx + tx * d.r, y: cy + ty * d.r };
  const a = { x: p1.x + ox * standOff, y: p1.y + oy * standOff };
  const b = { x: p2.x + ox * standOff, y: p2.y + oy * standOff };
  const ext1Start = { x: p1.x + ox * EXT_GAP, y: p1.y + oy * EXT_GAP };
  const ext1End = { x: a.x + ox * EXT_OVER, y: a.y + oy * EXT_OVER };
  const ext2Start = { x: p2.x + ox * EXT_GAP, y: p2.y + oy * EXT_GAP };
  const ext2End = { x: b.x + ox * EXT_OVER, y: b.y + oy * EXT_OVER };
  return { ox, oy, tx, ty, a, b, ext1Start, ext1End, ext2Start, ext2End, lineAngle: Math.atan2(ty, tx) };
}

function Diameter({ d }: { d: Extract<Dimension, { kind: 'diameter' }> }) {
  const g = diameterGeometry(d);
  return (
    <g>
      <path
        d={`M${g.ext1Start.x},${g.ext1Start.y} L${g.ext1End.x},${g.ext1End.y}
            M${g.ext2Start.x},${g.ext2Start.y} L${g.ext2End.x},${g.ext2End.y}
            M${g.a.x},${g.a.y} L${g.b.x},${g.b.y}`}
        stroke={INK.navy}
        strokeWidth={HAIR}
        fill="none"
      />
      <path d={`${arrowHead(g.a.x, g.a.y, -g.tx, -g.ty)} ${arrowHead(g.b.x, g.b.y, g.tx, g.ty)}`} fill={INK.navy} />
      <Label x={(g.a.x + g.b.x) / 2} y={(g.a.y + g.b.y) / 2} angle={g.lineAngle} text={d.label} />
    </g>
  );
}

function Radius({ d }: { d: Extract<Dimension, { kind: 'radius' }> }) {
  const [cx, cy] = d.centre;
  const ox = Math.cos(d.angle);
  const oy = Math.sin(d.angle);
  const rim = { x: cx + ox * d.r, y: cy + oy * d.r };
  const lead = d.offset ?? 7;
  const outer = { x: rim.x + ox * lead, y: rim.y + oy * lead };
  return (
    <g>
      <path d={`M${rim.x},${rim.y} L${outer.x},${outer.y}`} stroke={INK.navy} strokeWidth={HAIR} fill="none" />
      <path d={arrowHead(rim.x, rim.y, -ox, -oy)} fill={INK.navy} />
      <Label x={(rim.x + outer.x) / 2} y={(rim.y + outer.y) / 2} angle={d.angle} text={d.label} />
    </g>
  );
}

export const Dimensions = memo(function Dimensions({ dims, w, h, visible }: { dims: Dimension[]; w: number; h: number; visible: boolean }) {
  const pad = 12;
  return (
    <svg
      aria-hidden
      data-object-dimensions
      data-show={visible ? '' : undefined}
      width={(w + pad * 2) * MM}
      height={(h + pad * 2) * MM}
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
      style={{
        position: 'absolute',
        left: -pad * MM,
        top: -pad * MM,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      {dims.map((d, i) => (
        d.kind === 'linear' ? <Linear key={i} d={d} />
          : d.kind === 'diameter' ? <Diameter key={i} d={d} />
            : <Radius key={i} d={d} />
      ))}
    </svg>
  );
});
