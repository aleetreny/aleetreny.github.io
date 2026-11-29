import type { FaceId } from '../sheet/ids';
import type { InkName } from '../tokens';
import type { Light, Splat, TableApi, TableEvent, TableSnapshot, Vec2 } from './types';

export type SplatSurface =
  | { kind: 'face'; id: FaceId; at: Vec2 }
  | { kind: 'object'; id: string; at: Vec2 }
  | { kind: 'table'; at: Vec2 };
export type PlacedSplat = Splat & { surface: SplatSurface };

type TableInputs = {
  snapshot(): Omit<TableSnapshot, 'light'>;
  resolve(at: Vec2): SplatSurface;
};

function sessionMarks(key: string): PlacedSplat[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    return Array.isArray(stored) ? stored.filter((item) => item?.surface && item?.id && item?.at) : [];
  } catch {
    return [];
  }
}

export function createTable(inputs: TableInputs, namespace = 'site') {
  const key = `hoja.splats.${namespace}.v1`;
  let light: Light = 'day';
  let marks = sessionMarks(key);
  const listeners = new Map<TableEvent['type'], Set<(event: TableEvent) => void>>();
  const subscribers = new Set<() => void>();
  const changed = () => subscribers.forEach((fn) => fn());

  const api = {
    get light() { return light; },
    setLight(next: Light) {
      if (next === light) return;
      light = next;
      api.emit({ type: 'light', light });
      changed();
    },
    get splats(): readonly PlacedSplat[] { return marks; },
    splat(at: Vec2, ink: InkName, r: number) {
      if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return;
      const surface = inputs.resolve(at);
      const splat = {
        id: `s${marks.length + 1}`,
        at: { ...at }, surface, r, ink,
        face: surface.kind === 'face' ? surface.id : undefined,
        seed: (marks.length + 1) * 7919 + 17,
      };
      marks = [...marks, splat];
      try { sessionStorage.setItem(key, JSON.stringify(marks)); } catch { /* Keep the marks in this scene. */ }
      api.emit({ type: 'splat', splat });
      changed();
    },
    snapshot(): TableSnapshot {
      return { ...inputs.snapshot(), light };
    },
    suggest(target: { face?: FaceId; slug?: string }) {
      api.emit({ type: 'suggest', target });
    },
    emit(event: TableEvent) {
      listeners.get(event.type)?.forEach((fn) => fn(event));
    },
    on<T extends TableEvent['type']>(type: T, listener: (event: Extract<TableEvent, { type: T }>) => void) {
      const set = listeners.get(type) ?? new Set();
      listeners.set(type, set);
      const fn = listener as (event: TableEvent) => void;
      set.add(fn);
      return () => { set.delete(fn); };
    },
    subscribe(fn: () => void) {
      subscribers.add(fn);
      return () => { subscribers.delete(fn); };
    },
  } satisfies TableApi & { subscribe(fn: () => void): () => void };

  return api;
}

export type LiveTable = ReturnType<typeof createTable>;
