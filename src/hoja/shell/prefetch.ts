// Idle and intent-driven chunk preloading so lazy features open without flash.
import { preloadUv } from './uvLazy';

export const loadGalley = () => import('../reader/Galley');
export const loadCv = () => import('./CvView');
export const loadCvPrint = () => import('../cv');
export const loadPoster = () => import('../poster/faces');
export const loadWorldExplorer = () => import('../poster/WorldExplorer');
export const loadLoupe = () => import('./loupe');
export const loadPhoneVerso = () => import('../phone/PhoneVerso');

const once = <T,>(loader: () => Promise<T>) => {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    void loader().catch(() => { done = false; });
  };
};

export const prefetchGalley = once(loadGalley);
export const prefetchCv = once(() => Promise.all([loadCv(), loadCvPrint()]));
export const prefetchPoster = once(loadPoster);
export const prefetchWorldExplorer = once(loadWorldExplorer);
export const prefetchLoupe = once(loadLoupe);
export const prefetchPhoneVerso = once(loadPhoneVerso);
export const prefetchUv = once(preloadUv);

/** Schedule non-critical prefetch work after first paint without competing
 *  with user input or critical rendering. */
export function runOnIdle(task: () => void, timeout = 1500): () => void {
  let idle = 0;
  let timer = 0;
  const ric = window.requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
  const cic = window.cancelIdleCallback as ((handle: number) => void) | undefined;
  const raf = requestAnimationFrame(() => {
    if (typeof ric === 'function') {
      idle = ric(task, { timeout });
    } else {
      timer = window.setTimeout(task, Math.min(400, timeout));
    }
  });
  return () => {
    cancelAnimationFrame(raf);
    if (idle && typeof cic === 'function') cic(idle);
    if (timer) window.clearTimeout(timer);
  };
}
