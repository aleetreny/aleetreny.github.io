// An instrument printed on an ISO card (A6, A7 or A8), the way every object
// without a real-world size presents itself: a title strip, a figure, a
// legend. Card stock, the same three inks as the sheet, the table's light.
//
// Sizes are millimetres in world units (1 mm = MM px). Put the live figure
// (canvas or SVG) in `children`; it is given the figure box exactly.

import { isValidElement, type CSSProperties, type ReactNode } from 'react';
import { tx, type Bi, type Lang } from '../../i18n';
import { FONT, INK, ISO, MM, PAPER, TINT, pt } from '../../tokens';
import { TABLE_SHADOW } from './shadow';

export type CardSize = 'A6' | 'A7' | 'A8';

export function cardSize(size: CardSize, landscape = false): { w: number; h: number } {
  const [w, h] = ISO[size];
  return landscape ? { w: h, h: w } : { w, h };
}

/** Geometry of the card's regions, in card mm, so a figure can be sized
 *  before it renders. */
export function cardLayout(size: CardSize, landscape = false) {
  const { w, h } = cardSize(size, landscape);
  const m = size === 'A8' ? 3 : 4;
  const head = size === 'A8' ? 7 : 9;
  const foot = size === 'A8' ? 6 : 8;
  return { w, h, margin: m, head, foot, figure: { x: m, y: m + head, w: w - 2 * m, h: h - 2 * m - head - foot } };
}

export function Card({
  size,
  landscape = false,
  code,
  title,
  lang,
  legend,
  children,
}: {
  size: CardSize;
  landscape?: boolean;
  /** Printed catalogue code, e.g. "S1·03". */
  code: string;
  title: Bi;
  lang: Lang;
  /** One line under the figure: units, parameters, the law being shown. */
  legend?: ReactNode;
  children: ReactNode;
}) {
  const L = cardLayout(size, landscape);
  const printPt = size === 'A6' ? (landscape ? 7 : 9.25) : size === 'A7' && !landscape ? 6.5 : 5.5;
  const targetMm = size === 'A6' && !landscape ? 7.2 : L.h >= 105 ? 5.1 : 3.6;
  const printStyle = {
    '--instrument-print': `${pt(printPt) * MM}px`,
    '--instrument-target': `${targetMm * MM}px`,
  } as CSSProperties;
  const hasReadout = isValidElement<{ className?: string }>(legend)
    && typeof legend.props.className === 'string'
    && legend.props.className.split(/\s+/).includes('hoja-card-readout');
  return (
    <div
      style={{
        ...printStyle,
        position: 'relative',
        width: L.w * MM,
        height: L.h * MM,
        background: PAPER,
        color: INK.navy,
        boxShadow: TABLE_SHADOW,
        borderRadius: 0.6 * MM,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: L.margin * MM,
          right: L.margin * MM,
          top: L.margin * MM,
          height: L.head * MM,
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          borderBottom: `${0.25 * MM}px solid ${INK.navy}`,
        }}
      >
        <span style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: pt(size === 'A8' ? 9 : 11) * MM, lineHeight: 1 }}>
          {tx(title, lang)}
        </span>
        <span style={{ fontFamily: FONT.code, fontSize: pt(printPt) * MM, color: TINT.muted }}>{code}</span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: L.figure.x * MM,
          top: L.figure.y * MM,
          width: L.figure.w * MM,
          height: L.figure.h * MM,
        }}
      >
        {children}
      </div>
      {legend && (
        <div
          style={{
            position: 'absolute',
            left: L.margin * MM,
            right: L.margin * MM,
            bottom: L.margin * MM * 0.6,
            height: L.foot * MM,
            display: 'flex',
            alignItems: 'center',
            fontFamily: FONT.text,
            fontSize: pt(Math.max(6, printPt)) * MM,
            color: TINT.muted,
            borderTop: `${(hasReadout ? 0.25 : 0.18) * MM}px solid ${TINT.line}`,
          }}
        >
          {legend}
        </div>
      )}
    </div>
  );
}
