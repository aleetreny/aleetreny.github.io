import { Suspense, lazy, useCallback, useSyncExternalStore, type ComponentType } from 'react';
import type { RegisteredObject } from '../objects/registry';
import type { DesktopAppProps, LabControls, Workbench } from './DesktopApp';

export const PHONE_MEDIA = '(max-width: 720px), ((pointer: coarse) and (max-height: 500px))';
const REDUCED = '(prefers-reduced-motion: reduce)';

type PhoneComp = ComponentType<{ reduced: boolean }>;
type DesktopComp = ComponentType<DesktopAppProps>;

let loadedDesktop: DesktopComp | null = null;
let loadedPhone: PhoneComp | null = null;
let loadedPhoneNext: PhoneComp | null = null;

export function isMobileAppPreview(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('mobile') === 'app';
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
  return import('../phone/PhoneApp').then((mod) => {
    loadedPhone = mod.default;
    return mod.default;
  });
}

export function preloadPhoneNextApp(): Promise<PhoneComp> {
  if (loadedPhoneNext) return Promise.resolve(loadedPhoneNext);
  return import('../phoneNext/PhoneNextApp').then((mod) => {
    loadedPhoneNext = mod.default;
    return mod.default;
  });
}

const LazyDesktopApp = lazy(() => preloadDesktopApp().then((defaultExport) => ({ default: defaultExport })));
const LazyPhoneApp = lazy(() => preloadPhoneApp().then((defaultExport) => ({ default: defaultExport })));
const LazyPhoneNextApp = lazy(() => preloadPhoneNextApp().then((defaultExport) => ({ default: defaultExport })));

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
  if (!lab && isMobileAppPreview()) {
    if (loadedPhoneNext) {
      const SyncPhoneNext = loadedPhoneNext;
      return <SyncPhoneNext reduced={reduced} />;
    }
    return (
      <Suspense fallback={null}>
        <LazyPhoneNextApp reduced={reduced} />
      </Suspense>
    );
  }
  if (phone && !lab) {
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
