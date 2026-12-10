import { flushSync } from 'react-dom';
import { loadPoster } from './prefetch';

export type FlipMode = 'wipe' | 'portal' | 'slide' | 'spin';

export const FLIP_MODES: { id: FlipMode; key: string; es: string; en: string }[] = [
  { id: 'wipe', key: '1', es: 'Barrido', en: 'Wipe' },
  { id: 'portal', key: '2', es: 'Portal', en: 'Portal' },
  { id: 'slide', key: '3', es: 'Deslizar', en: 'Slide' },
  { id: 'spin', key: '0', es: 'Giro actual', en: 'Current spin' },
];

const STORAGE_KEY = 'una-hoja-flip-mode';

export function initialFlipMode(): FlipMode {
  try {
    const q = new URLSearchParams(window.location.search).get('flip')
      ?? new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('flip');
    if (q === 'wipe' || q === 'portal' || q === 'slide' || q === 'spin') return q;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'wipe' || saved === 'portal' || saved === 'slide' || saved === 'spin') return saved;
  } catch { /* Optional storage. */ }
  return 'wipe';
}

export function saveFlipMode(mode: FlipMode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch { /* Optional storage. */ }
}

const nextMacro = () => new Promise<void>((resolve) => { window.setTimeout(resolve, 0); });

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void | Promise<void>) => {
    ready: Promise<void>;
    finished: Promise<void>;
    updateCallbackDone: Promise<void>;
  };
};

let activeCleanup: (() => void) | undefined;

/**
 * Runs a GPU-composited recto ↔ verso switch using the native View Transitions
 * API so the heavy 3D sheet & 67-object DOM never recalculates mid-animation.
 */
export async function runFlipTransition({
  mode,
  toVerso,
  origin,
  commit,
}: {
  mode: Exclude<FlipMode, 'spin'>;
  toVerso: boolean;
  origin?: { x: number; y: number };
  commit: () => void;
}) {
  activeCleanup?.();
  activeCleanup = undefined;

  if (toVerso) {
    await loadPoster().catch(() => {});
  }

  const root = document.documentElement;
  const desk = document.querySelector<HTMLElement>('.hoja-desk');
  const doc = document as ViewTransitionDoc;

  const ox = origin ? `${Math.round(origin.x)}px` : '50%';
  const oy = origin ? `${Math.round(origin.y)}px` : '50%';
  root.style.setProperty('--flip-x', ox);
  root.style.setProperty('--flip-y', oy);
  root.dataset.hojaFlip = mode;
  root.dataset.hojaFlipDir = toVerso ? 'to-verso' : 'to-recto';

  const cleanup = () => {
    desk?.removeAttribute('data-view-flip');
    delete root.dataset.hojaFlip;
    delete root.dataset.hojaFlipDir;
    root.style.removeProperty('--flip-x');
    root.style.removeProperty('--flip-y');
    if (activeCleanup === cleanup) activeCleanup = undefined;
  };
  activeCleanup = cleanup;

  if (!desk || typeof doc.startViewTransition !== 'function') {
    commit();
    if (desk) {
      desk.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    }
    cleanup();
    return;
  }

  desk.setAttribute('data-view-flip', '');

  try {
    const vt = doc.startViewTransition(async () => {
      flushSync(commit);
      // Never await requestAnimationFrame inside startViewTransition (Chromium
      // pauses rAF while waiting for the update callback). If LazyPosterSheet
      // is resolving on its very first mount, yield a single macrotask for it.
      if (toVerso && !document.querySelector('.hp-sheet')) {
        await nextMacro();
      }
    });
    vt.ready.catch(() => {});
    vt.updateCallbackDone.catch(() => {});
    await vt.finished;
  } catch {
    // Interrupted by another navigation: cleanup runs below.
  } finally {
    cleanup();
  }
}
