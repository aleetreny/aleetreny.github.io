// How any object sits on the table: its footprint, its printed table label,
// and its dimension drawing on hover. The object itself renders inside, in its
// own millimetres (world units, 1 mm = MM px), at the size its meta declares.

import { Suspense, useState, type ReactNode } from 'react';
import { tx, type Lang } from '../../i18n';
import { FONT, INK, MM, TINT, pt } from '../../tokens';
import type { ObjectMeta } from '../types';
import { Dimensions } from './Dimensions';

export function ObjectFrame({
  meta,
  index,
  lang,
  showDims,
  children,
}: {
  meta: ObjectMeta;
  /** Running number on the table label, "OBJ·07". */
  index: number;
  lang: Lang;
  /** Force the dimension drawing on (lab pages); otherwise it shows on hover. */
  showDims?: boolean;
  children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const { w, h } = meta.size;
  return (
    <figure
      data-object={meta.kind}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      style={{ position: 'relative', width: w * MM, height: h * MM, margin: 0 }}
    >
      <div style={{ position: 'absolute', inset: 0 }}>
        <Suspense fallback={<div style={{ width: '100%', height: '100%', outline: `${0.2 * MM}px dashed ${TINT.line}` }} />}>
          {children}
        </Suspense>
      </div>
      <Dimensions dims={meta.dims} w={w} h={h} visible={Boolean(showDims) || hover} />
      <figcaption
        style={{
          position: 'absolute',
          left: 0,
          top: (h + 4) * MM,
          width: Math.max(w, 40) * MM,
          fontFamily: FONT.code,
          fontSize: pt(5.5) * MM,
          lineHeight: 1.35,
          color: TINT.muted,
          letterSpacing: '0.02em',
        }}
      >
        <span style={{ color: INK.navy }}>OBJ·{String(index).padStart(2, '0')}</span> {tx(meta.name, lang)}
        <br />
        {tx(meta.caption, lang)}
      </figcaption>
    </figure>
  );
}
