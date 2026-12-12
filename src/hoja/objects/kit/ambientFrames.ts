// The turn can cover a running table without changing any object's React
// props. Hold its simulation callbacks until the reveal finishes. A running
// simulation owns one ticket and can still cancel it while the desk is hidden.
const pending = new Map<number, FrameRequestCallback>();
let nextTicket = 0;
let frame: number | undefined;
let paused = false;

function schedule() {
  if (!paused && pending.size && frame === undefined) frame = requestAnimationFrame(paint);
}

function paint(now: number) {
  frame = undefined;
  // A callback may cancel a neighbour or schedule itself for the next frame.
  const last = nextTicket;
  for (const [ticket, callback] of pending) {
    if (ticket > last || paused) break;
    pending.delete(ticket);
    try {
      callback(now);
    } catch (error) {
      // Keep independent instruments running if one fails, as native rAF does.
      queueMicrotask(() => { throw error; });
    }
  }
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
