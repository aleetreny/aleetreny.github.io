import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cancelAmbientFrame, pauseAmbientFrames, requestAmbientFrame } from './ambientFrames';

const frames = new Map<number, FrameRequestCallback>();
let next = 0;

function step(time: number) {
  for (const [id, callback] of [...frames]) {
    frames.delete(id);
    callback(time);
  }
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++next, callback);
    return next;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});

afterEach(() => {
  pauseAmbientFrames(false);
  vi.unstubAllGlobals();
});

it('holds outstanding and new simulations during a wipe and honours cancellation', () => {
  const draw = vi.fn();
  const stale = requestAmbientFrame(draw);
  pauseAmbientFrames(true);
  requestAmbientFrame(draw);
  cancelAmbientFrame(stale);
  expect(frames.size).toBe(0);
  step(1);
  pauseAmbientFrames(false);
  pauseAmbientFrames(false);
  expect(frames.size).toBe(1);
  step(2);
  expect(draw).toHaveBeenCalledExactlyOnceWith(2);
  expect(frames.size).toBe(0);
});

it('shares a frame, defers recursive work and skips a cancelled neighbour', () => {
  const draw = vi.fn();
  const first = requestAmbientFrame((time) => {
    draw(time);
    requestAmbientFrame(draw);
    cancelAmbientFrame(neighbour);
  });
  const neighbour = requestAmbientFrame(draw);
  expect(frames.size).toBe(1);
  step(10);
  cancelAmbientFrame(first);
  expect(draw.mock.calls).toEqual([[10]]);
  step(20);
  expect(draw.mock.calls).toEqual([[10], [20]]);
  expect(frames.size).toBe(0);
});

it('time-slices crowded full-table loops round-robin across frames without starving any', () => {
  const seen: number[] = [];
  for (let i = 0; i < 8; i++) {
    requestAmbientFrame(() => { seen.push(i); });
  }
  expect(frames.size).toBe(1);
  step(10);
  expect(seen).toEqual([0, 1, 2, 3]);
  expect(frames.size).toBe(1);
  step(20);
  expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(frames.size).toBe(0);
});
