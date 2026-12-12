import { flushSync } from 'react-dom';
import { pauseAmbientFrames } from '../objects/kit/ambientFrames';
import { preloadAllObjects } from '../objects/registry';
import { warmPosterPlates } from '../poster/warmPlates';
import { loadPoster } from './prefetch';

const IN_MS = 240;
const OUT_MS = 280;
const IN_EASE = 'cubic-bezier(.4, 0, .2, 1)';
const OUT_EASE = 'cubic-bezier(.22, .61, .36, 1)';
const COLD_WAIT_MAX_MS = 380;
const PARKED_TRANSFORM = 'translate3d(-110%, 0, 0)';

const nextFrame = () => new Promise<void>((resolve) => { requestAnimationFrame(() => resolve()); });
const sleep = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });

let flipping = false;
let curtainMoving = false;
let curtainCovered = false;
let pendingTarget: string | undefined;
let activeCancel: (() => void) | undefined;
const mountFlushers = new Set<() => void>();

/** True from the start of a wipe until the curtain has left the desk. */
export function isFlipping(): boolean {
  return flipping;
}

/** True ONLY while the curtain is actively gliding across the viewport (Phase 1
 *  or Phase 2). Background object mounts pause while moving, but are allowed to
 *  flush behind the opaque sheet during the hidden cover swap. */
export function isCurtainMoving(): boolean {
  return curtainMoving;
}

/** True during the brief moment the curtain solidly covers 100% of the desk,
 *  so loaded objects can mount immediately behind it before Phase 2 reveals them. */
export function isCurtainCovered(): boolean {
  return curtainCovered;
}

/** Register an object-layer flush hook so ready chunks mount behind the curtain. */
export function registerCurtainMountFlush(flush: () => void): () => void {
  mountFlushers.add(flush);
  return () => { mountFlushers.delete(flush); };
}

function getCurtain(app: HTMLElement): HTMLDivElement {
  let el = app.querySelector<HTMLDivElement>(':scope > .hoja-wipe-curtain');
  if (!el) {
    el = document.createElement('div');
    el.className = 'hoja-wipe-curtain';
    el.setAttribute('aria-hidden', 'true');
    app.appendChild(el);
  }
  return el;
}

function hasVisibleRectoArtwork(app: HTMLElement): boolean {
  const faces = app.querySelectorAll<HTMLElement>(':scope > .hoja-desk .hoja-paper-face:not([data-culled])');
  if (!faces.length) return false;
  for (const face of faces) {
    if (face.querySelector('.hoja-artwork')) return true;
  }
  return false;
}

/** Stop a pending swap when a newer route, browser history or the phone
 *  shell takes over. No cancelled continuation may push a stale URL. */
export function cancelWipe() {
  activeCancel?.();
}

/** The two sliding phases run on the compositor. The opaque interval is
 *  reserved for mounting and laying out the destination in bounded batches. */
export async function runWipeTransition({
  toVerso,
  uv = false,
  targetPath,
  needsAllObjects = toVerso,
  onPause,
  revealBatch,
  commit,
}: {
  toVerso: boolean;
  uv?: boolean;
  targetPath?: string;
  needsAllObjects?: boolean;
  onPause?: (paused: boolean) => void;
  revealBatch: () => boolean;
  commit: () => void;
}) {
  // Ignore duplicate clicks targeting the exact same route already mid-wipe.
  if (flipping && targetPath && pendingTarget === targetPath) return;

  activeCancel?.();
  activeCancel = undefined;

  const app = document.querySelector<HTMLElement>('.hoja-app');
  if (!app) {
    commit();
    return;
  }

  let cancelled = false;
  let committed = false;
  let animIn: Animation | undefined;
  let animOut: Animation | undefined;
  let resumeTimer = 0;

  const curtain = getCurtain(app);
  const enterFrom = toVerso ? 'translate3d(-102%, 0, 0)' : 'translate3d(102%, 0, 0)';
  const cover = 'translate3d(0%, 0, 0)';
  const exitTo = toVerso ? 'translate3d(102%, 0, 0)' : 'translate3d(-102%, 0, 0)';

  const finish = (deferResume: boolean) => {
    flipping = false;
    pauseAmbientFrames(false);
    curtainMoving = false;
    curtainCovered = false;
    pendingTarget = undefined;
    animIn?.cancel();
    animOut?.cancel();
    curtain.style.visibility = 'hidden';
    curtain.style.transform = PARKED_TRANSFORM;
    if (resumeTimer) { window.clearTimeout(resumeTimer); resumeTimer = 0; }
    if (deferResume) {
      resumeTimer = window.setTimeout(() => {
        resumeTimer = 0;
        if (!flipping) onPause?.(false);
      }, 48);
    } else {
      onPause?.(false);
    }
    if (activeCancel === cancel) activeCancel = undefined;
  };

  const cancel = () => {
    cancelled = true;
    finish(false);
  };
  activeCancel = cancel;

  flipping = true;
  pauseAmbientFrames(true);
  curtainMoving = true;
  curtainCovered = false;
  pendingTarget = targetPath;
  onPause?.(true);

  // Start warming cold destination assets immediately at click time so they
  // download in parallel with Frame 0 + Phase 1.
  const posterReady = toVerso ? loadPoster().catch(() => {}) : Promise.resolve();
  const platesReady = toVerso ? warmPosterPlates(app, 'high').catch(() => false) : Promise.resolve(true);
  const objectsReady = needsAllObjects ? preloadAllObjects().catch(() => {}) : Promise.resolve();

  // Position the pre-mounted curtain at the exact starting edge and commit one
  // frame before starting the WAAPI clock so cold-layer rasterization never
  // eats the opening frames of Phase 1.
  curtain.dataset.dir = toVerso ? 'fwd' : 'bwd';
  curtain.toggleAttribute('data-uv', uv);
  curtain.style.transform = enterFrom;
  curtain.style.visibility = 'visible';

  try {
    await nextFrame();
    if (cancelled) return;

    // Phase 1: sweep cleanly in from the exact edge of the viewport (pure GPU).
    animIn = curtain.animate([{ transform: enterFrom }, { transform: cover }], {
      duration: IN_MS,
      easing: IN_EASE,
      fill: 'forwards',
    });
    await animIn.finished;
    if (cancelled) return;

    // Lock the solid cover transform directly before cancelling animIn so no
    // lingering fill state fights Phase 2.
    curtain.style.transform = cover;
    animIn.cancel();
    animIn = undefined;

    // Hidden cover phase: desk is 100% covered by the opaque drafting sheet.
    curtainMoving = false;
    curtainCovered = true;

    // The poster has no placeholder. Wait for its component, but overlap
    // that wait with the allowance for the optional images and instruments.
    await Promise.all([
      posterReady,
      Promise.race([Promise.all([platesReady, objectsReady]), sleep(COLD_WAIT_MAX_MS)]),
    ]);
    if (cancelled) return;

    // Swap React route + scene synchronously while hidden behind the sheet.
    committed = true;
    flushSync(commit);
    if (needsAllObjects && app.querySelector(':scope > .hoja-desk [data-table-object][data-offscreen]')) {
      // Animation completion can run before this frame's rAF callbacks.
      // Schedule even the first batch there to avoid doing two at once.
      do {
        await nextFrame();
        if (cancelled) return;
      } while (flushSync(revealBatch));
    }

    // Ensure destination artwork is genuinely mounted in the DOM (handles cold
    // React.lazy PosterSheet resolution and cold recto face mounting).
    if (toVerso) {
      for (let i = 0; i < 12 && !app.querySelector(':scope > .hoja-desk .hp-sheet'); i++) {
        await nextFrame();
        if (cancelled) return;
      }
    } else {
      for (let i = 0; i < 8 && !hasVisibleRectoArtwork(app); i++) {
        await nextFrame();
        if (cancelled) return;
      }
    }

    // Flush any queued ready object chunks synchronously behind the solid sheet
    // so objects appear already settled as the slider uncovers the table.
    if (mountFlushers.size) {
      flushSync(() => {
        for (const flush of mountFlushers) flush();
      });
    }

    // GPU settle gate: wait for at least 2 animation frames (3 in UV) AND a
    // clean frame delta (< 38ms) confirming layout, paint, and GPU texture
    // uploads of the destination are complete before Phase 2 starts ticking.
    const minCleanFrame = uv ? 2 : 1;
    let prev = performance.now();
    for (let frame = 0; frame < 6; frame++) {
      await nextFrame();
      if (cancelled) return;
      const now = performance.now();
      const dt = now - prev;
      prev = now;
      if (frame >= minCleanFrame && dt < 38) break;
    }

    // Phase 2: glide off to the opposite edge on an idle GPU, revealing the
    // already-settled destination cleanly from 0% to 100%.
    curtainCovered = false;
    curtainMoving = true;
    animOut = curtain.animate([{ transform: cover }, { transform: exitTo }], {
      duration: OUT_MS,
      easing: OUT_EASE,
      fill: 'forwards',
    });
    await animOut.finished;
    if (cancelled) return;

    finish(true);
  } catch (error) {
    if (cancelled) return;
    finish(false);
    // An interrupted/unsupported animation must not swallow navigation.
    if (!committed) commit();
    else if (animOut === undefined) throw error;
  }
}
