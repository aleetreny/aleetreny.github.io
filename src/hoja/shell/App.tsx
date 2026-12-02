import { Suspense, lazy, useCallback, useSyncExternalStore } from 'react';
import type { RegisteredObject } from '../objects/registry';
import type { LabControls, Workbench } from './DesktopApp';

const PHONE = '(max-width: 720px), ((pointer: coarse) and (max-height: 500px))';
const REDUCED = '(prefers-reduced-motion: reduce)';

const DesktopApp = lazy(() => import('./DesktopApp'));
const PhoneApp = lazy(() => import('../phone/PhoneApp'));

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
  const phone = useMedia(PHONE);
  const reduced = useMedia(REDUCED);
  if (phone && !lab) {
    return (
      <Suspense fallback={null}>
        <PhoneApp reduced={reduced} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      <DesktopApp lab={lab} objects={objects} Controls={Controls} reduced={reduced} />
    </Suspense>
  );
}
