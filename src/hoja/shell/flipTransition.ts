import { flushSync } from 'react-dom';
import { loadPoster } from './prefetch';

const WIPE_MS = 580;
const WIPE_EASE = 'cubic-bezier(.62, 0, .24, 1)';

const nextMacro = () => new Promise<void>((resolve) => { window.setTimeout(resolve, 0); });

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void | Promise<void>) => {
    ready: Promise<void>;
    finished: Promise<void>;
    updateCallbackDone: Promise<void>;
  };
};

let flipping = false;
let activeCleanup: (() => void) | undefined;

/** True while a recto ↔ verso wipe is in flight, so ObjectLayer pauses heavy
 *  background chunk mounts until the GPU animation finishes. */
export function isFlipping(): boolean {
  return flipping;
}

/**
 * Performs a GPU-composited drafting-rule wipe between recto and verso.
 * Uses native View Transitions (`hoja-wipe-fwd` / `hoja-wipe-bwd`) where
 * supported, pausing ambient JS/rAF work while the compositor runs the sweep
 * from 0% to 100%, with a matched WAAPI fallback for non-VT browsers.
 */
export async function runWipeTransition({
  toVerso,
  uv = false,
  onPause,
  commit,
}: {
  toVerso: boolean;
  uv?: boolean;
  onPause?: (paused: boolean) => void;
  commit: () => void;
}) {
  activeCleanup?.();
  activeCleanup = undefined;
  flipping = true;
  onPause?.(true);

  if (toVerso) {
    await loadPoster().catch(() => {});
  }

  const root = document.documentElement;
  const desk = document.querySelector<HTMLElement>('.hoja-desk');
  const doc = document as ViewTransitionDoc;
  const dir = toVerso ? 'fwd' : 'bwd';

  let fallbackBlade: HTMLDivElement | undefined;
  let fallbackAnim: Animation | undefined;
  let bladeAnim: Animation | undefined;

  const cleanup = () => {
    flipping = false;
    desk?.removeAttribute('data-view-wipe');
    delete root.dataset.hojaWipe;
    delete root.dataset.hojaUv;
    fallbackAnim?.cancel();
    bladeAnim?.cancel();
    fallbackBlade?.remove();
    onPause?.(false);
    if (activeCleanup === cleanup) activeCleanup = undefined;
  };
  activeCleanup = cleanup;

  if (!desk) {
    commit();
    cleanup();
    return;
  }

  if (uv) root.dataset.hojaUv = '';
  else delete root.dataset.hojaUv;

  if (typeof doc.startViewTransition !== 'function') {
    flushSync(commit);
    if (toVerso && !document.querySelector('.hp-sheet')) {
      await nextMacro();
    }
    fallbackBlade = document.createElement('div');
    fallbackBlade.className = 'hoja-wipe-fallback-blade';
    fallbackBlade.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fallbackBlade);

    fallbackAnim = desk.animate(
      toVerso
        ? [{ clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }]
        : [{ clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }],
      { duration: WIPE_MS, easing: WIPE_EASE, fill: 'none' },
    );
    bladeAnim = fallbackBlade.animate(
      toVerso
        ? [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(100vw, 0, 0)' }]
        : [{ transform: 'translate3d(100vw, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }],
      { duration: WIPE_MS, easing: WIPE_EASE, fill: 'forwards' },
    );
    try {
      await fallbackAnim.finished;
    } catch { /* Interrupted by another navigation. */ } finally {
      cleanup();
    }
    return;
  }

  root.dataset.hojaWipe = dir;
  desk.setAttribute('data-view-wipe', dir);

  try {
    const vt = doc.startViewTransition(async () => {
      flushSync(commit);
      // Never await rAF inside startViewTransition (Chromium pauses rAF while
      // awaiting the update callback). Yield one macrotask only on cold poster
      // mount so LazyPosterSheet commits into the new GPU snapshot.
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
