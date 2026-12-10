import { flushSync } from 'react-dom';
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

/** True while a recto ↔ verso wipe is in flight, so recto warm-up, inert sync
 *  and ambient simulations stay completely silent. */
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
  const faces = app.querySelectorAll<HTMLElement>('.hoja-paper-face:not([data-culled])');
  if (!faces.length) return false;
  for (const face of faces) {
    if (face.querySelector('.hoja-artwork')) return true;
  }
  return false;
}

/**
 * Performs a 100% compositor-driven (`translate3d` only) drafting-sheet wipe
 * between recto and verso.
 *
 * Guarantees both cold-start and warm transitions show every frame of Phase 1
 * and Phase 2:
 *  1. The curtain stays permanently mounted (`visibility: hidden`, never
 *     `display: none`) and commits its starting edge position for one frame
 *     before `animIn` begins, preventing cold-layer drops in Safari & Chrome.
 *  2. Poster chunk, decoded map plates, and the 5 object cluster chunks warm in
 *     parallel with Phase 1 and flush behind the solid sheet while covered.
 *  3. A clean-frame GPU settle gate runs behind the solid sheet before `animOut`
 *     starts, so Phase 2 always launches on an idle GPU with zero skipped jumps.
 */
export async function runWipeTransition({
  toVerso,
  uv = false,
  targetPath,
  needsAllObjects = toVerso,
  onPause,
  commit,
}: {
  toVerso: boolean;
  uv?: boolean;
  targetPath?: string;
  needsAllObjects?: boolean;
  onPause?: (paused: boolean) => void;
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
  let animIn: Animation | undefined;
  let animOut: Animation | undefined;
  let resumeTimer = 0;

  const curtain = getCurtain(app);
  const enterFrom = toVerso ? 'translate3d(-102%, 0, 0)' : 'translate3d(102%, 0, 0)';
  const cover = 'translate3d(0%, 0, 0)';
  const exitTo = toVerso ? 'translate3d(102%, 0, 0)' : 'translate3d(-102%, 0, 0)';

  const finish = (deferResume: boolean) => {
    flipping = false;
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
  void curtain.offsetWidth;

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

    // Ensure the poster module is loaded, and give map plates + 5 object
    // cluster chunks a short bounded window to finish behind the solid sheet.
    await posterReady;
    if (cancelled) return;
    await Promise.race([Promise.all([platesReady, objectsReady]), sleep(COLD_WAIT_MAX_MS)]);
    if (cancelled) return;

    // Swap React route + scene synchronously while hidden behind the sheet.
    flushSync(commit);

    // Ensure destination artwork is genuinely mounted in the DOM (handles cold
    // React.lazy PosterSheet resolution and cold recto face mounting).
    if (toVerso) {
      for (let i = 0; i < 12 && !app.querySelector('.hp-sheet'); i++) {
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
  } catch {
    if (!cancelled) finish(false);
  }
}
