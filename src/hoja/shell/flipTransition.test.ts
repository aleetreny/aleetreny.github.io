import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cancelWipe, isCurtainCovered, isFlipping, runWipeTransition } from './flipTransition';

vi.mock('../objects/registry', () => ({ preloadAllObjects: async () => {} }));
vi.mock('../poster/warmPlates', () => ({ warmPosterPlates: async () => true }));
vi.mock('./prefetch', () => ({ loadPoster: async () => {} }));

const curtain = {
  style: { visibility: 'hidden' },
  dataset: {},
  toggleAttribute: vi.fn(),
  animate: vi.fn(() => ({ cancel: vi.fn(), finished: Promise.resolve() })),
};

beforeEach(() => {
  const app = { querySelector: () => curtain };
  vi.stubGlobal('document', { querySelector: () => app });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => queueMicrotask(() => callback(0)));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  cancelWipe();
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('cancels a pending navigation before the next frame and releases simulations', async () => {
  const commit = vi.fn();
  const onPause = vi.fn();
  const pending = runWipeTransition({ toVerso: true, commit, onPause, revealBatch: () => false });
  expect(isFlipping()).toBe(true);
  cancelWipe();
  await pending;
  expect(commit).not.toHaveBeenCalled();
  expect(onPause.mock.calls).toEqual([[true], [false]]);
  expect(curtain.style.visibility).toBe('hidden');
  expect(isFlipping()).toBe(false);
});

it('commits once and completes all batches under cover before revealing the table', async () => {
  const commit = vi.fn();
  const covered: boolean[] = [];
  const turn = () => runWipeTransition({
    targetPath: '/reverso', toVerso: true, commit,
    revealBatch: () => {
      covered.push(isCurtainCovered());
      return covered.length < 3;
    },
  });
  await Promise.all([turn(), turn()]);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(covered).toEqual([true, true, true]);
  expect(curtain.animate).toHaveBeenCalledTimes(2);
  expect(curtain.style.visibility).toBe('hidden');
  expect(isCurtainCovered()).toBe(false);
});

it('still navigates if the browser cannot animate the curtain', async () => {
  curtain.animate.mockImplementationOnce(() => { throw new Error('Unavailable'); });
  const commit = vi.fn();
  await runWipeTransition({ toVerso: true, commit, revealBatch: () => false });
  expect(commit).toHaveBeenCalledTimes(1);
  expect(curtain.style.visibility).toBe('hidden');
  expect(isFlipping()).toBe(false);
});
