import { useEffect, useSyncExternalStore, type CSSProperties } from 'react';
import type { Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import type { Hand } from '../uv/kinds';

type UvModule = typeof import('../uv/Graffiti');
type Box = { x: number; y: number; w: number; h: number };

let cached: UvModule | null = null;
let pending: Promise<UvModule> | null = null;
let uvActive = false;
let uvTagWave = 0;
let uvWaveRaf = 0;
const UV_TAG_BATCH = 14;
const listeners = new Set<() => void>();

const notify = () => { listeners.forEach((listener) => listener()); };
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = () => cached;
const getActiveSnapshot = () => (uvActive ? cached : null);

function advanceWave() {
  uvWaveRaf = 0;
  if (!uvActive) return;
  uvTagWave += UV_TAG_BATCH;
  notify();
  if (uvTagWave < 96) uvWaveRaf = requestAnimationFrame(advanceWave);
}

export function setUvActive(active: boolean) {
  if (uvActive === active) return;
  uvActive = active;
  if (uvWaveRaf) {
    cancelAnimationFrame(uvWaveRaf);
    uvWaveRaf = 0;
  }
  if (active) {
    // Let the UV lamp + face graffiti mount on frame 0 first, then stream
    // the 67 object tags across ~5 frames (well inside their 160 ms spray delay).
    uvTagWave = 0;
    notify();
    uvWaveRaf = requestAnimationFrame(advanceWave);
  } else {
    uvTagWave = 0;
    notify();
  }
}

export function preloadUv(): Promise<UvModule> {
  if (cached) return Promise.resolve(cached);
  pending ??= import('../uv/Graffiti').then((mod) => {
    cached = mod;
    notify();
    return mod;
  }).catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}

function useUvModule(load: boolean): UvModule | null {
  const mod = useSyncExternalStore(subscribe, getSnapshot, () => null);
  useEffect(() => {
    if (load && !cached) void preloadUv();
  }, [load]);
  return mod;
}

export function useUvNoteProps(face: RectoFaceId, active: boolean): { style?: CSSProperties; 'data-hand'?: Hand } {
  const mod = useUvModule(active);
  return active && mod ? mod.noteProps(face) : {};
}

export function LazyFaceGraffiti({ face, lang }: { face: RectoFaceId; lang: Lang }) {
  const mod = useSyncExternalStore(subscribe, getActiveSnapshot, () => null);
  return mod ? <mod.FaceGraffiti face={face} lang={lang} /> : null;
}

export function LazyPosterGraffiti({ lang, crop }: { lang: Lang; crop: Box }) {
  const mod = useSyncExternalStore(subscribe, getActiveSnapshot, () => null);
  return mod ? <mod.PosterGraffiti lang={lang} crop={crop} /> : null;
}

export function LazyObjectTag({ kind, lang, index = 0, size }: {
  kind: string; lang: Lang; index?: number; size?: { w: number; h: number };
}) {
  const mod = useSyncExternalStore(
    subscribe,
    () => (uvActive && index <= uvTagWave ? cached : null),
    () => null,
  );
  return mod ? <mod.ObjectTag kind={kind} lang={lang} index={index} size={size} /> : null;
}
