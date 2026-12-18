import { Suspense, lazy, useCallback, useSyncExternalStore, type ComponentType } from 'react';
import type { RegisteredObject } from '../objects/registry';
import type { DesktopAppProps, LabControls, Workbench } from './DesktopApp';

export const PHONE_MEDIA = '(max-width: 720px), ((pointer: coarse) and (max-height: 500px))';
const REDUCED = '(prefers-reduced-motion: reduce)';

type PhoneComp = ComponentType<{ reduced: boolean }>;
type DesktopComp = ComponentType<DesktopAppProps>;

let loadedDesktop: DesktopComp | null = null;
let loadedPhone: PhoneComp | null = null;
let loadedLegacyPhone: PhoneComp | null = null;

export function mobileModeOverride(): 'app' | 'legacy' | null {
  if (typeof window === 'undefined') return null;
  const mode = new URLSearchParams(window.location.search).get('mobile');
  return mode === 'app' || mode === 'legacy' ? mode : null;
}

export function preloadDesktopApp(): Promise<DesktopComp> {
  if (loadedDesktop) return Promise.resolve(loadedDesktop);
  return import('./DesktopApp').then((mod) => {
    loadedDesktop = mod.default;
    return mod.default;
  });
}

export function preloadPhoneApp(): Promise<PhoneComp> {
  if (loadedPhone) return Promise.resolve(loadedPhone);
  return import('../phoneNext/PhoneNextApp').then((mod) => {
    loadedPhone = mod.default;
    return mod.default;
  });
}

export function preloadLegacyPhoneApp(): Promise<PhoneComp> {
  if (loadedLegacyPhone) return Promise.resolve(loadedLegacyPhone);
  return import('../phone/PhoneApp').then((mod) => {
    loadedLegacyPhone = mod.default;
    return mod.default;
  });
}

const LazyDesktopApp = lazy(() => preloadDesktopApp().then((defaultExport) => ({ default: defaultExport })));
const LazyPhoneApp = lazy(() => preloadPhoneApp().then((defaultExport) => ({ default: defaultExport })));
const LazyLegacyPhoneApp = lazy(() => preloadLegacyPhoneApp().then((defaultExport) => ({ default: defaultExport })));

function useMedia(query: string) {
  const subscribe = useCallback((listener: () => void) => {
    const matching = matchMedia(query);
    matching.addEventListener('change', listener);
    return () => matching.removeEventListener('change', listener);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

type Options = { lab?: Workbench; objects?: readonly RegisteredObject[]; Controls?: LabControls };

export default function App({ lab = false, objects, Controls }: Options = {}) {
  const phone = useMedia(PHONE_MEDIA);
  const reduced = useMedia(REDUCED);
  const override = lab ? null : mobileModeOverride();

  if (override === 'legacy') {
    if (loadedLegacyPhone) {
      const SyncLegacy = loadedLegacyPhone;
      return <SyncLegacy reduced={reduced} />;
    }
    return (
      <Suspense fallback={null}>
        <LazyLegacyPhoneApp reduced={reduced} />
      </Suspense>
    );
  }

  if ((phone && !lab) || override === 'app') {
    if (loadedPhone) {
      const SyncPhone = loadedPhone;
      return <SyncPhone reduced={reduced} />;
    }
    return (
      <Suspense fallback={null}>
        <LazyPhoneApp reduced={reduced} />
      </Suspense>
    );
  }
  if (loadedDesktop) {
    const SyncDesktop = loadedDesktop;
    return <SyncDesktop lab={lab} objects={objects} Controls={Controls} reduced={reduced} />;
  }
  return (
    <Suspense fallback={null}>
      <LazyDesktopApp lab={lab} objects={objects} Controls={Controls} reduced={reduced} />
    </Suspense>
  );
}
