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

const UV_FONTS_HREF = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Covered+By+Your+Grace&family=Rubik+Spray+Paint&family=Sedgwick+Ave+Display&family=IBM+Plex+Mono:wght@500;700&family=Bricolage+Grotesque:opsz,wght@12..96,800&display=swap';
let uvFontsLoaded = false;

/** Inject the six UV-only graffiti font faces on desktop idle or UV intent,
 *  so daytime loads make zero third-party requests while UV stays crisp. */
export function prefetchUvFonts() {
  if (uvFontsLoaded || typeof document === 'undefined') return;
  uvFontsLoaded = true;
  const head = document.head;
  if (!head.querySelector('link[href="https://fonts.gstatic.com"]')) {
    const preconnect = document.createElement('link');
    preconnect.rel = 'preconnect';
    preconnect.href = 'https://fonts.gstatic.com';
    preconnect.crossOrigin = '';
    head.appendChild(preconnect);
  }
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = UV_FONTS_HREF;
  head.appendChild(sheet);
}

export const prefetchGalley = once(loadGalley);
export const prefetchCv = once(() => Promise.all([loadCv(), loadCvPrint()]));
export const prefetchPoster = once(loadPoster);
export const prefetchWorldExplorer = once(loadWorldExplorer);
export const prefetchLoupe = once(loadLoupe);
export const prefetchPhoneVerso = once(loadPhoneVerso);
export const prefetchUvModule = once(preloadUv);
export const prefetchUv = once(() => {
  prefetchUvFonts();
  return preloadUv();
});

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
