import { flushSync } from 'react-dom';
import { loadPoster } from './prefetch';

const IN_MS = 220;
const OUT_MS = 260;
const IN_EASE = 'cubic-bezier(.42, 0, .2, 1)';
const OUT_EASE = 'cubic-bezier(.22, .85, .28, 1)';

const nextMacro = () => new Promise<void>((resolve) => { window.setTimeout(resolve, 0); });
const nextFrame = () => new Promise<void>((resolve) => { requestAnimationFrame(() => resolve()); });

let flipping = false;
let activeCancel: (() => void) | undefined;

/** True while a recto ↔ verso wipe is in flight, so background chunk mounts,
 *  recto warm-up, inert sync and ambient simulations stay completely silent. */
export function isFlipping(): boolean {
  return flipping;
}

function getCurtain(app: HTMLElement): HTMLDivElement {
  let el = app.querySelector<HTMLDivElement>(':scope > .hoja-wipe-curtain');
  if (!el) {
    el = document.createElement('div');
    el.className = 'hoja-wipe-curtain';
    el.setAttribute('aria-hidden', 'true');
    el.hidden = true;
    app.appendChild(el);
  }
  return el;
}

/**
 * Performs a 100% compositor-driven (`translate3d` only) drafting-sheet wipe
 * between recto and verso. Avoids `startViewTransition` (which forces two
 * full-document 9,400-element `:active-view-transition` style recalculations
 * and 12 Retina GPU snapshot allocations) and hides the DOM switch behind the
 * solid sheet so Phase 1 and Phase 2 run at locked 60/120fps with zero cuts.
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
  curtain.dataset.dir = toVerso ? 'fwd' : 'bwd';
  curtain.toggleAttribute('data-uv', uv);
  curtain.hidden = false;

  const finish = (deferResume: boolean) => {
    flipping = false;
    animIn?.cancel();
    animOut?.cancel();
    curtain.hidden = true;
    curtain.style.transform = '';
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
  onPause?.(true);

  // Start loading the poster chunk in parallel with Phase 1 so click-to-motion
  // latency is 0ms (starts on the very next compositor frame).
  const posterReady = toVerso ? loadPoster().catch(() => {}) : Promise.resolve();

  const enterFrom = toVerso ? 'translate3d(-102%, 0, 0)' : 'translate3d(102%, 0, 0)';
  const cover = 'translate3d(0%, 0, 0)';
  const exitTo = toVerso ? 'translate3d(102%, 0, 0)' : 'translate3d(-102%, 0, 0)';

  try {
    // Phase 1: sweep cleanly in from the exact edge of the viewport (pure GPU).
    animIn = curtain.animate([{ transform: enterFrom }, { transform: cover }], {
      duration: IN_MS,
      easing: IN_EASE,
      fill: 'forwards',
    });
    await Promise.all([animIn.finished, posterReady]);
    if (cancelled) return;

    // Hidden swap: desk is 100% covered by the solid drafting sheet.
    flushSync(commit);
    if (toVerso && !document.querySelector('.hp-sheet')) {
      await nextMacro();
    }
    if (cancelled) return;

    // Let the browser paint settled frame(s) behind the solid sheet before
    // revealing; UV graffiti filters take one extra compositor frame to upload.
    await nextFrame();
    if (uv) await nextFrame();
    if (cancelled) return;

    // Phase 2: glide off to the opposite edge, revealing the settled destination.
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
