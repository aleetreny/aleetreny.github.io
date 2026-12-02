import { useEffect, useSyncExternalStore, type CSSProperties } from 'react';
import type { Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import type { Hand } from '../uv/kinds';

type UvModule = typeof import('../uv/Graffiti');
type Box = { x: number; y: number; w: number; h: number };

let cached: UvModule | null = null;
let pending: Promise<UvModule> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = () => cached;

export function preloadUv(): Promise<UvModule> {
  if (cached) return Promise.resolve(cached);
  pending ??= import('../uv/Graffiti').then((mod) => {
    cached = mod;
    listeners.forEach((listener) => listener());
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
  const mod = useUvModule(true);
  return mod ? <mod.FaceGraffiti face={face} lang={lang} /> : null;
}

export function LazyPosterGraffiti({ lang, crop }: { lang: Lang; crop: Box }) {
  const mod = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return mod ? <mod.PosterGraffiti lang={lang} crop={crop} /> : null;
}

export function LazyObjectTag({ kind, lang, index, size }: {
  kind: string; lang: Lang; index?: number; size?: { w: number; h: number };
}) {
  const mod = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return mod ? <mod.ObjectTag kind={kind} lang={lang} index={index} size={size} /> : null;
}
