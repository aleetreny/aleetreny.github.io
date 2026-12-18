import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App, {
  mobileModeOverride, PHONE_MEDIA, preloadDesktopApp, preloadLegacyPhoneApp, preloadPhoneApp,
} from './shell/App';
import './styles/fonts.css';
import './styles/base.css';

// Recover once if a freshly deployed GitHub Pages build removes hashed chunks
// still referenced by a cached index.html.
const PRELOAD_RETRY_KEY = 'hoja-preload-retry';
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    if (sessionStorage.getItem(PRELOAD_RETRY_KEY)) return;
    sessionStorage.setItem(PRELOAD_RETRY_KEY, '1');
  } catch { /* Optional storage. */ }
  window.location.reload();
});
window.addEventListener('load', () => {
  try { sessionStorage.removeItem(PRELOAD_RETRY_KEY); } catch { /* Optional storage. */ }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.setTimeout(() => {
      const register = () => {
        void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).catch(() => {});
      };
      const ric = window.requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
      if (typeof ric === 'function') ric(register, { timeout: 3000 });
      else register();
    }, 2500);
  }
}, { once: true });

const LabRouter = lazy(() => import('./labs/LabRouter'));

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

/** `#/lab` and `#/lab/<name>` are the workbenches; everything else is the
 *  site, whose own routes the shell reads. */
function Root() {
  const hash = useHash();
  const lab = /^#\/lab(?:\/([\w-]+))?/.exec(hash);
  if (lab) {
    return (
      <Suspense fallback={null}>
        <LabRouter name={lab[1]} />
      </Suspense>
    );
  }
  return <App />;
}

// Resolve the active shell chunk (already modulepreloaded from index.html at
// t=0ms) before the first React mount so we avoid React 19's 300ms Suspense
// fallback-reveal throttle on initial paint.
const isLab = /^#\/lab(?:\/|$)/.test(window.location.hash);
const override = isLab ? null : mobileModeOverride();
const warmInitialShell: Promise<unknown> = isLab
  ? Promise.resolve()
  : override === 'legacy'
    ? preloadLegacyPhoneApp()
    : override === 'app' || matchMedia(PHONE_MEDIA).matches
      ? preloadPhoneApp()
      : preloadDesktopApp();

void warmInitialShell.catch(() => undefined).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});
