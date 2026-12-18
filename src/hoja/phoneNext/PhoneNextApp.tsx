import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { plateOf } from '../content/imposition';
import { entriesOnPlate, faceForEntry } from '../content/model';
import type { Lang } from '../i18n';
import { cellOf, type FaceId, type RectoFaceId } from '../sheet/ids';
import {
  facePath,
  initialLanguage,
  locationOf,
  pathOf,
  readRoute,
  routeFace,
} from '../shell/routeCore';
import {
  loadCv,
  loadCvPrint,
  loadGalley,
  prefetchCv,
  prefetchGalley,
  prefetchUv,
  prefetchUvModule,
  runOnIdle,
} from '../shell/prefetch';
import { setUvActive } from '../shell/uvLazy';
import type { Light } from '../table/types';
import {
  APP_TABS,
  DEFAULT_LOCATION,
  locationForRoute,
  pathForProfileFilter,
  pathForWorkCategory,
  type AppLocation,
  type AppTab,
  type ProfileFilter,
  type TravelView,
  type WorkCategory,
} from './navigation';
import { PhoneNextShell, prefetchTravelTab } from './PhoneNextShell';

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

export type PhoneNextAppProps = {
  reduced: boolean;
  /** Preview mode inside the desktop workbench: keep routing in memory instead
   *  of rewriting the workbench hash (`#/lab/phone-app`). */
  sandboxed?: boolean;
  initialLang?: Lang;
  initialLight?: Light;
};

export default function PhoneNextApp({
  reduced,
  sandboxed = false,
  initialLang,
  initialLight = 'day',
}: PhoneNextAppProps) {
  const [path, setPath] = useState(() => (sandboxed ? '/' : fromLocation()));
  const [lang, setLang] = useState<Lang>(() => initialLang ?? initialLanguage());
  const [light, setLight] = useState<Light>(initialLight);
  const [cvPrintReady, setCvPrintReady] = useState(false);

  const route = readRoute(path);
  const [appLoc, setAppLoc] = useState<AppLocation>(() => locationForRoute(route, DEFAULT_LOCATION));

  const selected = routeFace(route);
  const reading = route.kind === 'face' ? route.slug : null;

  const urlPath = useRef(path);
  const returnPath = useRef('/');
  const dossierParent = useRef<string | null>(null);
  const cvFromInApp = useRef(false);

  const syncRoute = useCallback((nextPath: string, replace = false) => {
    const next = locationOf(nextPath);
    const current = sandboxed ? urlPath.current : fromLocation();
    if (next === current) return;
    if (readRoute(next).kind === 'cv' && readRoute(current).kind !== 'cv') {
      returnPath.current = current;
      cvFromInApp.current = true;
    }
    urlPath.current = next;
    if (!sandboxed) {
      if (replace) history.replaceState(null, '', `#${next}`);
      else history.pushState(null, '', `#${next}`);
    }
    setPath(next);
  }, [sandboxed]);

  useEffect(() => {
    if (sandboxed) return undefined;
    const update = () => {
      const next = fromLocation();
      if (next === urlPath.current) return;
      urlPath.current = next;
      const parsed = readRoute(next);
      if (parsed.kind !== 'face' || !parsed.slug) dossierParent.current = null;
      if (parsed.kind !== 'cv') cvFromInApp.current = false;
      setPath((current) => (current === next ? current : next));
      setAppLoc((prev) => locationForRoute(parsed, prev));
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, [sandboxed]);

  useEffect(() => {
    setUvActive(light === 'uv');
    if (light === 'uv') prefetchUv();
  }, [light]);

  useEffect(() => {
    if (sandboxed) return;
    document.documentElement.lang = lang;
    document.title = 'Alejandro Treny Ortega';
    try { localStorage.setItem('una-hoja-lang', lang); } catch { /* Optional storage. */ }
  }, [lang, sandboxed]);

  useEffect(() => {
    const cancel = runOnIdle(() => {
      prefetchGalley();
      void prefetchTravelTab();
      prefetchCv();
      prefetchUvModule();
      setCvPrintReady(true);
    }, 1200);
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

  const selectTab = (tab: AppTab) => {
    setAppLoc((prev) => ({ ...prev, tab }));
    const def = APP_TABS.find((t) => t.id === tab);
    if (def) syncRoute(def.path);
  };

  const selectProfileFilter = (profileFilter: ProfileFilter) => {
    setAppLoc((prev) => ({ ...prev, tab: 'perfil', profileFilter }));
    syncRoute(pathForProfileFilter(profileFilter), true);
  };

  const selectWorkCategory = (workCategory: WorkCategory) => {
    setAppLoc((prev) => ({ ...prev, tab: 'obra', workCategory }));
    syncRoute(pathForWorkCategory(workCategory), true);
  };

  const selectTravelView = (travelView: TravelView) => {
    setAppLoc((prev) => ({ ...prev, tab: 'viajes', travelView }));
    syncRoute(travelView === 'cities' ? '/reverso/mapa' : '/reverso', true);
  };

  const jumpTo = (target: Partial<AppLocation>) => {
    const merged: AppLocation = { ...appLoc, ...target };
    setAppLoc(merged);
    if (merged.tab === 'perfil') syncRoute(pathForProfileFilter(merged.profileFilter));
    else if (merged.tab === 'obra') syncRoute(pathForWorkCategory(merged.workCategory));
    else if (merged.tab === 'viajes') syncRoute(merged.travelView === 'cities' ? '/reverso/mapa' : '/reverso');
    else {
      const def = APP_TABS.find((t) => t.id === merged.tab);
      if (def) syncRoute(def.path);
    }
  };

  const openDossier = (face: FaceId, slug: string) => {
    dossierParent.current = urlPath.current;
    syncRoute(facePath(faceForSlug(slug, face) ?? face, slug));
  };

  const readFrom = (slug: string | null) => {
    if (slug) {
      const targetFace = faceForSlug(slug, selected) ?? selected;
      if (targetFace) syncRoute(facePath(targetFace, slug), true);
      return;
    }
    if (dossierParent.current !== null) {
      const backTo = dossierParent.current;
      dossierParent.current = null;
      if (!sandboxed) {
        history.back();
      } else {
        syncRoute(backTo, true);
      }
      return;
    }
    if (selected && cellOf(selected).side === 'verso') syncRoute('/reverso');
    else if (selected) syncRoute(facePath(selected));
    else syncRoute(pathOf({ kind: 'packet' }));
  };

  const closeCv = () => {
    if (cvFromInApp.current) {
      cvFromInApp.current = false;
      if (!sandboxed) {
        history.back();
      } else {
        syncRoute(returnPath.current === '/cv' ? '/' : returnPath.current, true);
      }
      return;
    }
    syncRoute(returnPath.current === '/cv' ? '/' : returnPath.current);
  };

  const overlays = (
    <>
      {reading && selected && (
        <Suspense fallback={null}>
          <Galley
            phone
            slug={reading}
            siblings={entriesForFace(selected)}
            face={selected}
            lang={lang}
            onRead={readFrom}
          />
        </Suspense>
      )}
      {route.kind === 'cv' && (
        <Suspense fallback={null}>
          <CvView lang={lang} close={closeCv} />
        </Suspense>
      )}
    </>
  );

  return (
    <main
      className="hoja-app ma-root"
      data-light={light}
      data-route={route.kind}
      data-reading={reading ? '' : undefined}
      data-phone=""
      data-contained={sandboxed ? '' : undefined}
    >
      {!sandboxed && (cvPrintReady || route.kind === 'cv') && (
        <Suspense fallback={null}>
          <CvPrint lang={lang} />
        </Suspense>
      )}
      <PhoneNextShell
        route={route}
        location={appLoc}
        lang={lang}
        light={light}
        reduced={reduced}
        reading={Boolean(reading)}
        contained={sandboxed}
        onSelectTab={selectTab}
        onProfileFilter={selectProfileFilter}
        onWorkCategory={selectWorkCategory}
        onTravelView={selectTravelView}
        onJump={jumpTo}
        onOpenCv={() => syncRoute('/cv')}
        onRead={(face, slug) => openDossier(face, slug)}
        onReadStamp={(slug) => openDossier('E1', slug)}
        onSetLang={setLang}
        onToggleUv={() => setLight((current) => (current === 'day' ? 'uv' : 'day'))}
        overlay={sandboxed ? overlays : undefined}
      />
      {!sandboxed && overlays}
    </main>
  );
}
