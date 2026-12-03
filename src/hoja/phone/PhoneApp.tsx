import { Suspense, lazy, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { plateOf } from '../content/imposition';
import { entriesOnPlate, faceForEntry } from '../content/model';
import { cellOf, type FaceId, type RectoFaceId } from '../sheet/ids';
import {
  facePath, initialLanguage, locationOf, pathOf, readRoute, routeFace,
} from '../shell/routeCore';
import {
  loadCv, loadCvPrint, loadGalley, prefetchCv, prefetchGalley, prefetchPhoneVerso, prefetchUv, prefetchUvModule, runOnIdle,
} from '../shell/prefetch';
import { setUvActive } from '../shell/uvLazy';
import type { Light } from '../table/types';
import { PhoneShell } from './PhoneShell';
import { phoneStep, phoneStopIndex } from './tour';

const Galley = lazy(() => loadGalley().then((m) => ({ default: m.Galley })));
const CvView = lazy(() => loadCv().then((m) => ({ default: m.CvView })));
const CvPrint = lazy(() => loadCvPrint().then((m) => ({ default: m.CvPrint })));

const entriesByFace = new Map<FaceId, string[]>();
function entriesForFace(face: FaceId): string[] {
  if (cellOf(face).side === 'verso') return [];
  let list = entriesByFace.get(face);
  if (!list) {
    const plate = plateOf(face as RectoFaceId);
    list = plate ? entriesOnPlate(plate) : [];
    entriesByFace.set(face, list);
  }
  return list;
}

function faceForSlug(slug: string, preferred?: FaceId): FaceId | undefined {
  if (/^(stamp|photo|place|country):/.test(slug)) return 'E1';
  if (preferred && entriesForFace(preferred).includes(slug)) return preferred;
  return faceForEntry(slug) ?? preferred;
}

function fromLocation() {
  return locationOf(location.hash);
}

export default function PhoneApp({ reduced }: { reduced: boolean }) {
  const [path, setPath] = useState(fromLocation);
  const [lang, setLang] = useState(initialLanguage);
  const [light, setLight] = useState<Light>('day');
  const [cvPrintReady, setCvPrintReady] = useState(false);

  const route = readRoute(path);
  const selected = routeFace(route);
  const reading = route.kind === 'face' ? route.slug : null;

  const urlPath = useRef(path);
  const returnPath = useRef('/');
  const dossierParent = useRef<string | null>(null);
  const versoReturn = useRef<string>('/reverso');
  const cvFromInApp = useRef(false);

  useEffect(() => {
    if (route.kind === 'verso') versoReturn.current = pathOf(route);
  }, [route]);

  const go = useCallback((value: string, replace = false) => {
    const next = locationOf(value);
    const current = fromLocation();
    if (next === current) return;
    if (readRoute(next).kind === 'cv' && readRoute(current).kind !== 'cv') {
      returnPath.current = current;
      cvFromInApp.current = true;
    }
    urlPath.current = next;
    if (replace) history.replaceState(null, '', `#${next}`);
    else history.pushState(null, '', `#${next}`);
    setPath(next);
  }, []);

  useEffect(() => {
    const update = () => {
      const next = fromLocation();
      if (next === urlPath.current) return;
      urlPath.current = next;
      const parsed = readRoute(next);
      if (parsed.kind !== 'face' || !parsed.slug) dossierParent.current = null;
      if (parsed.kind !== 'cv') cvFromInApp.current = false;
      setPath((current) => current === next ? current : next);
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);

  useEffect(() => {
    setUvActive(light === 'uv');
    if (light === 'uv') prefetchUv();
  }, [light]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = 'Alejandro Treny Ortega';
    try { localStorage.setItem('una-hoja-lang', lang); } catch { /* Optional storage. */ }
  }, [lang]);

  // Warm the reader, CV, and verso screens once the initial phone screen has
  // painted so opening a dossier or reaching «Lo demás» never pops in.
  useEffect(() => {
    const cancel = runOnIdle(() => {
      prefetchGalley();
      prefetchPhoneVerso();
      prefetchCv();
      prefetchUvModule();
      setCvPrintReady(true);
    }, 1400);
    const onBeforePrint = () => {
      prefetchCv();
      setCvPrintReady(true);
    };
    window.addEventListener('beforeprint', onBeforePrint);
    return () => {
      cancel();
      window.removeEventListener('beforeprint', onBeforePrint);
    };
  }, []);

  const keyboard = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('input, textarea, select, [contenteditable]')) return;
    if (route.kind === 'cv' || reading) return;
    const key = event.key.toLowerCase();
    const idx = phoneStopIndex(route);
    if (key === 'arrowleft') {
      const prev = phoneStep(idx, -1);
      if (prev) go(prev.path);
    } else if (key === 'arrowright') {
      const fwd = phoneStep(idx, 1);
      if (fwd) go(fwd.path);
    } else if (key === 'c') {
      go('/cv');
    } else {
      return;
    }
    event.preventDefault();
  });

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => keyboard(event);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  const openDossier = (face: FaceId, slug: string) => {
    dossierParent.current = fromLocation();
    go(facePath(faceForSlug(slug, face) ?? face, slug));
  };

  const readFrom = (slug: string | null) => {
    if (slug) {
      const targetFace = faceForSlug(slug, selected) ?? selected;
      if (targetFace) go(facePath(targetFace, slug), true);
      return;
    }
    if (dossierParent.current !== null) {
      dossierParent.current = null;
      history.back();
      return;
    }
    if (selected && cellOf(selected).side === 'verso') go(versoReturn.current);
    else if (selected) go(facePath(selected));
    else go('/');
  };

  const closeCv = () => {
    if (cvFromInApp.current) {
      cvFromInApp.current = false;
      history.back();
      return;
    }
    go(returnPath.current === '/cv' ? '/' : returnPath.current);
  };

  return (
    <main className="hoja-app" data-light={light} data-route={route.kind}
      data-reading={reading ? '' : undefined} data-phone="">
      {(cvPrintReady || route.kind === 'cv') && (
        <Suspense fallback={null}>
          <CvPrint lang={lang} />
        </Suspense>
      )}
      <PhoneShell
        route={route}
        lang={lang}
        light={light}
        reduced={reduced}
        reading={Boolean(reading)}
        onGo={(target) => go(target)}
        onRead={(face, slug) => openDossier(face, slug)}
        onReadStamp={(slug) => openDossier('E1', slug)}
        onSetLang={setLang}
        onToggleUv={() => setLight((current) => current === 'day' ? 'uv' : 'day')}
      />
      {reading && selected && (
        <Suspense fallback={null}>
          <Galley phone slug={reading} siblings={entriesForFace(selected)} face={selected} lang={lang} onRead={readFrom} />
        </Suspense>
      )}
      {route.kind === 'cv' && (
        <Suspense fallback={null}>
          <CvView lang={lang} close={closeCv} />
        </Suspense>
      )}
    </main>
  );
}
