import { useEffect, useRef, type ReactNode } from 'react';
import { mm } from '../tokens';

export type ScrollerProps = {
  children: ReactNode;
  height: number;
  /** The current scroll position as a fraction in [0, 1]. */
  onProgress?: (progress: number) => void;
};

export function Scroller({ children, height, onProgress }: ScrollerProps) {
  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = viewport.current;
    if (!element || !onProgress) return;
    const report = () => {
      const range = element.scrollHeight - element.clientHeight;
      onProgress(range > 0 ? Math.max(0, Math.min(1, element.scrollTop / range)) : 0);
    };
    const resize = new ResizeObserver(report);
    resize.observe(element);
    if (element.firstElementChild) resize.observe(element.firstElementChild);
    element.addEventListener('scroll', report, { passive: true });
    report();
    return () => {
      resize.disconnect();
      element.removeEventListener('scroll', report);
    };
  }, [onProgress]);

  return <div className="hf-scroller" tabIndex={0} data-nodrag style={{ height: mm(height) }} ref={viewport}>
    <div>{children}</div>
  </div>;
}
