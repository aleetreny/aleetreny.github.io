import type { ReactNode } from 'react';
import type { Lang } from '../i18n';
import { Roller } from '../physics';
import { FACE_GRID } from '../tokens';

export type ScrollerProps = {
  children: ReactNode;
  height: number;
  lang: Lang;
  /** The current scroll position as a fraction in [0, 1]. */
  onProgress?: (progress: number) => void;
};

export function Scroller({ children, height, lang, onProgress }: ScrollerProps) {
  return <div className="hf-scroller" data-nodrag>
    <Roller heightMm={height} radiusMm={3 * FACE_GRID.baseline} lang={lang} onProgress={onProgress}>
      <div className="hf-reading-print">{children}</div>
    </Roller>
  </div>;
}
