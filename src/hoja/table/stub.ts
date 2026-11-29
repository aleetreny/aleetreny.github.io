// A table with nothing on it but a light, for lab pages and tests.

import { useSyncExternalStore } from 'react';
import type { Light, Splat, TableApi, TableEvent, TableSnapshot } from './types';

export function createStubTable(): TableApi & { subscribe(fn: () => void): () => void } {
  let light: Light = 'day';
  const splats: Splat[] = [];
  const listeners = new Map<string, Set<(event: TableEvent) => void>>();
  const watchers = new Set<() => void>();
  const changed = () => watchers.forEach((fn) => fn());

  const api: TableApi & { subscribe(fn: () => void): () => void } = {
    get light() {
      return light;
    },
    setLight(next) {
      if (next === light) return;
      light = next;
      api.emit({ type: 'light', light });
      changed();
    },
    splat(at, ink, r) {
      const splat: Splat = { id: `s${splats.length}`, at, ink, r, seed: splats.length * 7919 + 17 };
      splats.push(splat);
      api.emit({ type: 'splat', splat });
      changed();
    },
    get splats() {
      return splats;
    },
    snapshot(): TableSnapshot {
      return { faces: [], objects: [], view: { x: 0, y: 0, w: 841, h: 1189 }, light };
    },
    suggest(target) {
      api.emit({ type: 'suggest', target });
    },
    emit(event) {
      listeners.get(event.type)?.forEach((fn) => fn(event));
    },
    on(type, listener) {
      const set = listeners.get(type) ?? new Set();
      listeners.set(type, set);
      const fn = listener as (event: TableEvent) => void;
      set.add(fn);
      return () => set.delete(fn);
    },
    subscribe(fn) {
      watchers.add(fn);
      return () => watchers.delete(fn);
    },
  };
  return api;
}

/** Re-render when the stub's light or paint changes. */
export function useStubLight(table: ReturnType<typeof createStubTable>): Light {
  return useSyncExternalStore(table.subscribe, () => table.light);
}
