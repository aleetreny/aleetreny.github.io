// The turn can cover a running table without changing any object's React
// props. Hold its simulation callbacks until the reveal finishes. A running
// simulation owns one ticket and can still cancel it while the desk is hidden.
// When only a few instruments are active (a single page or exhibit), every
// callback runs every frame at native refresh rate. When the whole table is
// open (> 3 concurrent loops), pace them round-robin within a strict frame
// budget so 12+ simulations never collide and stall Safari or Chrome.
const pending = new Map<number, FrameRequestCallback>();
let nextTicket = 0;
let frame: number | undefined;
let paused = false;

const CROWDED_THRESHOLD = 3;
const CROWDED_MAX_PER_FRAME = 4;
const CROWDED_BUDGET_MS = 3.5;

function schedule() {
  if (!paused && pending.size && frame === undefined) frame = requestAnimationFrame(paint);
}

function paint(now: number) {
  frame = undefined;
  // A callback may cancel a neighbour or schedule itself for the next frame.
  const last = nextTicket;
  const crowded = pending.size > CROWDED_THRESHOLD;
  const deadline = crowded ? performance.now() + CROWDED_BUDGET_MS : Infinity;
  let ran = 0;
  for (const [ticket, callback] of pending) {
    if (ticket > last || paused) break;
    if (crowded && ran > 0 && (ran >= CROWDED_MAX_PER_FRAME || performance.now() >= deadline)) break;
    pending.delete(ticket);
    ran++;
    try {
      callback(now);
    } catch (error) {
      // Keep independent instruments running if one fails, as native rAF does.
      queueMicrotask(() => { throw error; });
    }
  }
  schedule();
}

export function requestAmbientFrame(callback: FrameRequestCallback) {
  const ticket = ++nextTicket;
  pending.set(ticket, callback);
  schedule();
  return ticket;
}

export function cancelAmbientFrame(ticket: number) {
  pending.delete(ticket);
  if (!pending.size && frame !== undefined) {
    cancelAnimationFrame(frame);
    frame = undefined;
  }
}

export function pauseAmbientFrames(on: boolean) {
  paused = on;
  if (on && frame !== undefined) {
    cancelAnimationFrame(frame);
    frame = undefined;
  }
  schedule();
}
