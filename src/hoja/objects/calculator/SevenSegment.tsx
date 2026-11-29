// Exact bevelled seven-segment LCD renderer in SVG millimetres.
//
// Digits are drawn as seven mitred hexagonal crystal polygons plus a dedicated
// decimal point per cell (matching real hardware LCDs where '.' shares a cell
// with the preceding digit). Backlight ON uses INK.lime; OFF uses TINT.paperSoft.

import { FONT, INK, PAPER, TINT, pt } from '../../tokens';
import type { CalcOp } from './engine';

type SegMask = number; // bits: a=1, b=2, c=4, d=8, e=16, f=32, g=64

const GLYPHS: Record<string, SegMask> = {
  '0': 1 | 2 | 4 | 8 | 16 | 32,
  '1': 2 | 4,
  '2': 1 | 2 | 8 | 16 | 64,
  '3': 1 | 2 | 4 | 8 | 64,
  '4': 2 | 4 | 32 | 64,
  '5': 1 | 4 | 8 | 32 | 64,
  '6': 1 | 4 | 8 | 16 | 32 | 64,
  '7': 1 | 2 | 4,
  '8': 1 | 2 | 4 | 8 | 16 | 32 | 64,
  '9': 1 | 2 | 4 | 8 | 32 | 64,
  '-': 64,
  E: 1 | 8 | 16 | 32 | 64,
  r: 16 | 64,
  A: 1 | 2 | 4 | 16 | 32 | 64,
  b: 4 | 8 | 16 | 32 | 64,
  C: 1 | 8 | 16 | 32,
  ' ': 0,
};

// Symmetric upright cell geometry (4.20 × 8.80 mm) with exact 45° mitred
// hexagonal ends and uniform 0.16 mm optical gaps. Wrapped in skewX(-5) for
// authentic reflective-LCD italic slant so every junction aligns to the micron.
const SEG_POLYS: readonly { bit: number; points: string }[] = [
  // a (top horizontal)
  { bit: 1, points: '0.56,0.08 3.64,0.08 3.18,0.82 1.02,0.82' },
  // b (upper right vertical)
  { bit: 2, points: '3.78,0.22 4.14,0.62 4.14,3.96 3.74,4.28 3.34,3.88 3.34,0.96' },
  // c (lower right vertical)
  { bit: 4, points: '3.74,4.52 4.14,4.84 4.14,8.18 3.78,8.58 3.34,7.84 3.34,4.92' },
  // d (bottom horizontal)
  { bit: 8, points: '1.02,7.98 3.18,7.98 3.64,8.72 0.56,8.72' },
  // e (lower left vertical)
  { bit: 16, points: '0.46,4.52 0.86,4.92 0.86,7.84 0.42,8.58 0.06,8.18 0.06,4.84' },
  // f (upper left vertical)
  { bit: 32, points: '0.42,0.22 0.86,0.96 0.86,3.88 0.46,4.28 0.06,3.96 0.06,0.62' },
  // g (middle horizontal)
  { bit: 64, points: '0.62,4.40 1.00,4.02 3.20,4.02 3.58,4.40 3.20,4.78 1.00,4.78' },
];

type Cell = { mask: SegMask; dot: boolean };

function parseCells(text: string, count: number): Cell[] {
  const parsed: Cell[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '.') {
      if (parsed.length > 0) {
        parsed[parsed.length - 1].dot = true;
      } else {
        parsed.push({ mask: GLYPHS['0'], dot: true });
      }
      continue;
    }
    parsed.push({ mask: GLYPHS[ch] ?? 0, dot: false });
  }
  const trimmed = parsed.slice(-count);
  const pad = Math.max(0, count - trimmed.length);
  return [...Array.from({ length: pad }, () => ({ mask: 0, dot: false })), ...trimmed];
}

export function SevenSegment({
  x,
  y,
  w,
  h,
  value,
  tape,
  activeOp,
  backlight,
  base13,
  hintBase13,
  onToggleBase13,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  value: string;
  tape: string;
  activeOp: CalcOp | null;
  backlight: boolean;
  base13: boolean;
  hintBase13: boolean;
  onToggleBase13: () => void;
}) {
  const CELL_COUNT = 10;
  const cells = parseCells(value, CELL_COUNT);
  const ghostOpacity = backlight ? 0.095 : 0.12;
  const screenBg = backlight ? INK.lime : TINT.paperSoft;
  const cellPitch = 5.15;
  const startX = x + w - 2.8 - CELL_COUNT * cellPitch;
  const digitY = y + 9.4;

  return (
    <g>
      {/* Recessed dark bezel surround */}
      <rect
        x={x - 0.8}
        y={y - 0.8}
        width={w + 1.6}
        height={h + 1.6}
        rx={1.8}
        fill={INK.navy}
      />
      {/* LCD glass backplate */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={1.1}
        fill={screenBg}
        stroke={INK.navy}
        strokeWidth={0.25}
      />
      {/* Subtle top-left inner shadow inside recessed screen */}
      <path
        d={`M${x + 0.5} ${y + h - 0.6} V${y + 0.5} H${x + w - 0.6}`}
        fill="none"
        stroke={INK.navy}
        strokeOpacity={backlight ? 0.14 : 0.16}
        strokeWidth={0.65}
      />

      {/* Top annunciator strip: base indicator, active operator, expression tape */}
      <g>
        {/* Subtle Base-13 discovery indicator */}
        {(base13 || hintBase13) && (
          <g
            role="button"
            tabIndex={0}
            aria-label="B13"
            aria-pressed={base13}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              event.stopPropagation();
              onToggleBase13();
            }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleBase13();
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={x + 2.2}
              y={y + 2.0}
              width={9.2}
              height={3.6}
              rx={0.5}
              fill={base13 ? INK.navy : 'transparent'}
              stroke={INK.navy}
              strokeWidth={0.25}
              strokeDasharray={base13 ? undefined : '0.8 0.6'}
            />
            <text
              x={x + 6.8}
              y={y + 4.65}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(5.5)}
              fontWeight={500}
              fill={base13 ? PAPER : INK.navy}
            >
              {base13 ? 'B13' : 'B13?'}
            </text>
          </g>
        )}

        {/* Active operator annunciator */}
        {activeOp && (
          <text
            x={x + (base13 || hintBase13 ? 13.4 : 2.6)}
            y={y + 4.9}
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            fontWeight={500}
            fill={INK.navy}
          >
            {activeOp}
          </text>
        )}

        {/* Right-aligned live expression tape */}
        <text
          x={x + w - 2.4}
          y={y + 4.8}
          textAnchor="end"
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          fill={INK.navy}
          fillOpacity={0.72}
        >
          {tape.slice(-24)}
        </text>

        {/* Fine LCD hairline separator */}
        <line
          x1={x + 2.0}
          y1={y + 6.8}
          x2={x + w - 2.0}
          y2={y + 6.8}
          stroke={INK.navy}
          strokeOpacity={0.18}
          strokeWidth={0.25}
        />
      </g>

      {/* Ten 7-segment crystal digit cells with crisp 5° LCD italic slant */}
      {cells.map((cell, idx) => {
        const cx = startX + idx * cellPitch;
        return (
          <g key={idx} transform={`translate(${(cx + 0.35).toFixed(2)} ${digitY.toFixed(2)}) skewX(-5)`}>
            {SEG_POLYS.map((seg) => {
              const on = (cell.mask & seg.bit) !== 0;
              return (
                <polygon
                  key={seg.bit}
                  points={seg.points}
                  fill={INK.navy}
                  fillOpacity={on ? 1 : ghostOpacity}
                />
              );
            })}
            {/* Decimal point */}
            <rect
              x={4.42}
              y={7.96}
              width={0.68}
              height={0.76}
              rx={0.14}
              fill={INK.navy}
              fillOpacity={cell.dot ? 1 : ghostOpacity * 0.75}
            />
          </g>
        );
      })}

      {/* Diagonal clear-glass hairline reflections (crisp optical strokes) */}
      <g pointerEvents="none">
        <line
          x1={x + 2.5}
          y1={y + h - 1.2}
          x2={x + 15.5}
          y2={y + 1.2}
          stroke={PAPER}
          strokeOpacity={backlight ? 0.36 : 0.7}
          strokeWidth={0.38}
          strokeLinecap="round"
        />
        <line
          x1={x + 5.6}
          y1={y + h - 1.2}
          x2={x + 18.6}
          y2={y + 1.2}
          stroke={PAPER}
          strokeOpacity={backlight ? 0.24 : 0.45}
          strokeWidth={0.25}
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}
